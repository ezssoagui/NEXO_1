import "server-only";
/**
 * Serviço do motor adaptativo (2.1, 2.8, 4.2–4.7, 5.8, 15.5). Lê o perfil único, ranqueia,
 * persiste recomendações com fatores auditáveis e monta sessões estáveis.
 */
import { and, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { composeSession, rankRecommendations, type SessionInventory, type SkillProfile, type SessionPlan } from "./engine";
import { getCurriculum } from "@/modules/curriculum/service";
import { userPlan } from "@/modules/subscriptions/service";
import { consume } from "@/modules/quotas/service";
import type { Category, Difficulty, MasteryState } from "@/config/pedagogy";
import { dayKey } from "@/lib/time";

export async function examDateFor(targetYear: number | null): Promise<Date | null> {
  const db = await getDb();
  const [row] = await db.select().from(schema.appConfig).where(eq(schema.appConfig.key, "enem_dates"));
  const v = row?.value as { day1?: string } | undefined;
  if (v?.day1 && (!targetYear || v.day1.startsWith(String(targetYear)))) return new Date(`${v.day1}T12:00:00-03:00`);
  // referência quando a data oficial do ano-alvo ainda não foi configurada: primeiro domingo de novembro
  if (!targetYear) return null;
  const d = new Date(Date.UTC(targetYear, 10, 1, 15));
  while (d.getUTCDay() !== 0) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

export async function buildProfiles(userId: string, now = new Date()): Promise<SkillProfile[]> {
  const db = await getDb();
  const tree = await getCurriculum();
  const mastery = await db.select().from(schema.skillMastery).where(eq(schema.skillMastery.userId, userId));
  const byM = new Map(mastery.map((m) => [m.skillId, m]));
  const recent = await db
    .select({ skillId: schema.questionClassifications.skillId, isCorrect: schema.questionAttempts.isCorrect, errorType: schema.questionAttempts.errorType, at: schema.questionAttempts.createdAt })
    .from(schema.questionAttempts)
    .innerJoin(schema.questionClassifications, and(eq(schema.questionClassifications.questionId, schema.questionAttempts.questionId), eq(schema.questionClassifications.role, "principal")))
    .where(and(eq(schema.questionAttempts.userId, userId), gte(schema.questionAttempts.createdAt, new Date(now.getTime() - 120 * 86_400_000))))
    .orderBy(desc(schema.questionAttempts.createdAt));
  const results = new Map<string, boolean[]>();
  const errTypes = new Map<string, string[]>();
  for (const r of recent) {
    results.set(r.skillId, [...(results.get(r.skillId) ?? []), r.isCorrect]);
    if (r.errorType) errTypes.set(r.skillId, [...(errTypes.get(r.skillId) ?? []), r.errorType]);
  }
  const reviews = await db.select().from(schema.reviewSchedules).where(and(eq(schema.reviewSchedules.userId, userId), eq(schema.reviewSchedules.status, "pendente")));
  const reviewBy = new Map(reviews.map((r) => [r.skillId, r.dueAt]));
  const dueCards = await db
    .select({ skillId: schema.flashcards.skillId, n: sql<number>`count(*)::int` })
    .from(schema.flashcardStates)
    .innerJoin(schema.flashcards, eq(schema.flashcards.id, schema.flashcardStates.cardId))
    .where(and(eq(schema.flashcardStates.userId, userId), lte(schema.flashcardStates.due, now)))
    .groupBy(schema.flashcards.skillId);
  const cardsBy = new Map(dueCards.map((c) => [c.skillId, Number(c.n)]));
  const dependents = new Map<string, string[]>();
  for (const c of tree.connections) dependents.set(c.from, [...(dependents.get(c.from) ?? []), c.to]);

  return tree.eligibleSkillIds.map((skillId) => {
    const node = tree.bySkill.get(skillId)!;
    const m = byM.get(skillId);
    const deps = dependents.get(skillId) ?? [];
    const depNeed = deps.length ? deps.reduce((s, d) => s + (1 - (byM.get(d)?.d ?? 50) / 100), 0) / deps.length : 0;
    const counts = (m?.evidenceSummary as { counts?: Record<string, number> } | undefined)?.counts;
    return {
      skillId,
      subtopicName: node.name,
      disciplineSlug: node.disciplineSlug,
      areaCode: node.areaCode,
      relevance: node.relevance,
      state: (m?.state as MasteryState) ?? "nao_avaliado",
      d: m?.d ?? null, r: m?.r ?? null, c: m?.c ?? null, t: m?.t ?? null, m: m?.m ?? null,
      evidenceCount: counts ? Object.values(counts).reduce((a, b) => a + b, 0) : 0,
      lastEvidenceAt: m?.lastEvidenceAt ?? null,
      recentResults: results.get(skillId) ?? [],
      recentErrorTypes: errTypes.get(skillId) ?? [],
      reviewDueAt: reviewBy.get(skillId) ?? null,
      dueFlashcards: cardsBy.get(skillId) ?? 0,
      dependents: deps.length,
      dependentsNeed: depNeed,
      isFundamental: deps.length > 0 || node.topicName === "Matemática Básica",
    };
  });
}

/** Recalcula a fila única; respeita adiamentos/dispensas do aluno (4.3, 4.6) */
export async function refreshRecommendations(userId: string, now = new Date()) {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, userId));
  const examDate = await examDateFor(profile?.enemTargetYear ?? null);
  const existing = await db.select().from(schema.recommendations).where(eq(schema.recommendations.userId, userId));
  const excluded = new Set(existing.filter((r) => (r.status === "adiada" && r.snoozedUntil && r.snoozedUntil > now) || (r.status === "dispensada" && r.createdAt > new Date(now.getTime() - 14 * 86_400_000))).map((r) => r.skillId));
  const profiles = await buildProfiles(userId, now);
  const ranked = rankRecommendations(profiles, { now, examDate, limit: 12, perDiscipline: 2, excluded });
  await db.transaction(async (tx) => {
    await tx.delete(schema.recommendations).where(and(eq(schema.recommendations.userId, userId), eq(schema.recommendations.status, "ativa")));
    if (ranked.length) {
      await tx.insert(schema.recommendations).values(ranked.map((r) => ({ userId, skillId: r.skillId, category: r.category, score: r.score, factors: r.factors, reason: r.reason, rulesVersion: r.rulesVersion })));
    }
  });
  return ranked;
}

export async function activeRecommendations(userId: string, category?: Category) {
  const db = await getDb();
  const conds = [eq(schema.recommendations.userId, userId), eq(schema.recommendations.status, "ativa")];
  if (category) conds.push(eq(schema.recommendations.category, category));
  let rows = await db.select().from(schema.recommendations).where(and(...conds)).orderBy(desc(schema.recommendations.score));
  if (!rows.length && !category) {
    await refreshRecommendations(userId);
    rows = await db.select().from(schema.recommendations).where(and(...conds)).orderBy(desc(schema.recommendations.score));
  }
  const tree = await getCurriculum();
  return rows.map((r) => ({ ...r, node: tree.bySkill.get(r.skillId) ?? null }));
}

export async function actOnRecommendation(userId: string, id: string, action: "adiar" | "dispensar") {
  const db = await getDb();
  const [rec] = await db.select().from(schema.recommendations).where(and(eq(schema.recommendations.id, id), eq(schema.recommendations.userId, userId)));
  if (!rec) throw notFound("Recomendação");
  await db.update(schema.recommendations).set(action === "adiar" ? { status: "adiada", snoozedUntil: new Date(Date.now() + 3 * 86_400_000) } : { status: "dispensada" }).where(eq(schema.recommendations.id, id));
}

/** inventário do acervo para a habilidade (itens publicados, gêmeas aprovadas, aulas, atividades) */
async function inventoryFor(userId: string, skillId: string, plan: string): Promise<SessionInventory> {
  const db = await getDb();
  const tree = await getCurriculum();
  const node = tree.bySkill.get(skillId);
  const seenRows = await db.select({ q: schema.questionAttempts.questionId, t: schema.questionAttempts.twinId }).from(schema.questionAttempts).where(eq(schema.questionAttempts.userId, userId));
  const seenQ = new Set(seenRows.map((r) => r.q).filter(Boolean));
  const seenT = new Set(seenRows.map((r) => r.t).filter(Boolean));
  const official = await db
    .select({ id: schema.questions.id, difficulty: schema.questions.difficulty })
    .from(schema.questions)
    .innerJoin(schema.questionClassifications, and(eq(schema.questionClassifications.questionId, schema.questions.id), eq(schema.questionClassifications.skillId, skillId), eq(schema.questionClassifications.role, "principal")))
    .where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.annulled, false)));
  const twins = await db.select({ id: schema.twinQuestions.id, difficulty: schema.twinQuestions.difficulty }).from(schema.twinQuestions).where(and(eq(schema.twinQuestions.skillId, skillId), eq(schema.twinQuestions.status, "aprovada")));
  const lessons = node ? await db.select().from(schema.lessons).where(and(eq(schema.lessons.subtopicId, node.id), eq(schema.lessons.status, "publicado"))) : [];
  const acts = await db.select().from(schema.conceptualActivities).where(and(eq(schema.conceptualActivities.skillId, skillId), eq(schema.conceptualActivities.status, "publicado")));
  const doneActs = new Set((await db.select({ a: schema.explanationAttempts.activityId }).from(schema.explanationAttempts).where(and(eq(schema.explanationAttempts.userId, userId), eq(schema.explanationAttempts.status, "avaliada")))).map((r) => r.a));
  const due = await db
    .select({ id: schema.flashcards.id })
    .from(schema.flashcardStates)
    .innerJoin(schema.flashcards, eq(schema.flashcards.id, schema.flashcardStates.cardId))
    .where(and(eq(schema.flashcardStates.userId, userId), eq(schema.flashcards.skillId, skillId), lte(schema.flashcardStates.due, new Date())));
  return {
    lessons: lessons.map((l) => ({ id: l.id, kind: l.kind, title: l.title, minutes: l.minutes, tier: l.tier })),
    officialItems: official.map((q) => ({ id: q.id, difficulty: q.difficulty as Difficulty, seen: seenQ.has(q.id) })),
    twinItems: twins.map((t) => ({ id: t.id, difficulty: t.difficulty as Difficulty, seen: seenT.has(t.id) })),
    activities: acts.map((a) => ({ id: a.id, prompt: a.prompt, kind: a.kind, done: doneActs.has(a.id) })),
    dueCardIds: due.map((d) => d.id),
    lessonsAllowed: (tier) => plan !== "gratuito" || tier === "gratuito",
  };
}

/** Prévia do plano: o aluno consulta e pode ajustar antes de começar (4.4, 5.8) */
export async function previewSession(userId: string, skillId: string, category?: Category): Promise<SessionPlan & { skillId: string }> {
  const profiles = await buildProfiles(userId);
  const p = profiles.find((x) => x.skillId === skillId);
  if (!p) throw notFound("Habilidade");
  const { plan } = await userPlan(userId);
  const inv = await inventoryFor(userId, skillId, plan);
  const cat = category ?? (await import("./engine")).categorize(p, (await import("./engine")).computeFactors(p, new Date()));
  return { ...composeSession(p, cat, inv), skillId };
}

/** Cria a sessão com plano fixado; franquia de sessões adaptativas por dia (11.4) */
export async function createSession(userId: string, p: { skillId: string; category?: Category; origin: "recomendacao" | "livre" | "recuperacao" | "revisao"; removeIndexes?: number[] }) {
  const preview = await previewSession(userId, p.skillId, p.category);
  const activities = preview.activities.filter((_, i) => !(p.removeIndexes ?? []).includes(i));
  if (!activities.length) throw new AppError("sessao_vazia", "A sessão precisa de pelo menos uma atividade.");
  const db = await getDb();
  const [row] = await db
    .insert(schema.studySessions)
    .values({ userId, skillId: p.skillId, category: preview.category, origin: p.origin, plan: { activities, notes: preview.notes, questionTarget: preview.questionTarget }, status: "planejada", rulesVersion: preview.rulesVersion })
    .returning();
  await consume(userId, "sessoes_adaptativas", `sessao:${row.id}`).catch(async (e) => {
    await db.delete(schema.studySessions).where(eq(schema.studySessions.id, row.id));
    throw e;
  });
  if (p.origin === "recomendacao") {
    await db.update(schema.recommendations).set({ status: "aceita" }).where(and(eq(schema.recommendations.userId, userId), eq(schema.recommendations.skillId, p.skillId), eq(schema.recommendations.status, "ativa")));
  }
  return row;
}

export async function getSession(userId: string, id: string) {
  const db = await getDb();
  const [s] = await db.select().from(schema.studySessions).where(and(eq(schema.studySessions.id, id), eq(schema.studySessions.userId, userId)));
  if (!s) throw notFound("Sessão");
  return s;
}

/** Sessão em andamento para "continuar de onde parou" (4.7) */
export async function resumableSession(userId: string) {
  const db = await getDb();
  const [s] = await db.select().from(schema.studySessions).where(and(eq(schema.studySessions.userId, userId), inArray(schema.studySessions.status, ["em_andamento", "pausada", "planejada"]))).orderBy(desc(schema.studySessions.createdAt)).limit(1);
  if (!s) return null;
  const tree = await getCurriculum();
  return { ...s, node: s.skillId ? tree.bySkill.get(s.skillId) ?? null : null };
}

/** registra o resultado de uma atividade; o plano nunca é alterado automaticamente (5.8) */
export async function advanceSession(userId: string, id: string, result: { index: number; outcome: Record<string, unknown> }) {
  const s = await getSession(userId, id);
  if (s.status === "concluida") throw new AppError("sessao_concluida", "Sessão já concluída.");
  const db = await getDb();
  const results = [...((s.results as Array<Record<string, unknown>>) ?? []).filter((r) => r.index !== result.index), { index: result.index, ...result.outcome, at: new Date().toISOString() }];
  const total = ((s.plan as { activities: unknown[] }).activities ?? []).length;
  const nextIndex = Math.min(total, Math.max(s.currentIndex, result.index + 1));
  await db.update(schema.studySessions).set({ results, currentIndex: nextIndex, status: "em_andamento", startedAt: s.startedAt ?? new Date() }).where(eq(schema.studySessions.id, id));
  return { nextIndex, total };
}

export async function setSessionStatus(userId: string, id: string, status: "pausada" | "em_andamento" | "concluida" | "abandonada") {
  const s = await getSession(userId, id);
  const db = await getDb();
  await db.update(schema.studySessions).set({ status, startedAt: s.startedAt ?? new Date(), completedAt: status === "concluida" ? new Date() : s.completedAt }).where(eq(schema.studySessions.id, id));
  if (status === "concluida") await refreshRecommendations(userId);
}

export async function todayKey() {
  return dayKey(new Date());
}
