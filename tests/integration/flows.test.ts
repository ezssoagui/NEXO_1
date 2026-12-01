/**
 * Integração com Postgres real em memória (PGlite + migrações do Supabase) — casos da 15.12:
 * quotas concorrentes e idempotentes, falha de IA não consome franquia, webhook duplicado,
 * XP sem duplicidade, evidência sem dupla contagem, recomendação para aluno novo.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { confirm, quotaStatus, release, reserve } from "@/modules/quotas/service";
import { processWebhook, userPlan } from "@/modules/subscriptions/service";
import { awardXp, gamificationSummary } from "@/modules/gamification/service";
import { recordAttempts } from "@/modules/questions/service";
import { invalidateCurriculumCache } from "@/modules/curriculum/service";
import { refreshRecommendations } from "@/modules/adaptive-engine/service";
import { submitExplanation } from "@/modules/explanations/service";

const user = randomUUID();
let questionId = "";
let skillId = "";
let activityId = "";

beforeAll(async () => {
  const db = await getDb();
  await db.insert(schema.profiles).values({ id: user, name: "Teste", displayName: "T", email: `t-${user}@x.local`, enemTargetYear: 2027 });
  await db.insert(schema.preferences).values({ userId: user });
  const [v] = await db.insert(schema.curriculumVersions).values({ version: `teste-${user}`, status: "publicado" }).returning();
  const [a] = await db.insert(schema.areas).values({ code: "MT", slug: "matematica", name: "Matemática", position: 0, curriculumVersionId: v.id }).returning();
  const [d] = await db.insert(schema.disciplines).values({ areaId: a.id, slug: "matematica", name: "Matemática", position: 0 }).returning();
  const [t] = await db.insert(schema.topics).values({ disciplineId: d.id, slug: "mt--basica", name: "Básica", position: 0 }).returning();
  const [s] = await db.insert(schema.subtopics).values({ topicId: t.id, slug: "mt--razoes", name: "Razões", position: 0, relevance: "alta", relevanceStatus: "checklist_v1" }).returning();
  const [sk] = await db.insert(schema.skills).values({ subtopicId: s.id, slug: "mt--razoes", name: "Razões", curriculumVersionId: v.id }).returning();
  skillId = sk.id;
  const [q] = await db.insert(schema.questions).values({ year: 2026, editionType: "amostra_sintetica", areaCode: "MT", stem: "Teste", alternatives: ["A", "B", "C", "D", "E"].map((l) => ({ letter: l, text: l })), answerKey: "C", difficulty: "facil", difficultySource: "pedagogica_provisoria", solution: "x", status: "publicado", rightsStatus: "proprio", isSyntheticSample: true }).returning();
  questionId = q.id;
  await db.insert(schema.questionClassifications).values({ questionId, skillId, role: "principal", confidence: "validada", origin: "humana", curriculumVersionId: v.id });
  const [act] = await db.insert(schema.conceptualActivities).values({ skillId, kind: "definicao", prompt: "Explique razão.", expectedPoints: ["comparação por divisão"], status: "publicado", rightsStatus: "proprio" }).returning();
  activityId = act.id;
  invalidateCurriculumCache();
});

describe("franquias transacionais (15.9)", () => {
  it("Gratuito: 1 explicação/dia; reserva concorrente além do limite é recusada", async () => {
    const r1 = await reserve(user, "explicacoes_ativas", "req-a");
    await expect(reserve(user, "explicacoes_ativas", "req-b")).rejects.toMatchObject({ code: "franquia_esgotada" });
    await release(r1);
    const r2 = await reserve(user, "explicacoes_ativas", "req-c");
    await confirm(r2);
    expect((await quotaStatus(user, "explicacoes_ativas")).used).toBe(1);
  });
  it("mesmo requestId não cobra duas vezes", async () => {
    const r = await reserve(user, "redacoes_completas", "dup-1");
    await confirm(r);
    const again = await reserve(user, "redacoes_completas", "dup-1");
    await confirm(again);
    expect((await quotaStatus(user, "redacoes_completas")).used).toBe(1);
  });
});

describe("falha de IA não consome franquia (5.4, 7.8)", () => {
  it("sem IA configurada no ambiente de teste, a tentativa fica sem consumo", async () => {
    const other = randomUUID();
    const db = await getDb();
    await db.insert(schema.profiles).values({ id: other, name: "Outro", displayName: "O", email: `o-${other}@x.local`, enemTargetYear: 2027 });
    const r = await submitExplanation(other, { activityId, answer: "Razão é a comparação entre duas grandezas por meio de uma divisão.", requestId: "exp-int-1" });
    expect(["indisponivel", "avaliada"]).toContain(r.status);
    const after = await quotaStatus(other, "explicacoes_ativas");
    expect(after.used).toBe(0);
    expect(after.reserved).toBe(0);
    const ev = await db.select().from(schema.learningEvidence).where(eq(schema.learningEvidence.userId, other));
    expect(ev).toHaveLength(0); // avaliação indisponível/simulada não altera o domínio
  });
});

describe("webhook idempotente (15.9) e plano efetivo", () => {
  it("evento duplicado é ignorado e o plano vira Plus", async () => {
    const db = await getDb();
    const [sub] = await db.insert(schema.subscriptions).values({ userId: user, planId: "plus", cycle: "mensal", status: "pendente" }).returning();
    const payload = { id: "evt_1", event: "PAYMENT_CONFIRMED", payment: { id: "pay_1", externalReference: sub.id, value: 29.9, netValue: 28.5 } };
    expect(await processWebhook("asaas", payload)).toMatchObject({ processed: true });
    expect(await processWebhook("asaas", payload)).toMatchObject({ duplicate: true });
    expect((await userPlan(user)).plan).toBe("plus");
    const pays = await db.select().from(schema.payments).where(eq(schema.payments.userId, user));
    expect(pays).toHaveLength(1);
  });
});

describe("XP sem duplicidade (9.7)", () => {
  it("o mesmo evento de origem gera XP uma única vez", async () => {
    await awardXp(user, "aula", "lesson:x");
    await awardXp(user, "aula", "lesson:x");
    expect((await gamificationSummary(user)).xp).toBeGreaterThanOrEqual(20);
    const db = await getDb();
    const rows = await db.select().from(schema.xpEvents).where(eq(schema.xpEvents.dedupeKey, "aula:lesson:x"));
    expect(rows).toHaveLength(1);
  });
});

describe("evidência única e domínio (2.14, A.3)", () => {
  it("tentativa registrada gera evidência R, atualiza domínio e caderno de erros", async () => {
    await recordAttempts(user, [{ questionId, selected: "A" }], "avulsa", null);
    const db = await getDb();
    const ev = await db.select().from(schema.learningEvidence).where(eq(schema.learningEvidence.userId, user));
    expect(ev.filter((e) => e.dimension === "R")).toHaveLength(1);
    const [m] = await db.select().from(schema.skillMastery).where(eq(schema.skillMastery.userId, user));
    expect(m.state).toBe("em_aprendizagem");
    const notebook = await db.select().from(schema.errorNotebook).where(eq(schema.errorNotebook.userId, user));
    expect(notebook).toHaveLength(1);
  });
  it("reenvio do mesmo contexto de lista não duplica a tentativa", async () => {
    const listId = randomUUID();
    await recordAttempts(user, [{ questionId, selected: "C" }], "lista", listId);
    await recordAttempts(user, [{ questionId, selected: "C" }], "lista", listId);
    const db = await getDb();
    const attempts = await db.select().from(schema.questionAttempts).where(eq(schema.questionAttempts.contextId, listId));
    expect(attempts).toHaveLength(1);
  });
});

describe("motor para aluno novo (2.1, 4.2)", () => {
  it("gera fila de recomendações sem diagnóstico obrigatório", async () => {
    const recs = await refreshRecommendations(user);
    expect(recs.length).toBeGreaterThan(0);
    expect(recs[0].reason.length).toBeGreaterThan(5);
  });
});
