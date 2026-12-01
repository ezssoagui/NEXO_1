import "server-only";
/**
 * Questões gêmeas (2.12, 5.5, 7.6, A.3 regra 2): busca oficial → gêmea validada → geração.
 * Geração só se nenhuma servir; segunda chamada INDEPENDENTE valida; publicação apenas se aprovada.
 * Orçamento administrativo separado (não consome franquia do aluno). Acervo separado do banco oficial.
 */
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { callStructured } from "@/integrations/openai/client";
import { activePrompt } from "@/integrations/openai/prompts";
import { equivalentSearchOrder, structuralTwinChecks, twinApproved, twinDraftSchema, twinValidationSchema, type Alternative } from "./rules";
import { logAiUsage } from "@/modules/admin/ai";

async function generationAllowed() {
  const db = await getDb();
  const [cfg] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, "twin_generation_enabled"));
  const [kill] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, "ai_kill_switch"));
  return Boolean((cfg?.value as { enabled?: boolean })?.enabled) && !(kill?.value as { enabled?: boolean })?.enabled;
}

/** encontra um item equivalente ainda não visto para confirmar transferência */
export async function findEquivalent(userId: string, questionId: string) {
  const db = await getDb();
  const [principal] = await db.select().from(schema.questionClassifications).where(and(eq(schema.questionClassifications.questionId, questionId), eq(schema.questionClassifications.role, "principal")));
  if (!principal) throw notFound("Classificação da questão");
  const seenQ = (await db.select({ q: schema.questionAttempts.questionId }).from(schema.questionAttempts).where(eq(schema.questionAttempts.userId, userId))).map((r) => r.q).filter(Boolean) as string[];
  const seenT = (await db.select({ t: schema.questionAttempts.twinId }).from(schema.questionAttempts).where(eq(schema.questionAttempts.userId, userId))).map((r) => r.t).filter(Boolean) as string[];
  const official = await db
    .select({ id: schema.questions.id })
    .from(schema.questions)
    .innerJoin(schema.questionClassifications, and(eq(schema.questionClassifications.questionId, schema.questions.id), eq(schema.questionClassifications.skillId, principal.skillId), eq(schema.questionClassifications.role, "principal")))
    .where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.annulled, false), seenQ.length ? notInArray(schema.questions.id, [...seenQ, questionId]) : notInArray(schema.questions.id, [questionId])));
  const twins = await db.select({ id: schema.twinQuestions.id }).from(schema.twinQuestions).where(and(eq(schema.twinQuestions.skillId, principal.skillId), eq(schema.twinQuestions.status, "aprovada"), seenT.length ? notInArray(schema.twinQuestions.id, seenT) : undefined));
  const decision = equivalentSearchOrder({ officialUnseen: official.map((o) => o.id), approvedTwinsUnseen: twins.map((t) => t.id), generationAllowed: await generationAllowed() });
  if (decision.kind !== "gerar") return decision;
  const generated = await generateTwin(questionId, principal.skillId);
  return generated ? { kind: "gemea" as const, id: generated } : { kind: "nenhuma" as const, reason: "A questão gerada não passou na validação independente; nenhuma alternativa foi publicada." };
}

export async function generateTwin(questionId: string, skillId: string): Promise<string | null> {
  const db = await getDb();
  const [q] = await db.select().from(schema.questions).where(eq(schema.questions.id, questionId));
  if (!q) return null;
  const gen = activePrompt("gemea_geracao");
  const reference = JSON.stringify({ enunciado: q.stem, texto_apoio: q.supportText, alternativas: q.alternatives, gabarito: q.answerKey, resolucao: q.solution, dificuldade: q.difficulty });
  const draftOut = await callStructured({ feature: "gemea_geracao", role: "mini", system: gen.system, user: `QUESTÃO DE REFERÊNCIA:\n${reference}`, schema: twinDraftSchema, maxOutputTokens: 1800 });
  await logAiUsage({ userId: null, feature: "gemea_geracao", outcome: draftOut, promptVersion: gen.version });
  if (draftOut.status !== "ok") return null;
  const draft = draftOut.data;
  const structural = structuralTwinChecks(draft);
  const [twin] = await db.insert(schema.twinQuestions).values({ originQuestionId: q.id, skillId, stem: draft.stem, alternatives: draft.alternatives, answerKey: draft.answerKey, solution: draft.solution, difficulty: draft.difficulty, status: "em_validacao", model: draftOut.model, promptVersion: gen.version }).returning();
  await db.insert(schema.twinValidations).values({ twinId: twin.id, kind: "estrutural", verdict: structural.ok ? "aprovada" : "rejeitada", checks: structural });
  if (!structural.ok) {
    await db.update(schema.twinQuestions).set({ status: "rejeitada" }).where(eq(schema.twinQuestions.id, twin.id));
    return null;
  }
  const val = activePrompt("gemea_validacao");
  const blind = JSON.stringify({ referencia: { enunciado: q.stem, alternativas: q.alternatives }, nova_questao: { enunciado: draft.stem, alternativas: draft.alternatives as Alternative[] }, gabarito_proposto: draft.answerKey, resolucao_proposta: draft.solution });
  const valOut = await callStructured({ feature: "gemea_validacao", role: "mini", system: val.system, user: blind, schema: twinValidationSchema, maxOutputTokens: 1200 });
  await logAiUsage({ userId: null, feature: "gemea_validacao", outcome: valOut, promptVersion: val.version });
  const approved = valOut.status === "ok" && twinApproved(structural, valOut.data, draft);
  await db.insert(schema.twinValidations).values({ twinId: twin.id, kind: "ia_independente", verdict: approved ? "aprovada" : "rejeitada", checks: valOut.status === "ok" ? valOut.data : { error: "error" in valOut ? valOut.error : "falha" }, model: valOut.model });
  await db.update(schema.twinQuestions).set({ status: approved ? "aprovada" : "rejeitada" }).where(eq(schema.twinQuestions.id, twin.id));
  return approved ? twin.id : null;
}

export async function getTwinPublic(id: string) {
  const db = await getDb();
  const [t] = await db.select().from(schema.twinQuestions).where(and(eq(schema.twinQuestions.id, id), eq(schema.twinQuestions.status, "aprovada")));
  if (!t) throw notFound("Questão");
  return { id: t.id, stem: t.stem, alternatives: t.alternatives as Alternative[], difficulty: t.difficulty, isTwin: true as const };
}

export async function twinsByIds(ids: string[]) {
  if (!ids.length) return [];
  const db = await getDb();
  return db.select().from(schema.twinQuestions).where(inArray(schema.twinQuestions.id, ids));
}
