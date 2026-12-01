import "server-only";
/**
 * Indicadores de desempenho (4.8, 4.9, 8.7–8.10, 10.1). Acertos, cobertura e domínio nunca se confundem.
 * O recipiente do mapa representa % de habilidades CONSOLIDADAS; cobertura é informação separada.
 */
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { getCurriculum, type CurriculumTree } from "@/modules/curriculum/service";
import { curricularIndicators } from "@/modules/mastery/calc";
import type { MasteryState } from "@/config/pedagogy";
import { userAnsweredStats } from "@/modules/questions/service";

export type MapNode = {
  key: string; name: string; level: "area" | "disciplina" | "topico" | "subtopico";
  total: number; evaluated: number; consolidated: number; provisional: number; learning: number;
  coverage: number; curricularMastery: number; correct: number; answered: number;
  skillId?: string; state?: MasteryState; d?: number | null; dims?: { r: number | null; c: number | null; t: number | null; m: number | null };
  children?: MapNode[];
};

function aggregate(name: string, key: string, level: MapNode["level"], children: MapNode[]): MapNode {
  const total = children.reduce((s, c) => s + c.total, 0);
  const evaluated = children.reduce((s, c) => s + c.evaluated, 0);
  const consolidated = children.reduce((s, c) => s + c.consolidated, 0);
  const provisional = children.reduce((s, c) => s + c.provisional, 0);
  const learning = children.reduce((s, c) => s + c.learning, 0);
  const correct = children.reduce((s, c) => s + c.correct, 0);
  const answered = children.reduce((s, c) => s + c.answered, 0);
  return { key, name, level, total, evaluated, consolidated, provisional, learning, correct, answered, coverage: total ? (evaluated / total) * 100 : 0, curricularMastery: total ? (consolidated / total) * 100 : 0, children };
}

export async function masteryMap(userId: string, since?: Date): Promise<{ areas: MapNode[]; overall: MapNode; tree: CurriculumTree }> {
  const db = await getDb();
  const tree = await getCurriculum();
  const mastery = await db.select().from(schema.skillMastery).where(eq(schema.skillMastery.userId, userId));
  const mBy = new Map(mastery.map((m) => [m.skillId, m]));
  const attempts = await db
    .select({ skillId: schema.questionClassifications.skillId, ok: sql<number>`sum(case when ${schema.questionAttempts.isCorrect} then 1 else 0 end)::int`, n: sql<number>`count(*)::int` })
    .from(schema.questionAttempts)
    .innerJoin(schema.questionClassifications, and(eq(schema.questionClassifications.questionId, schema.questionAttempts.questionId), eq(schema.questionClassifications.role, "principal")))
    .where(and(eq(schema.questionAttempts.userId, userId), since ? gte(schema.questionAttempts.createdAt, since) : undefined))
    .groupBy(schema.questionClassifications.skillId);
  const aBy = new Map(attempts.map((a) => [a.skillId, a]));
  const areas = tree.areas.map((a) =>
    aggregate(a.name, a.code, "area", a.disciplines.map((d) =>
      aggregate(d.name, d.slug, "disciplina", d.topics.map((t) =>
        aggregate(t.name, t.slug, "topico", t.subtopics.map((s) => {
          const m = mBy.get(s.skillId);
          const state = (m?.state as MasteryState) ?? "nao_avaliado";
          const at = aBy.get(s.skillId);
          return {
            key: s.slug, name: s.name, level: "subtopico" as const, skillId: s.skillId, state, d: m?.d ?? null,
            dims: { r: m?.r ?? null, c: m?.c ?? null, t: m?.t ?? null, m: m?.m ?? null },
            total: 1, evaluated: state === "nao_avaliado" ? 0 : 1, consolidated: state === "consolidado" ? 1 : 0, provisional: state === "provisorio" ? 1 : 0, learning: state === "em_aprendizagem" ? 1 : 0,
            coverage: state === "nao_avaliado" ? 0 : 100, curricularMastery: state === "consolidado" ? 100 : 0, correct: Number(at?.ok ?? 0), answered: Number(at?.n ?? 0),
          };
        })),
      )),
    )),
  );
  return { areas, overall: aggregate("Currículo", "geral", "area", areas), tree };
}

/** resumo pessoal discreto do dashboard (4.9): acertos, cobertura, domínio, progresso */
export async function dashboardSummary(userId: string) {
  const tree = await getCurriculum();
  const db = await getDb();
  const mastery = await db.select({ skillId: schema.skillMastery.skillId, state: schema.skillMastery.state }).from(schema.skillMastery).where(eq(schema.skillMastery.userId, userId));
  const eligible = new Set(tree.eligibleSkillIds);
  const ind = curricularIndicators(mastery.filter((m) => eligible.has(m.skillId)).map((m) => m.state as MasteryState), tree.eligibleSkillIds.length);
  const stats = await userAnsweredStats(userId);
  return { ...ind, answered: stats.total, correct: stats.correct, accuracy: stats.total ? (stats.correct / stats.total) * 100 : null, curriculumVersion: tree.version };
}

export async function errorTypeBreakdown(userId: string) {
  const db = await getDb();
  return db.select({ type: schema.questionAttempts.errorType, n: sql<number>`count(*)::int` }).from(schema.questionAttempts).where(and(eq(schema.questionAttempts.userId, userId), eq(schema.questionAttempts.isCorrect, false))).groupBy(schema.questionAttempts.errorType);
}

export async function accuracyByDifficulty(userId: string, since?: Date) {
  const db = await getDb();
  return db
    .select({ difficulty: schema.questions.difficulty, ok: sql<number>`sum(case when ${schema.questionAttempts.isCorrect} then 1 else 0 end)::int`, n: sql<number>`count(*)::int` })
    .from(schema.questionAttempts)
    .innerJoin(schema.questions, eq(schema.questions.id, schema.questionAttempts.questionId))
    .where(and(eq(schema.questionAttempts.userId, userId), since ? gte(schema.questionAttempts.createdAt, since) : undefined))
    .groupBy(schema.questions.difficulty);
}

/** evolução semanal de acertos (para a página de desempenho; nunca no dashboard) */
export async function weeklyAccuracy(userId: string, weeks = 12) {
  const db = await getDb();
  const since = new Date(Date.now() - weeks * 7 * 86_400_000);
  return db
    .select({ week: sql<string>`to_char(date_trunc('week', ${schema.questionAttempts.createdAt}), 'YYYY-MM-DD')`, ok: sql<number>`sum(case when ${schema.questionAttempts.isCorrect} then 1 else 0 end)::int`, n: sql<number>`count(*)::int` })
    .from(schema.questionAttempts)
    .where(and(eq(schema.questionAttempts.userId, userId), gte(schema.questionAttempts.createdAt, since)))
    .groupBy(sql`date_trunc('week', ${schema.questionAttempts.createdAt})`)
    .orderBy(sql`date_trunc('week', ${schema.questionAttempts.createdAt})`);
}

export async function recentAttempts(userId: string, limit = 20) {
  const db = await getDb();
  return db
    .select({ id: schema.questionAttempts.id, isCorrect: schema.questionAttempts.isCorrect, context: schema.questionAttempts.context, createdAt: schema.questionAttempts.createdAt, year: schema.questions.year, areaCode: schema.questions.areaCode, difficulty: schema.questions.difficulty, errorType: schema.questionAttempts.errorType })
    .from(schema.questionAttempts)
    .innerJoin(schema.questions, eq(schema.questions.id, schema.questionAttempts.questionId))
    .where(eq(schema.questionAttempts.userId, userId))
    .orderBy(desc(schema.questionAttempts.createdAt))
    .limit(limit);
}
