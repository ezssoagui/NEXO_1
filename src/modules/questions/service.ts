import "server-only";
/**
 * Banco de questões oficiais, listas e caderno de erros (2.4, 2.6, 2.7, 5.2, 5.3, 5.7).
 * Gabarito e resolução nunca saem do servidor antes da correção prevista pela modalidade.
 */
import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError, notFound } from "@/lib/errors";
import { dayKey } from "@/lib/time";
import { deriveFromAttempt, deriveFromCpe, type AttemptEvent, type PriorSkillHistory } from "@/modules/mastery/evidence";
import { recordEvidence } from "@/modules/mastery/service";
import { awardXp } from "@/modules/gamification/service";
import { consume } from "@/modules/quotas/service";
import { getCurriculum } from "@/modules/curriculum/service";
import { cpeApplies, errorClassificationApplies, CPE_STEPS, type Alternative } from "./rules";
import { buildProfiles } from "@/modules/adaptive-engine/service";
import { individualDifficulty, questionsForSession } from "@/modules/adaptive-engine/engine";
import type { Difficulty, ErrorType } from "@/config/pedagogy";
import { assetUrl } from "@/integrations/r2/storage";

export type QuestionFilters = {
  area?: string; discipline?: string; topic?: string; subtopics?: string[];
  yearFrom?: number; yearTo?: number; edition?: string; difficulty?: Difficulty;
  myStatus?: "nao_respondidas" | "erradas" | "acertadas"; q?: string;
};

export type PublicQuestion = {
  id: string; year: number; editionType: string; areaCode: string; difficulty: string; difficultySource: string;
  stem: string; supportText: string | null; supportSource: string | null; command: string | null; alternatives: Alternative[];
  images: Array<{ url: string; alt: string }>; isSyntheticSample: boolean; coPosicao: number | null; language: string | null; provisional: boolean;
  classification: Array<{ subtopic: string; topic: string; discipline: string; role: string; officialSkill: string | null }>;
};

function publicView(q: typeof schema.questions.$inferSelect, cls: PublicQuestion["classification"]): PublicQuestion {
  const imgs = ((q.images as Array<{ key: string; alt: string }> | null) ?? []).map((i) => ({ url: assetUrl(i.key) ?? "", alt: i.alt }));
  return {
    id: q.id, year: q.year, editionType: q.editionType, areaCode: q.areaCode, difficulty: q.difficulty, difficultySource: q.difficultySource,
    stem: q.stem, supportText: q.supportText, supportSource: q.supportSource, command: q.command,
    alternatives: (q.alternatives as Alternative[]).map((a) => ({ ...a, imageUrl: assetUrl(a.imageUrl ?? null) })),
    images: imgs, isSyntheticSample: q.isSyntheticSample, coPosicao: q.coPosicao, language: q.language, provisional: q.curationLevel === "provisoria", classification: cls,
  };
}

async function classificationsFor(ids: string[]) {
  if (!ids.length) return new Map<string, PublicQuestion["classification"]>();
  const db = await getDb();
  const tree = await getCurriculum();
  const rows = await db.select().from(schema.questionClassifications).where(inArray(schema.questionClassifications.questionId, ids));
  const map = new Map<string, PublicQuestion["classification"]>();
  for (const r of rows) {
    const n = tree.bySkill.get(r.skillId);
    if (!n) continue;
    map.set(r.questionId, [...(map.get(r.questionId) ?? []), { subtopic: n.name, topic: n.topicName, discipline: n.disciplineName, role: r.role, officialSkill: r.officialSkillCode }]);
  }
  return map;
}

export async function searchQuestions(userId: string, f: QuestionFilters, page = 1, pageSize = 10) {
  const db = await getDb();
  const tree = await getCurriculum();
  const conds: SQL[] = [eq(schema.questions.status, "publicado")];
  if (f.area) conds.push(eq(schema.questions.areaCode, f.area));
  if (f.yearFrom) conds.push(gte(schema.questions.year, f.yearFrom));
  if (f.yearTo) conds.push(lte(schema.questions.year, f.yearTo));
  if (f.edition) conds.push(eq(schema.questions.editionType, f.edition));
  if (f.difficulty) conds.push(eq(schema.questions.difficulty, f.difficulty));
  if (f.q) conds.push(or(ilike(schema.questions.stem, `%${f.q}%`), ilike(schema.questions.supportText, `%${f.q}%`), sql`${schema.questions.year}::text = ${f.q}`)!);
  let skillIds: string[] | null = null;
  if (f.subtopics?.length) skillIds = f.subtopics.map((s) => tree.bySubtopicSlug.get(s)?.skillId).filter(Boolean) as string[];
  else if (f.topic) skillIds = [...tree.bySkill.values()].filter((n) => n.topicSlug === f.topic).map((n) => n.skillId);
  else if (f.discipline) skillIds = [...tree.bySkill.values()].filter((n) => n.disciplineSlug === f.discipline).map((n) => n.skillId);
  if (skillIds) {
    if (!skillIds.length) return { items: [], total: 0, page, pageSize };
    conds.push(inArray(schema.questions.id, db.select({ id: schema.questionClassifications.questionId }).from(schema.questionClassifications).where(inArray(schema.questionClassifications.skillId, skillIds))));
  }
  if (f.myStatus) {
    const answered = db.select({ id: schema.questionAttempts.questionId }).from(schema.questionAttempts).where(and(eq(schema.questionAttempts.userId, userId), isNotNull(schema.questionAttempts.questionId)));
    if (f.myStatus === "nao_respondidas") conds.push(sql`${schema.questions.id} NOT IN (${answered})`);
    else conds.push(inArray(schema.questions.id, db.select({ id: schema.questionAttempts.questionId }).from(schema.questionAttempts).where(and(eq(schema.questionAttempts.userId, userId), eq(schema.questionAttempts.isCorrect, f.myStatus === "acertadas")))));
  }
  const where = and(...conds);
  const [{ n }] = await db.select({ n: count() }).from(schema.questions).where(where);
  const rows = await db.select().from(schema.questions).where(where).orderBy(desc(schema.questions.year), asc(schema.questions.coPosicao), asc(schema.questions.id)).limit(pageSize).offset((page - 1) * pageSize);
  const cls = await classificationsFor(rows.map((r) => r.id));
  const attempts = rows.length ? await db.select({ q: schema.questionAttempts.questionId, ok: schema.questionAttempts.isCorrect }).from(schema.questionAttempts).where(and(eq(schema.questionAttempts.userId, userId), inArray(schema.questionAttempts.questionId, rows.map((r) => r.id)))) : [];
  const status = new Map<string, "acertou" | "errou">();
  for (const a of attempts) if (a.q) status.set(a.q, a.ok ? "acertou" : status.get(a.q) === "acertou" ? "acertou" : "errou");
  return { items: rows.map((r) => ({ ...publicView(r, cls.get(r.id) ?? []), myStatus: status.get(r.id) ?? null })), total: Number(n), page, pageSize };
}

export async function getPublicQuestion(id: string) {
  const db = await getDb();
  const [q] = await db.select().from(schema.questions).where(and(eq(schema.questions.id, id), eq(schema.questions.status, "publicado")));
  if (!q) throw notFound("Questão");
  return publicView(q, (await classificationsFor([id])).get(id) ?? []);
}

export async function questionCount() {
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(schema.questions).where(eq(schema.questions.status, "publicado"));
  return Number(n);
}

type AttemptInput = { questionId?: string; twinId?: string; selected: string | null; eliminated?: string[]; timeMs?: number; confidence?: number | null };

/** registro comum de tentativas: mesma evidência em qualquer contexto (A.3 regra 1) */
export async function recordAttempts(userId: string, items: AttemptInput[], context: AttemptEvent["context"], contextId: string | null, now = new Date()) {
  const db = await getDb();
  const out: Array<{ attemptId: string; questionId?: string; twinId?: string; isCorrect: boolean; answerKey: string; areaCode: string; difficulty: Difficulty }> = [];
  for (const it of items) {
    if (!it.selected) continue; // em branco não gera evidência
    let answerKey: string, difficulty: Difficulty, areaCode: string, skills: AttemptEvent["skills"];
    if (it.questionId) {
      const [q] = await db.select().from(schema.questions).where(eq(schema.questions.id, it.questionId));
      if (!q) throw notFound("Questão");
      // item retirado para curadoria/anulado depois de entrar num simulado: fora da correção e sem evidência
      if (q.status !== "publicado") {
        if (context === "avulsa") throw notFound("Questão");
        continue;
      }
      if (q.annulled) continue;
      answerKey = q.answerKey; difficulty = q.difficulty as Difficulty; areaCode = q.areaCode;
      const cls = await db.select().from(schema.questionClassifications).where(eq(schema.questionClassifications.questionId, q.id));
      skills = cls.map((c) => ({ skillId: c.skillId, role: c.role as "principal" }));
    } else if (it.twinId) {
      const [t] = await db.select().from(schema.twinQuestions).where(and(eq(schema.twinQuestions.id, it.twinId), eq(schema.twinQuestions.status, "aprovada")));
      if (!t) throw notFound("Questão");
      answerKey = t.answerKey; difficulty = t.difficulty as Difficulty;
      const tree = await getCurriculum();
      areaCode = tree.bySkill.get(t.skillId)?.areaCode ?? "MT";
      skills = [{ skillId: t.skillId, role: "principal" }];
    } else continue;
    const itemCond = it.questionId ? eq(schema.questionAttempts.questionId, it.questionId) : eq(schema.questionAttempts.twinId, it.twinId!);
    const [{ prev }] = await db.select({ prev: count() }).from(schema.questionAttempts).where(and(eq(schema.questionAttempts.userId, userId), itemCond));
    const isCorrect = it.selected === answerKey;
    const idem = `${context}:${contextId ?? "-"}:${it.questionId ?? it.twinId}`;
    const [attempt] = await db
      .insert(schema.questionAttempts)
      .values({ userId, questionId: it.questionId ?? null, twinId: it.twinId ?? null, context, contextId, selected: it.selected, eliminated: it.eliminated ?? [], isCorrect, confidence: it.confidence ?? null, timeMs: it.timeMs ?? null, attemptNumber: Number(prev) + 1, idempotencyKey: context === "avulsa" ? `${idem}:${Number(prev) + 1}` : idem, createdAt: now })
      .onConflictDoNothing()
      .returning();
    if (!attempt) continue; // reenvio idempotente
    const history: Record<string, PriorSkillHistory> = {};
    for (const s of skills) {
      const prior = await db
        .select({ n: count(), last: sql<Date | null>`max(${schema.learningEvidence.occurredAt})` })
        .from(schema.learningEvidence)
        .where(and(eq(schema.learningEvidence.userId, userId), eq(schema.learningEvidence.skillId, s.skillId), eq(schema.learningEvidence.dimension, "R"), eq(schema.learningEvidence.independent, true)));
      const [last] = await db.select({ last: sql<string | null>`max(${schema.learningEvidence.occurredAt})` }).from(schema.learningEvidence).where(and(eq(schema.learningEvidence.userId, userId), eq(schema.learningEvidence.skillId, s.skillId)));
      history[s.skillId] = { priorOtherItemR: Number(prior[0].n), lastEvidenceAt: last?.last ? new Date(last.last) : null };
    }
    const evidence = deriveFromAttempt({ attemptId: attempt.id, itemId: (it.questionId ?? it.twinId)!, isCorrect, difficulty, previousAttemptsOnItem: Number(prev), context, occurredAt: now, skills, history });
    await recordEvidence(userId, evidence);
    if (!isCorrect) {
      const principal = skills.find((s) => s.role === "principal")?.skillId ?? null;
      const [existing] = await db.select().from(schema.errorNotebook).where(and(eq(schema.errorNotebook.userId, userId), it.questionId ? eq(schema.errorNotebook.questionId, it.questionId) : eq(schema.errorNotebook.twinId, it.twinId!)));
      if (existing) await db.update(schema.errorNotebook).set({ lastAttemptId: attempt.id, attempts: existing.attempts + 1, selectedAnswer: it.selected, status: "aberto", updatedAt: now }).where(eq(schema.errorNotebook.id, existing.id));
      else await db.insert(schema.errorNotebook).values({ userId, questionId: it.questionId ?? null, twinId: it.twinId ?? null, skillId: principal, firstAttemptId: attempt.id, lastAttemptId: attempt.id, selectedAnswer: it.selected });
    }
    // XP por atividade concluída, sem bônus por acerto; repetição do mesmo item no mesmo dia não gera XP (9.2, 9.7)
    await awardXp(userId, "questao", `${it.questionId ?? it.twinId}:${dayKey(now, env.NEXO_TIMEZONE)}`, now);
    out.push({ attemptId: attempt.id, questionId: it.questionId, twinId: it.twinId, isCorrect, answerKey, areaCode, difficulty });
  }
  return out;
}

async function correctionPayload(attemptId: string, questionId: string) {
  const db = await getDb();
  const [q] = await db.select().from(schema.questions).where(eq(schema.questions.id, questionId));
  const [a] = await db.select().from(schema.questionAttempts).where(eq(schema.questionAttempts.id, attemptId));
  return {
    attemptId, questionId, selected: a.selected, isCorrect: a.isCorrect, answerKey: q.answerKey, solution: q.solution,
    cpe: cpeApplies({ areaCode: q.areaCode, difficulty: q.difficulty as Difficulty, isCorrect: a.isCorrect, cpeEnabled: Boolean(q.cpeKey) }) ? { steps: CPE_STEPS, alternatives: (q.alternatives as Alternative[]).map((x) => x.letter) } : null,
    errorClassification: errorClassificationApplies({ areaCode: q.areaCode, isCorrect: a.isCorrect }),
    errorType: a.errorType,
  };
}

/** Questão avulsa: correção após confirmação (2.4) */
export async function answerSingle(userId: string, p: { questionId: string; selected: string; eliminated?: string[]; timeMs?: number; confidence?: number | null }) {
  await consume(userId, "questoes_oficiais", `q:${p.questionId}:${dayKey(new Date(), env.NEXO_TIMEZONE)}`);
  const [r] = await recordAttempts(userId, [p], "avulsa", null);
  if (!r) throw new AppError("tentativa", "Não foi possível registrar a resposta.");
  return correctionPayload(r.attemptId, p.questionId);
}

export async function attemptCorrection(userId: string, attemptId: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.questionAttempts).where(and(eq(schema.questionAttempts.id, attemptId), eq(schema.questionAttempts.userId, userId)));
  if (!a?.questionId) throw notFound("Tentativa");
  return correctionPayload(a.id, a.questionId);
}

/** 2.7 — classificação opcional; "não sei" é aceito; um erro isolado não prova causa */
export async function classifyError(userId: string, attemptId: string, errorType: ErrorType) {
  const db = await getDb();
  const [a] = await db.select().from(schema.questionAttempts).where(and(eq(schema.questionAttempts.id, attemptId), eq(schema.questionAttempts.userId, userId)));
  if (!a || a.isCorrect) throw notFound("Tentativa com erro");
  await db.update(schema.questionAttempts).set({ errorType }).where(eq(schema.questionAttempts.id, attemptId));
  if (a.questionId) await db.update(schema.errorNotebook).set({ errorType, updatedAt: new Date() }).where(and(eq(schema.errorNotebook.userId, userId), eq(schema.errorNotebook.questionId, a.questionId)));
}

/**
 * 2.6 — CPE: Comando, Prova e Eliminação, validado deterministicamente contra a chave do item.
 * Etapas podem ser dispensadas; o erro permanece registrado; produz evidência adicional de compreensão.
 */
export async function submitCpe(userId: string, attemptId: string, steps: { comando?: string; prova?: string; eliminacao?: string }) {
  const db = await getDb();
  const [a] = await db.select().from(schema.questionAttempts).where(and(eq(schema.questionAttempts.id, attemptId), eq(schema.questionAttempts.userId, userId)));
  if (!a?.questionId || a.isCorrect) throw notFound("Tentativa com erro");
  const [q] = await db.select().from(schema.questions).where(eq(schema.questions.id, a.questionId));
  const key = q.cpeKey as { command: string; commandOptions: string[]; evidence: string; evidenceOptions: string[]; distractors: Record<string, string> } | null;
  if (!key || !cpeApplies({ areaCode: q.areaCode, difficulty: q.difficulty as Difficulty, isCorrect: false })) throw new AppError("cpe", "CPE não se aplica a esta questão.");
  const checks: Record<string, boolean | null> = {
    comando: steps.comando ? steps.comando === key.command : null,
    prova: steps.prova ? steps.prova === key.evidence : null,
    eliminacao: steps.eliminacao && a.selected ? steps.eliminacao === key.distractors[a.selected] : null,
  };
  const answered = Object.values(checks).filter((v) => v !== null) as boolean[];
  await db.update(schema.questionAttempts).set({ cpe: { steps, checks } }).where(eq(schema.questionAttempts.id, attemptId));
  await db.update(schema.errorNotebook).set({ cpe: { steps, checks }, updatedAt: new Date() }).where(and(eq(schema.errorNotebook.userId, userId), eq(schema.errorNotebook.questionId, a.questionId)));
  const [cls] = await db.select().from(schema.questionClassifications).where(and(eq(schema.questionClassifications.questionId, q.id), eq(schema.questionClassifications.role, "principal")));
  if (cls && answered.length) {
    const ev = deriveFromCpe({ attemptId, skillId: cls.skillId, stepsCorrect: answered.filter(Boolean).length, stepsTotal: answered.length, occurredAt: new Date() });
    if (ev) await recordEvidence(userId, [ev]);
  }
  return { checks, expected: { comando: key.command, prova: key.evidence, eliminacao: a.selected ? key.distractors[a.selected] : null } };
}

export async function cpeOptions(attemptId: string, userId: string) {
  const db = await getDb();
  const [a] = await db.select().from(schema.questionAttempts).where(and(eq(schema.questionAttempts.id, attemptId), eq(schema.questionAttempts.userId, userId)));
  if (!a?.questionId) throw notFound("Tentativa");
  const [q] = await db.select().from(schema.questions).where(eq(schema.questions.id, a.questionId));
  const key = q.cpeKey as { commandOptions: string[]; evidenceOptions: string[]; distractorOptions?: string[] } | null;
  if (!key) return null;
  const reasons = key.distractorOptions ?? ["Contradiz o texto", "Extrapola o que o texto afirma", "Reduz ou generaliza indevidamente", "Não responde ao comando", "Confunde causa e consequência"];
  return { commandOptions: key.commandOptions, evidenceOptions: key.evidenceOptions, reasonOptions: reasons };
}

/* ------------------------------ Listas (5.3) ------------------------------ */
export async function createManualList(userId: string, filters: QuestionFilters, size: number) {
  const { items } = await searchQuestions(userId, filters, 1, Math.min(Math.max(size, 1), 45));
  if (!items.length) throw new AppError("lista_vazia", "Nenhuma questão encontrada com esses filtros.");
  return persistList(userId, "manual", filters as Record<string, unknown>, items.map((i) => i.id));
}

/** prática adaptativa automática: motor escolhe conteúdos, quantidade mínima e dificuldade */
export async function createAdaptiveList(userId: string, opts: { skillIds?: string[] }) {
  const db = await getDb();
  const profiles = await buildProfiles(userId);
  const chosen = (opts.skillIds?.length ? profiles.filter((p) => opts.skillIds!.includes(p.skillId)) : profiles.filter((p) => p.state !== "consolidado").sort((a, b) => (a.d ?? 50) - (b.d ?? 50) || (b.relevance === "alta" ? 1 : 0) - (a.relevance === "alta" ? 1 : 0)).slice(0, 3));
  const seen = new Set((await db.select({ q: schema.questionAttempts.questionId }).from(schema.questionAttempts).where(eq(schema.questionAttempts.userId, userId))).map((r) => r.q));
  const ids: string[] = [];
  for (const p of chosen) {
    const n = questionsForSession(p).thisSession;
    const want: Difficulty[] = individualDifficulty(p) === "muito_alta" || individualDifficulty(p) === "alta" ? ["facil", "media"] : ["media", "dificil", "facil"];
    const pool = await db
      .select({ id: schema.questions.id, difficulty: schema.questions.difficulty })
      .from(schema.questions)
      .innerJoin(schema.questionClassifications, and(eq(schema.questionClassifications.questionId, schema.questions.id), eq(schema.questionClassifications.skillId, p.skillId), eq(schema.questionClassifications.role, "principal")))
      .where(and(eq(schema.questions.status, "publicado"), eq(schema.questions.annulled, false)));
    pool.sort((a, b) => Number(seen.has(a.id)) - Number(seen.has(b.id)) || want.indexOf(a.difficulty as Difficulty) - want.indexOf(b.difficulty as Difficulty));
    ids.push(...pool.filter((q) => !ids.includes(q.id)).slice(0, n).map((q) => q.id));
  }
  if (!ids.length) throw new AppError("lista_vazia", "Ainda não há questões classificadas suficientes para a prática adaptativa.");
  return persistList(userId, "adaptativa", { skillIds: chosen.map((c) => c.skillId) }, ids.slice(0, 30));
}

async function persistList(userId: string, mode: "manual" | "adaptativa", filters: Record<string, unknown>, ids: string[]) {
  const day = dayKey(new Date(), env.NEXO_TIMEZONE);
  for (const id of ids) await consume(userId, "questoes_oficiais", `q:${id}:${day}`);
  const db = await getDb();
  const [row] = await db.insert(schema.questionLists).values({ userId, mode, filters, questionIds: ids, status: "em_andamento" }).returning();
  return row;
}

export async function getList(userId: string, id: string) {
  const db = await getDb();
  const [l] = await db.select().from(schema.questionLists).where(and(eq(schema.questionLists.id, id), eq(schema.questionLists.userId, userId)));
  if (!l) throw notFound("Lista");
  return l;
}

export async function saveListAnswer(userId: string, id: string, questionId: string, answer: { selected: string | null; eliminated?: string[]; timeMs?: number }) {
  const l = await getList(userId, id);
  if (l.status !== "em_andamento") throw new AppError("lista_finalizada", "Lista já finalizada.");
  if (!(l.questionIds as string[]).includes(questionId)) throw notFound("Questão da lista");
  const db = await getDb();
  await db.update(schema.questionLists).set({ answers: { ...(l.answers as object), [questionId]: answer } }).where(eq(schema.questionLists.id, id));
}

/** Lista/bateria: correção ao final (2.4) */
export async function finishList(userId: string, id: string) {
  const l = await getList(userId, id);
  const db = await getDb();
  if (l.status === "em_andamento") {
    const answers = l.answers as Record<string, { selected: string | null; eliminated?: string[]; timeMs?: number }>;
    await recordAttempts(userId, (l.questionIds as string[]).map((qid) => ({ questionId: qid, ...(answers[qid] ?? { selected: null }) })), "lista", l.id);
    await db.update(schema.questionLists).set({ status: "finalizada", finishedAt: new Date() }).where(eq(schema.questionLists.id, id));
  }
  return listResult(userId, id);
}

export async function listResult(userId: string, id: string) {
  const db = await getDb();
  const l = await getList(userId, id);
  if (l.status !== "finalizada") throw new AppError("lista_em_andamento", "A correção é liberada ao finalizar a lista.");
  const attempts = await db.select().from(schema.questionAttempts).where(and(eq(schema.questionAttempts.userId, userId), eq(schema.questionAttempts.contextId, id)));
  const corrections = await Promise.all(attempts.map((a) => correctionPayload(a.id, a.questionId!)));
  const total = (l.questionIds as string[]).length;
  return { list: l, corrections, correct: corrections.filter((c) => c.isCorrect).length, answered: corrections.length, total };
}

/* --------------------------- Caderno de erros (5.7) --------------------------- */
export async function errorNotebook(userId: string, f: { status?: string; discipline?: string } = {}) {
  const db = await getDb();
  const tree = await getCurriculum();
  const conds = [eq(schema.errorNotebook.userId, userId)];
  if (f.status) conds.push(eq(schema.errorNotebook.status, f.status));
  const rows = await db.select().from(schema.errorNotebook).where(and(...conds)).orderBy(desc(schema.errorNotebook.updatedAt));
  const qids = rows.map((r) => r.questionId).filter(Boolean) as string[];
  const qs = qids.length ? await db.select().from(schema.questions).where(inArray(schema.questions.id, qids)) : [];
  const byQ = new Map(qs.map((q) => [q.id, q]));
  return rows
    .map((r) => {
      const q = r.questionId ? byQ.get(r.questionId) : undefined;
      const node = r.skillId ? tree.bySkill.get(r.skillId) : undefined;
      return { ...r, question: q ? { id: q.id, year: q.year, editionType: q.editionType, stem: q.stem, answerKey: q.answerKey, difficulty: q.difficulty, areaCode: q.areaCode, alternatives: q.alternatives as Alternative[], solution: q.solution } : null, node };
    })
    .filter((r) => !f.discipline || r.node?.disciplineSlug === f.discipline);
}

export async function userAnsweredStats(userId: string, since?: Date) {
  const db = await getDb();
  const conds = [eq(schema.questionAttempts.userId, userId), ne(schema.questionAttempts.context, "aula")];
  if (since) conds.push(gte(schema.questionAttempts.createdAt, since));
  const [r] = await db.select({ total: count(), correct: sql<number>`sum(case when ${schema.questionAttempts.isCorrect} then 1 else 0 end)::int` }).from(schema.questionAttempts).where(and(...conds));
  return { total: Number(r.total), correct: Number(r.correct ?? 0) };
}
