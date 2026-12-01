import "server-only";
/**
 * Curadoria de questões oficiais no painel (3.9, 12.5, 15.4): conferência, classificação na taxonomia
 * controlada, resolução própria e situação de direitos. A IA só SUGERE (classificação e rascunho de
 * resolução); a decisão e a publicação são humanas.
 */
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema } from "@/lib/db";
import { notFound, AppError } from "@/lib/errors";
import { getCurriculum, invalidateCurriculumCache } from "@/modules/curriculum/service";
import { callStructured } from "@/integrations/openai/client";
import { activePrompt } from "@/integrations/openai/prompts";
import { logAiUsage } from "./ai";
import { audit } from "./audit";
import type { Alternative } from "@/modules/questions/rules";

export async function getQuestionAdmin(id: string) {
  const db = await getDb();
  const [q] = await db.select().from(schema.questions).where(eq(schema.questions.id, id));
  if (!q) throw notFound("Questão");
  const cls = await db.select().from(schema.questionClassifications).where(eq(schema.questionClassifications.questionId, id));
  const [src] = q.sourceId ? await db.select().from(schema.contentSources).where(eq(schema.contentSources.id, q.sourceId)) : [];
  const [batch] = q.importBatchId ? await db.select().from(schema.importBatches).where(eq(schema.importBatches.id, q.importBatchId)) : [];
  return { q, cls, source: src ?? null, batch: batch ?? null };
}

export const questionEditSchema = z.object({
  stem: z.string().min(1).max(20000).optional(),
  command: z.string().max(4000).nullable().optional(),
  supportText: z.string().max(20000).nullable().optional(),
  alternatives: z.array(z.object({ letter: z.enum(["A", "B", "C", "D", "E"]), text: z.string().max(4000), imageUrl: z.string().nullable().optional() })).length(5).optional(),
  answerKey: z.enum(["A", "B", "C", "D", "E", "X"]).optional(),
  annulled: z.boolean().optional(),
  difficulty: z.enum(["facil", "media", "dificil"]).optional(),
  solution: z.string().max(20000).nullable().optional(),
  rightsStatus: z.enum(["pendente", "autorizado", "publico_oficial", "proprio", "restrito"]).optional(),
});

/** toda edição preserva o snapshot anterior em question_revisions (3.9) */
export async function updateQuestionAdmin(adminId: string, id: string, patch: z.infer<typeof questionEditSchema>) {
  const db = await getDb();
  const { q } = await getQuestionAdmin(id);
  await db.insert(schema.questionRevisions).values({ questionId: id, version: q.version, snapshot: { stem: q.stem, command: q.command, supportText: q.supportText, alternatives: q.alternatives, answerKey: q.answerKey, solution: q.solution, difficulty: q.difficulty, rightsStatus: q.rightsStatus }, reason: "edição administrativa", actorId: adminId });
  const values: Record<string, unknown> = { ...patch, version: q.version + 1, updatedAt: new Date() };
  if (patch.answerKey === "X") values.annulled = true;
  if (patch.difficulty && patch.difficulty !== q.difficulty) values.difficultySource = q.paramB !== null ? q.difficultySource : "pedagogica_provisoria";
  // texto alterado depois de publicado volta para validação
  if (q.status === "publicado" && (patch.stem || patch.alternatives || patch.answerKey)) values.status = "em_validacao";
  await db.update(schema.questions).set(values).where(eq(schema.questions.id, id));
  await audit(adminId, "questao_editada", "questao", id, { campos: Object.keys(patch) });
}

export async function setClassification(adminId: string, id: string, p: { principalSkillId: string; secondarySkillIds?: string[]; officialSkillCode?: string | null }) {
  const db = await getDb();
  const tree = await getCurriculum();
  if (!tree.bySkill.get(p.principalSkillId)) throw new AppError("habilidade", "Subtópico principal inválido.");
  await db.transaction(async (tx) => {
    await tx.delete(schema.questionClassifications).where(eq(schema.questionClassifications.questionId, id));
    await tx.insert(schema.questionClassifications).values({ questionId: id, skillId: p.principalSkillId, role: "principal", officialSkillCode: p.officialSkillCode ?? null, confidence: "validada", origin: "humana", validatedBy: adminId, validatedAt: new Date(), curriculumVersionId: tree.versionId });
    for (const s of (p.secondarySkillIds ?? []).filter((x) => x !== p.principalSkillId).slice(0, 2)) {
      if (tree.bySkill.get(s)) await tx.insert(schema.questionClassifications).values({ questionId: id, skillId: s, role: "secundario", confidence: "validada", origin: "humana", validatedBy: adminId, validatedAt: new Date(), curriculumVersionId: tree.versionId });
    }
    const transversal = await tx.select().from(schema.skillTransversal).where(eq(schema.skillTransversal.skillId, p.principalSkillId));
    for (const t of transversal) await tx.insert(schema.questionClassifications).values({ questionId: id, skillId: t.transversalSkillId, role: "transversal", confidence: "inferida", origin: "humana", curriculumVersionId: tree.versionId });
  });
  await audit(adminId, "questao_classificada", "questao", id, p);
  invalidateCurriculumCache();
}

const suggestionSchema = z.object({
  principal: z.string(),
  secondary: z.array(z.string()).max(2),
  officialSkill: z.string().nullable(),
  confidence: z.enum(["baixa", "media", "alta"]),
  rationale: z.string().min(10),
});

/** sugestão de classificação restrita à taxonomia controlada da área (3.10: IA não cria currículo) */
export async function suggestClassification(id: string) {
  const { q } = await getQuestionAdmin(id);
  const tree = await getCurriculum();
  const options = [...tree.bySkill.values()].filter((n) => n.areaCode === q.areaCode).map((n) => `${n.slug} | ${n.disciplineName} › ${n.topicName} › ${n.name}`);
  const prompt = activePrompt("classificacao");
  const user = `TAXONOMIA (use apenas slugs desta lista):\n${options.join("\n")}\n\nHABILIDADES OFICIAIS POSSÍVEIS: ${q.areaCode}-H1 a ${q.areaCode}-H30\n\nQUESTÃO (${q.year}):\n${q.stem}\n${q.command ?? ""}\n${(q.alternatives as Alternative[]).map((a) => `${a.letter}) ${a.text}`).join("\n")}`;
  const out = await callStructured({ feature: "classificacao", role: "mini", system: prompt.system, user, schema: suggestionSchema, maxOutputTokens: 600, semanticCheck: (s) => (tree.bySubtopicSlug.has(s.principal) ? [] : ["slug principal fora da taxonomia"]) });
  await logAiUsage({ userId: null, feature: "classificacao", outcome: out, promptVersion: prompt.version });
  if (out.status !== "ok") throw new AppError("ia", out.status === "indisponivel" ? "IA não configurada: classifique manualmente." : "Sugestão inválida; classifique manualmente.", 503);
  const principal = tree.bySubtopicSlug.get(out.data.principal)!;
  return { principalSkillId: principal.skillId, principalName: principal.name, secondary: out.data.secondary.map((s) => tree.bySubtopicSlug.get(s)).filter(Boolean).map((n) => ({ skillId: n!.skillId, name: n!.name })), officialSkill: out.data.officialSkill, confidence: out.data.confidence, rationale: out.data.rationale };
}

/** rascunho de resolução comentada para revisão humana — preparação administrativa do acervo (7.1, 15.4) */
export async function draftSolution(id: string) {
  const { q } = await getQuestionAdmin(id);
  if (!q.answerKey || q.answerKey === "X") throw new AppError("gabarito", "Questão sem gabarito oficial: não é possível resolver.");
  const system = "Você escreve resoluções comentadas ORIGINAIS de questões do ENEM, em português do Brasil, explicando o raciocínio adequado e por que as demais alternativas não servem. Use o gabarito oficial informado; se discordar dele, diga isso explicitamente em vez de inventar. Não mencione nota TRI. Responda somente no JSON pedido.";
  const user = `QUESTÃO ENEM ${q.year}:\n${q.stem}\n${q.command ?? ""}\n${(q.alternatives as Alternative[]).map((a) => `${a.letter}) ${a.text}`).join("\n")}\nGABARITO OFICIAL: ${q.answerKey}`;
  const out = await callStructured({ feature: "resolucao_admin", role: "mini", system, user, schema: z.object({ solution: z.string().min(80), agreesWithKey: z.boolean() }), maxOutputTokens: 1500 });
  await logAiUsage({ userId: null, feature: "resolucao_admin", outcome: out, promptVersion: "resolucao-admin-v1" });
  if (out.status !== "ok") throw new AppError("ia", out.status === "indisponivel" ? "IA não configurada: escreva a resolução manualmente." : "Rascunho inválido; tente novamente.", 503);
  return out.data;
}

export async function nextQuestionInQueue(currentId: string, status: string) {
  const db = await getDb();
  const rows = await db.select({ id: schema.questions.id }).from(schema.questions).where(and(eq(schema.questions.status, status))).limit(200);
  const i = rows.findIndex((r) => r.id === currentId);
  return rows[i + 1]?.id ?? rows.find((r) => r.id !== currentId)?.id ?? null;
}
