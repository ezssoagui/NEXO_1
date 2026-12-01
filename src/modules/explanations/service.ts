import "server-only";
/**
 * Explicação ativa (2.5, 5.4, 7.4): texto digitado, sem pistas antes do envio.
 * Franquia diária reservada antes da chamada, confirmada só com avaliação válida;
 * falha técnica ou avaliação inválida não consome franquia nem altera domínio (7.8).
 */
import { and, desc, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { EXPLANATION_MAX_CHARS } from "@/config/pedagogy";
import { callStructured } from "@/integrations/openai/client";
import { activePrompt } from "@/integrations/openai/prompts";
import { redactPII } from "@/integrations/openai/privacy";
import { explanationEvaluationSchema, type ExplanationEvaluation } from "./schema";
import { reserve, confirm, release } from "@/modules/quotas/service";
import { deriveFromExplanation } from "@/modules/mastery/evidence";
import { recordEvidence } from "@/modules/mastery/service";
import { awardXp } from "@/modules/gamification/service";
import { logAiUsage } from "@/modules/admin/ai";
import { userPlan } from "@/modules/subscriptions/service";
import { getCurriculum } from "@/modules/curriculum/service";

export async function getActivity(id: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.conceptualActivities).where(and(eq(schema.conceptualActivities.id, id), eq(schema.conceptualActivities.status, "publicado")));
  if (!a) throw notFound("Atividade");
  // pontos esperados NUNCA são enviados ao cliente antes do envio (7.4, 7.7)
  return { id: a.id, skillId: a.skillId, kind: a.kind, prompt: a.prompt };
}

export async function activitiesForSkill(skillId: string) {
  const db = await getDb();
  const rows = await db.select().from(schema.conceptualActivities).where(and(eq(schema.conceptualActivities.skillId, skillId), eq(schema.conceptualActivities.status, "publicado")));
  return rows.map((a) => ({ id: a.id, kind: a.kind, prompt: a.prompt }));
}

/** avaliador simulado local: determinístico e rotulado; não gera evidência (somente para testar a interface) */
function simulate(answer: string, expected: string[]): ExplanationEvaluation {
  const low = answer.toLowerCase();
  const hits = expected.filter((p) => p.toLowerCase().split(/\W+/).filter((w) => w.length > 4).some((w) => low.includes(w)));
  const score = (Math.min(3, Math.round((hits.length / Math.max(1, expected.length)) * 3)) as 0 | 1 | 2 | 3);
  return {
    score,
    criteria: { correctness: score >= 2 ? "correta" : score === 1 ? "parcial" : "incorreta", completeness: score === 3 ? "completa" : score >= 1 ? "parcial" : "insuficiente", relations: score >= 2 ? "presentes" : "parciais" },
    justification: "Avaliação SIMULADA do ambiente local (sem IA configurada), baseada em sobreposição de termos. Não representa avaliação real.",
    keyPointsHit: hits,
    misconceptions: [],
    feedback: "Configure OPENAI_API_KEY para avaliação conceitual real. Esta resposta simulada serve apenas para testar o fluxo.",
    nextStep: "Revise os pontos centrais do conteúdo e tente explicar com exemplos.",
  };
}

export async function submitExplanation(userId: string, p: { activityId: string; answer: string; requestId: string }) {
  const answer = p.answer.trim();
  if (answer.length < 20) throw new AppError("resposta_curta", "Escreva uma explicação com pelo menos algumas frases.");
  if (answer.length > EXPLANATION_MAX_CHARS) throw new AppError("resposta_longa", `Limite de ${EXPLANATION_MAX_CHARS} caracteres.`);
  const db = await getDb();
  const [act] = await db.select().from(schema.conceptualActivities).where(and(eq(schema.conceptualActivities.id, p.activityId), eq(schema.conceptualActivities.status, "publicado")));
  if (!act) throw notFound("Atividade");
  const [dup] = await db.select().from(schema.explanationAttempts).where(and(eq(schema.explanationAttempts.userId, userId), eq(schema.explanationAttempts.requestId, p.requestId)));
  if (dup) return dup;

  const reservation = await reserve(userId, "explicacoes_ativas", p.requestId);
  const [attempt] = await db.insert(schema.explanationAttempts).values({ userId, activityId: act.id, answer, status: "em_avaliacao", requestId: p.requestId }).returning();
  const tree = await getCurriculum();
  const node = tree.bySkill.get(act.skillId);
  const [profile] = await db.select({ name: schema.profiles.name }).from(schema.profiles).where(eq(schema.profiles.id, userId));
  // contexto pedagógico suficiente, sem identificadores pessoais (7.3, 13.4)
  const mastery = await db.select().from(schema.skillMastery).where(and(eq(schema.skillMastery.userId, userId), eq(schema.skillMastery.skillId, act.skillId)));
  const prompt = activePrompt("explicacao");
  const user = JSON.stringify({
    conteudo: node ? `${node.disciplineName} > ${node.topicName} > ${node.name}` : "—",
    tipo_atividade: act.kind,
    pergunta: act.prompt,
    pontos_esperados: act.expectedPoints,
    contexto_do_estudante: { estado_dominio: mastery[0]?.state ?? "nao_avaliado", compreensao_anterior: mastery[0]?.c ?? null },
    resposta_do_estudante: redactPII(answer, profile?.name ? profile.name.split(" ") : []),
  });
  const { plan } = await userPlan(userId);
  const outcome = await callStructured({ feature: "explicacao", role: "nano", system: prompt.system, user, schema: explanationEvaluationSchema, maxOutputTokens: 700 }, () => simulate(answer, act.expectedPoints as string[]));
  await logAiUsage({ userId, plan, feature: "explicacao", outcome, promptVersion: prompt.version, requestId: p.requestId });

  if (outcome.status === "ok" || outcome.status === "simulado") {
    const [ev] = await db.insert(schema.aiEvaluations).values({ feature: "explicacao", subjectId: attempt.id, output: outcome.data, valid: true }).returning();
    const feedback = { ...outcome.data, simulated: outcome.status === "simulado", model: outcome.model, promptVersion: prompt.version };
    const [updated] = await db.update(schema.explanationAttempts).set({ status: "avaliada", score: outcome.data.score, feedback, aiEvaluationId: ev.id }).where(eq(schema.explanationAttempts.id, attempt.id)).returning();
    if (outcome.status === "ok") {
      await confirm(reservation);
      await recordEvidence(userId, [deriveFromExplanation({ attemptId: attempt.id, skillId: act.skillId, score: outcome.data.score, occurredAt: new Date() })]);
    } else {
      await release(reservation); // simulação local não consome franquia nem gera evidência
    }
    await awardXp(userId, "explicacao_ativa", `exp:${attempt.id}`);
    return updated;
  }
  await release(reservation);
  if (outcome.status === "invalido") await db.insert(schema.aiEvaluations).values({ feature: "explicacao", subjectId: attempt.id, output: (outcome.raw as object) ?? null, valid: false, validationErrors: { error: outcome.error } });
  const status = outcome.status === "indisponivel" ? "indisponivel" : outcome.status === "invalido" ? "invalida" : "falha";
  const [updated] = await db.update(schema.explanationAttempts).set({ status }).where(eq(schema.explanationAttempts.id, attempt.id)).returning();
  return updated;
}

export async function explanationHistory(userId: string, activityId?: string) {
  const db = await getDb();
  const conds = [eq(schema.explanationAttempts.userId, userId)];
  if (activityId) conds.push(eq(schema.explanationAttempts.activityId, activityId));
  return db.select().from(schema.explanationAttempts).where(and(...conds)).orderBy(desc(schema.explanationAttempts.createdAt)).limit(50);
}

/** 7.8 — estudante pode reportar avaliação inadequada */
export async function reportEvaluation(userId: string, attemptId: string, message: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.explanationAttempts).where(and(eq(schema.explanationAttempts.id, attemptId), eq(schema.explanationAttempts.userId, userId)));
  if (!a) throw notFound("Avaliação");
  if (a.aiEvaluationId) await db.update(schema.aiEvaluations).set({ reportedByUser: true }).where(eq(schema.aiEvaluations.id, a.aiEvaluationId));
  await db.insert(schema.feedback).values({ userId, kind: "correcao_inadequada", targetKind: "explicacao", targetId: attemptId, message });
}
