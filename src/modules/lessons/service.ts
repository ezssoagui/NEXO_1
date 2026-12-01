import "server-only";
/** Aulas, microaulas e materiais armazenados e validados (5.1, 5.11). Leitura não comprova domínio. */
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { notFound } from "@/lib/errors";
import { userPlan } from "@/modules/subscriptions/service";
import { awardXp } from "@/modules/gamification/service";
import { getCurriculum } from "@/modules/curriculum/service";

export async function lessonsForSubtopic(subtopicId: string) {
  const db = await getDb();
  return db.select().from(schema.lessons).where(and(eq(schema.lessons.subtopicId, subtopicId), eq(schema.lessons.status, "publicado"))).orderBy(asc(schema.lessons.position));
}

export async function lessonAccess(userId: string, lesson: { tier: string }) {
  const { plan } = await userPlan(userId);
  return plan !== "gratuito" || lesson.tier === "gratuito";
}

export async function getLesson(userId: string, id: string) {
  const db = await getDb();
  const [l] = await db.select().from(schema.lessons).where(and(eq(schema.lessons.id, id), eq(schema.lessons.status, "publicado")));
  if (!l) throw notFound("Aula");
  const allowed = await lessonAccess(userId, l);
  const now = new Date();
  if (allowed) await db.insert(schema.lessonProgress).values({ userId, lessonId: id, openedAt: now }).onConflictDoNothing();
  const [progress] = await db.select().from(schema.lessonProgress).where(and(eq(schema.lessonProgress.userId, userId), eq(schema.lessonProgress.lessonId, id)));
  const tree = await getCurriculum();
  const node = [...tree.bySkill.values()].find((n) => n.id === l.subtopicId) ?? null;
  return { lesson: allowed ? l : { ...l, bodyMd: "" }, allowed, progress: progress ?? null, node };
}

/** conclusão gera XP (aula 20 / microaula 10) e registra leitura — sem atualizar domínio (2.14) */
export async function completeLesson(userId: string, id: string) {
  const db = await getDb();
  const [l] = await db.select().from(schema.lessons).where(eq(schema.lessons.id, id));
  if (!l) throw notFound("Aula");
  if (!(await lessonAccess(userId, l))) throw notFound("Aula");
  await db.insert(schema.lessonProgress).values({ userId, lessonId: id, openedAt: new Date(), completedAt: new Date() }).onConflictDoUpdate({ target: [schema.lessonProgress.userId, schema.lessonProgress.lessonId], set: { completedAt: new Date() } });
  const activity = l.kind === "aula" ? "aula" : "microaula";
  return awardXp(userId, activity, `lesson:${id}`);
}

export async function progressForSubtopics(userId: string, subtopicIds: string[]) {
  if (!subtopicIds.length) return new Map<string, { total: number; done: number }>();
  const db = await getDb();
  const ls = await db.select({ id: schema.lessons.id, sub: schema.lessons.subtopicId }).from(schema.lessons).where(and(inArray(schema.lessons.subtopicId, subtopicIds), eq(schema.lessons.status, "publicado")));
  const done = ls.length ? await db.select({ id: schema.lessonProgress.lessonId }).from(schema.lessonProgress).where(and(eq(schema.lessonProgress.userId, userId), inArray(schema.lessonProgress.lessonId, ls.map((l) => l.id)))) : [];
  const doneSet = new Set(done.map((d) => d.id));
  const map = new Map<string, { total: number; done: number }>();
  for (const l of ls) {
    const m = map.get(l.sub) ?? { total: 0, done: 0 };
    m.total += 1;
    if (doneSet.has(l.id)) m.done += 1;
    map.set(l.sub, m);
  }
  return map;
}
