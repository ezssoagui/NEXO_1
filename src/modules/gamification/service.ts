import "server-only";
/** XP, streak, conquistas e ranking opt-in (etapa 9). Eventos validados no servidor; sem XP duplicado. */
import { and, count, desc, eq, gte, inArray, sql, sum } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { dayKey } from "@/lib/time";
import type { XpActivity } from "@/config/pedagogy";
import { computeStreak, levelFromXp, longestStreak, xpDedupeKey, xpFor } from "./rules";

export async function awardXp(userId: string, activity: XpActivity, sourceId: string, at = new Date()) {
  const db = await getDb();
  const inserted = await db
    .insert(schema.xpEvents)
    .values({ userId, activity, sourceId, xp: xpFor(activity), occurredAt: at, dedupeKey: xpDedupeKey(activity, sourceId) })
    .onConflictDoNothing()
    .returning({ id: schema.xpEvents.id });
  if (!inserted.length) return { awarded: 0 };
  const day = dayKey(at, env.NEXO_TIMEZONE);
  await db
    .insert(schema.dailyActivity)
    .values({ userId, day, validEvents: 1 })
    .onConflictDoUpdate({ target: [schema.dailyActivity.userId, schema.dailyActivity.day], set: { validEvents: sql`${schema.dailyActivity.validEvents} + 1` } });
  await checkAchievements(userId);
  return { awarded: xpFor(activity) };
}

export async function gamificationSummary(userId: string) {
  const db = await getDb();
  const [{ total }] = await db.select({ total: sum(schema.xpEvents.xp) }).from(schema.xpEvents).where(eq(schema.xpEvents.userId, userId));
  const xp = Number(total ?? 0);
  const days = await db.select({ day: schema.dailyActivity.day }).from(schema.dailyActivity).where(eq(schema.dailyActivity.userId, userId));
  const dayList = days.map((d) => String(d.day));
  const today = dayKey(new Date(), env.NEXO_TIMEZONE);
  return { xp, ...levelFromXp(xp), streak: computeStreak(dayList, today), longestStreak: longestStreak(dayList), studyDays: dayList.length };
}

/** Conquistas automáticas simples, sem bônus de XP (9.4) */
export async function checkAchievements(userId: string) {
  const db = await getDb();
  const all = await db.select().from(schema.achievements);
  const have = new Set((await db.select({ id: schema.userAchievements.achievementId }).from(schema.userAchievements).where(eq(schema.userAchievements.userId, userId))).map((r) => r.id));
  const pending = all.filter((a) => !have.has(a.id));
  if (!pending.length) return;
  const counts: Record<string, () => Promise<number>> = {
    question_attempts: async () => (await db.select({ n: count() }).from(schema.questionAttempts).where(eq(schema.questionAttempts.userId, userId)))[0].n,
    explanation_attempts: async () => (await db.select({ n: count() }).from(schema.explanationAttempts).where(and(eq(schema.explanationAttempts.userId, userId), eq(schema.explanationAttempts.status, "avaliada"))))[0].n,
    essays: async () => (await db.select({ n: count() }).from(schema.essays).where(and(eq(schema.essays.userId, userId), eq(schema.essays.kind, "completa"), inArray(schema.essays.status, ["avaliada", "em_avaliacao"]))))[0].n,
    exam_attempts: async () => (await db.select({ n: count() }).from(schema.examAttempts).where(and(eq(schema.examAttempts.userId, userId), eq(schema.examAttempts.status, "finalizado"))))[0].n,
    flashcard_reviews: async () => (await db.select({ n: count() }).from(schema.flashcardReviews).where(eq(schema.flashcardReviews.userId, userId)))[0].n,
    error_notebook_superado: async () => (await db.select({ n: count() }).from(schema.errorNotebook).where(and(eq(schema.errorNotebook.userId, userId), eq(schema.errorNotebook.status, "superado"))))[0].n,
  };
  for (const a of pending) {
    const c = a.criteria as { kind: string; source?: string; min: number; state?: string };
    let value = 0;
    if (c.kind === "count" && c.source && counts[c.source]) value = await counts[c.source]();
    else if (c.kind === "mastery") value = (await db.select({ n: count() }).from(schema.skillMastery).where(and(eq(schema.skillMastery.userId, userId), eq(schema.skillMastery.state, c.state ?? "consolidado"))))[0].n;
    else if (c.kind === "streak") value = (await gamificationSummary(userId)).streak;
    if (value >= c.min) await db.insert(schema.userAchievements).values({ userId, achievementId: a.id }).onConflictDoNothing();
  }
}

export async function userAchievementsList(userId: string) {
  const db = await getDb();
  const all = await db.select().from(schema.achievements);
  const mine = await db.select().from(schema.userAchievements).where(eq(schema.userAchievements.userId, userId));
  const byId = new Map(mine.map((m) => [m.achievementId, m.unlockedAt]));
  return all.map((a) => ({ code: a.code, title: a.title, description: a.description, unlockedAt: byId.get(a.id) ?? null }));
}

/** Ranking por XP, somente opt-in, com nome de exibição; sem notas, escola ou dificuldades (9.6) */
export async function ranking(period: "semanal" | "mensal" | "historico", limit = 50) {
  const db = await getDb();
  const since = period === "semanal" ? new Date(Date.now() - 7 * 86_400_000) : period === "mensal" ? new Date(Date.now() - 30 * 86_400_000) : new Date(0);
  const rows = await db
    .select({ userId: schema.xpEvents.userId, displayName: schema.profiles.displayName, xp: sum(schema.xpEvents.xp) })
    .from(schema.xpEvents)
    .innerJoin(schema.preferences, and(eq(schema.preferences.userId, schema.xpEvents.userId), eq(schema.preferences.rankingOptIn, true)))
    .innerJoin(schema.profiles, eq(schema.profiles.id, schema.xpEvents.userId))
    .where(gte(schema.xpEvents.occurredAt, since))
    .groupBy(schema.xpEvents.userId, schema.profiles.displayName)
    .orderBy(desc(sum(schema.xpEvents.xp)))
    .limit(limit);
  return rows.map((r, i) => ({ position: i + 1, userId: r.userId, displayName: r.displayName, xp: Number(r.xp ?? 0) }));
}
