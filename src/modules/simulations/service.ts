import "server-only";
/**
 * Simulados e diagnóstico (2.2, 4.11, 5.9, 8.8). Opcionais; temporizador conforme modalidade;
 * navegação livre e marcação temporária; sem IA, pistas ou gabarito durante a prova;
 * correção ao final; resultados em acertos/percentuais, nunca TRI.
 */
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { ENEM_FORMAT } from "@/config/pedagogy";
import { composeExam, examResult, type Candidate } from "./compose";
import { recordAttempts, getPublicQuestion } from "@/modules/questions/service";
import { consume } from "@/modules/quotas/service";
import { refreshRecommendations } from "@/modules/adaptive-engine/service";
import type { Difficulty } from "@/config/pedagogy";

export async function listExams() {
  const db = await getDb();
  const exams = await db.select().from(schema.exams).where(eq(schema.exams.kind, "oficial")).orderBy(desc(schema.exams.year), asc(schema.exams.title));
  return exams;
}

async function candidates(userId: string): Promise<Candidate[]> {
  const db = await getDb();
  const rows = await db.select({ id: schema.questions.id, areaCode: schema.questions.areaCode, difficulty: schema.questions.difficulty, year: schema.questions.year, language: schema.questions.language }).from(schema.questions).where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.annulled, false)));
  const seen = new Set((await db.select({ q: schema.questionAttempts.questionId }).from(schema.questionAttempts).where(eq(schema.questionAttempts.userId, userId))).map((r) => r.q));
  return rows.map((r) => ({ ...r, difficulty: r.difficulty as Difficulty, seen: seen.has(r.id) }));
}

/** simulado personalizado: questões oficiais de diferentes edições, distribuição representativa */
export async function createPersonalizedExam(userId: string, p: { format: "dia1" | "dia2" | "area"; area?: string; perArea?: number; timed: boolean }) {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, userId));
  if (p.format === "dia1" && !profile.foreignLanguage) throw new AppError("idioma", "Escolha sua língua estrangeira em Configurações para fazer o simulado do 1º dia.");
  const areas = p.format === "dia1" ? [...ENEM_FORMAT.day1.areas] : p.format === "dia2" ? [...ENEM_FORMAT.day2.areas] : [p.area ?? "MT"];
  const perArea = p.format === "area" ? Math.min(45, Math.max(5, p.perArea ?? 15)) : ENEM_FORMAT.perArea;
  const { ids, shortfall } = composeExam(await candidates(userId), { areas, perArea, language: profile.foreignLanguage });
  if (!ids.length) throw new AppError("acervo", "Ainda não há questões oficiais suficientes para montar este simulado.");
  const minutes = !p.timed ? null : p.format === "dia1" ? ENEM_FORMAT.day1.minutes : p.format === "dia2" ? ENEM_FORMAT.day2.minutes : Math.round(ids.length * 3);
  const title = p.format === "dia1" ? "Simulado personalizado — 1º dia" : p.format === "dia2" ? "Simulado personalizado — 2º dia" : `Simulado por área — ${areas[0]}`;
  const [exam] = await db.insert(schema.exams).values({ kind: "personalizado", title, day: p.format === "dia1" ? 1 : p.format === "dia2" ? 2 : null, durationMinutes: minutes, includesEssay: p.format === "dia1", config: { areas, perArea, shortfall, composedFor: userId }, createdBy: userId }).returning();
  const qs = await db.select({ id: schema.questions.id, areaCode: schema.questions.areaCode }).from(schema.questions).where(inArray(schema.questions.id, ids));
  const area = new Map(qs.map((q) => [q.id, q.areaCode]));
  await db.insert(schema.examItems).values(ids.map((id, i) => ({ examId: exam.id, position: i + 1, questionId: id, areaCode: area.get(id)! })));
  return startExam(userId, exam.id);
}

/** diagnóstico completo opcional: 180 questões, pausa/retomada, sem cronômetro, sem franquia de simulado */
export async function createDiagnostic(userId: string) {
  const db = await getDb();
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.id, userId));
  const { ids, shortfall } = composeExam(await candidates(userId), { areas: ["LC", "CH", "CN", "MT"], perArea: ENEM_FORMAT.perArea, language: profile.foreignLanguage });
  if (!ids.length) throw new AppError("acervo", "Ainda não há questões oficiais suficientes para o diagnóstico.");
  const [exam] = await db.insert(schema.exams).values({ kind: "diagnostico", title: "Diagnóstico completo (opcional)", durationMinutes: null, includesEssay: false, config: { shortfall, composedFor: userId, confidence: true } }).returning();
  const qs = await db.select({ id: schema.questions.id, areaCode: schema.questions.areaCode }).from(schema.questions).where(inArray(schema.questions.id, ids));
  const area = new Map(qs.map((q) => [q.id, q.areaCode]));
  await db.insert(schema.examItems).values(ids.map((id, i) => ({ examId: exam.id, position: i + 1, questionId: id, areaCode: area.get(id)! })));
  const [attempt] = await db.insert(schema.examAttempts).values({ userId, examId: exam.id, status: "em_andamento", startedAt: new Date(), lastResumedAt: new Date() }).returning();
  return attempt;
}

export async function startExam(userId: string, examId: string) {
  const db = await getDb();
  const [exam] = await db.select().from(schema.exams).where(eq(schema.exams.id, examId));
  if (!exam) throw notFound("Simulado");
  const [open] = await db.select().from(schema.examAttempts).where(and(eq(schema.examAttempts.userId, userId), eq(schema.examAttempts.examId, examId), inArray(schema.examAttempts.status, ["em_andamento", "pausado"])));
  if (open) return open;
  await consume(userId, "simulados", `exam:${examId}:${userId}`);
  const [attempt] = await db.insert(schema.examAttempts).values({ userId, examId, status: "em_andamento", startedAt: new Date(), lastResumedAt: new Date() }).returning();
  return attempt;
}

export async function getAttempt(userId: string, attemptId: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.examAttempts).where(and(eq(schema.examAttempts.id, attemptId), eq(schema.examAttempts.userId, userId)));
  if (!a) throw notFound("Tentativa");
  const [exam] = await db.select().from(schema.exams).where(eq(schema.exams.id, a.examId));
  const items = await db.select().from(schema.examItems).where(eq(schema.examItems.examId, a.examId)).orderBy(asc(schema.examItems.position));
  return { attempt: a, exam, items };
}

/** caderno da prova SEM gabarito (5.9) */
export async function examQuestions(userId: string, attemptId: string) {
  const { items } = await getAttempt(userId, attemptId);
  // itens retirados para curadoria ou anulados depois da montagem ficam fora do caderno (vínculo preservado)
  const db = await getDb();
  const live = new Set((await db.select({ id: schema.questions.id }).from(schema.questions).where(and(inArray(schema.questions.id, items.map((i) => i.questionId)), eq(schema.questions.status, "publicado")))).map((q) => q.id));
  return Promise.all(items.filter((it) => live.has(it.questionId)).map((it) => getPublicQuestion(it.questionId)));
}

export async function saveExamAnswer(userId: string, attemptId: string, p: { questionId: string; selected?: string | null; marked?: boolean; eliminated?: string[]; confidence?: number | null }) {
  const { attempt, items } = await getAttempt(userId, attemptId);
  if (attempt.status === "finalizado") throw new AppError("finalizado", "Simulado já finalizado.");
  if (!items.some((i) => i.questionId === p.questionId)) throw notFound("Questão do simulado");
  const db = await getDb();
  const answers = attempt.answers as Record<string, Record<string, unknown>>;
  answers[p.questionId] = { ...(answers[p.questionId] ?? {}), ...Object.fromEntries(Object.entries(p).filter(([k, v]) => k !== "questionId" && v !== undefined)) };
  await db.update(schema.examAttempts).set({ answers }).where(eq(schema.examAttempts.id, attemptId));
}

/** pausa conforme modalidade: diagnóstico e personalizado sem cronômetro pausam; cronometrado acumula tempo */
export async function pauseExam(userId: string, attemptId: string, pause: boolean) {
  const { attempt, exam } = await getAttempt(userId, attemptId);
  if (attempt.status === "finalizado") return attempt;
  if (pause && exam.durationMinutes && exam.kind === "oficial") throw new AppError("pausa", "Provas oficiais cronometradas não podem ser pausadas; navegue livremente até finalizar.");
  const db = await getDb();
  const now = new Date();
  const elapsed = attempt.elapsedMs + (attempt.status === "em_andamento" && attempt.lastResumedAt ? now.getTime() - attempt.lastResumedAt.getTime() : 0);
  const [a] = await db.update(schema.examAttempts).set(pause ? { status: "pausado", elapsedMs: elapsed, lastResumedAt: null } : { status: "em_andamento", lastResumedAt: now }).where(eq(schema.examAttempts.id, attemptId)).returning();
  return a;
}

export async function finishExam(userId: string, attemptId: string) {
  const { attempt, exam, items } = await getAttempt(userId, attemptId);
  if (attempt.status === "finalizado") return attempt;
  const db = await getDb();
  const answers = attempt.answers as Record<string, { selected?: string | null; eliminated?: string[]; confidence?: number | null }>;
  const context = exam.kind === "diagnostico" ? "diagnostico" : "simulado";
  await recordAttempts(userId, items.map((it) => ({ questionId: it.questionId, selected: answers[it.questionId]?.selected ?? null, eliminated: answers[it.questionId]?.eliminated, confidence: answers[it.questionId]?.confidence ?? null })), context, attempt.id);
  const qs = await db.select({ id: schema.questions.id, answerKey: schema.questions.answerKey, annulled: schema.questions.annulled, status: schema.questions.status }).from(schema.questions).where(inArray(schema.questions.id, items.map((i) => i.questionId)));
  const qBy = new Map(qs.map((q) => [q.id, q]));
  // anulado ou retirado (não publicado) não entra na correção
  const result = examResult(items.map((it) => ({ questionId: it.questionId, areaCode: it.areaCode, answerKey: qBy.get(it.questionId)!.answerKey, annulled: qBy.get(it.questionId)!.annulled || qBy.get(it.questionId)!.status !== "publicado" })), answers);
  const now = new Date();
  const elapsed = attempt.elapsedMs + (attempt.status === "em_andamento" && attempt.lastResumedAt ? now.getTime() - attempt.lastResumedAt.getTime() : 0);
  const [a] = await db.update(schema.examAttempts).set({ status: "finalizado", finishedAt: now, elapsedMs: elapsed, result }).where(eq(schema.examAttempts.id, attemptId)).returning();
  await refreshRecommendations(userId);
  return a;
}

export async function examReview(userId: string, attemptId: string) {
  const { attempt, exam, items } = await getAttempt(userId, attemptId);
  if (attempt.status !== "finalizado") throw new AppError("em_andamento", "Resultados liberados após o encerramento.");
  const db = await getDb();
  const qs = await db.select().from(schema.questions).where(inArray(schema.questions.id, items.map((i) => i.questionId)));
  const qBy = new Map(qs.map((q) => [q.id, q]));
  const answers = attempt.answers as Record<string, { selected?: string | null }>;
  return {
    attempt, exam,
    items: items.map((it) => {
      const q = qBy.get(it.questionId)!;
      return { position: it.position, questionId: q.id, areaCode: it.areaCode, year: q.year, stem: q.stem, alternatives: q.alternatives, answerKey: q.answerKey, solution: q.solution, selected: answers[q.id]?.selected ?? null, annulled: q.annulled || q.status !== "publicado" };
    }),
  };
}

export async function examHistory(userId: string) {
  const db = await getDb();
  const rows = await db.select({ attempt: schema.examAttempts, exam: schema.exams }).from(schema.examAttempts).innerJoin(schema.exams, eq(schema.exams.id, schema.examAttempts.examId)).where(eq(schema.examAttempts.userId, userId)).orderBy(desc(schema.examAttempts.startedAt));
  return rows;
}
