import "server-only";
/**
 * Redação (etapa 6, 7.5, 15.8). Envio exclusivamente digital, sem IA durante a escrita.
 * Uma chamada de correção completa com modelo superior + RAG (cartilha e exemplos autorizados).
 * Nota estimada independente das anteriores; histórico só orienta recomendações posteriores.
 */
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { countWords } from "@/lib/utils";
import { callStructured, embed } from "@/integrations/openai/client";
import { activePrompt } from "@/integrations/openai/prompts";
import { redactPII } from "@/integrations/openai/privacy";
import { COMPETENCIES, RUBRIC_SOURCE, ZERO_REASONS } from "./rubric";
import { checkEvaluation, essayEvaluationSchema, estimateLines, exerciseFeedbackSchema, partialEvaluationSchema, precheck, quotesInText, type EssayEvaluation, type ExerciseFeedback, type PartialEvaluation } from "./validation";
import { reserve, confirm, release } from "@/modules/quotas/service";
import { awardXp } from "@/modules/gamification/service";
import { logAiUsage } from "@/modules/admin/ai";
import { userPlan } from "@/modules/subscriptions/service";

/* ------------------------------ Temas e repertórios ------------------------------ */
export async function listThemes(kind?: "oficial" | "inedito") {
  const db = await getDb();
  const conds = [eq(schema.essayThemes.status, "publicado")];
  if (kind) conds.push(eq(schema.essayThemes.kind, kind));
  return db.select().from(schema.essayThemes).where(and(...conds)).orderBy(desc(schema.essayThemes.year), asc(schema.essayThemes.title));
}

export async function getTheme(id: string) {
  const db = await getDb();
  const [t] = await db.select().from(schema.essayThemes).where(eq(schema.essayThemes.id, id));
  if (!t) throw notFound("Tema");
  return t;
}

export async function listRepertoires(userId: string) {
  const db = await getDb();
  const reps = await db.select().from(schema.repertoires).where(eq(schema.repertoires.status, "publicado")).orderBy(asc(schema.repertoires.title));
  const mine = new Set((await db.select({ id: schema.userRepertoires.repertoireId }).from(schema.userRepertoires).where(eq(schema.userRepertoires.userId, userId))).map((r) => r.id));
  return reps.map((r) => ({ ...r, selected: mine.has(r.id) }));
}

/** seleção pedagógica dos repertórios principais, sem mínimo obrigatório (6.7) */
export async function toggleRepertoire(userId: string, repertoireId: string, selected: boolean) {
  const db = await getDb();
  if (selected) await db.insert(schema.userRepertoires).values({ userId, repertoireId }).onConflictDoNothing();
  else await db.delete(schema.userRepertoires).where(and(eq(schema.userRepertoires.userId, userId), eq(schema.userRepertoires.repertoireId, repertoireId)));
}

/* ------------------------------ Rascunhos ------------------------------ */
export async function createDraft(userId: string, themeId: string, opts: { parentEssayId?: string; kind?: "completa" | "diagnostica"; examAttemptId?: string } = {}) {
  const db = await getDb();
  await getTheme(themeId);
  let text = "";
  let versionNumber = 1;
  if (opts.parentEssayId) {
    const parent = await getEssay(userId, opts.parentEssayId);
    text = parent.text;
    versionNumber = parent.versionNumber + 1;
  }
  const [e] = await db.insert(schema.essays).values({ userId, themeId, kind: opts.kind ?? "completa", parentEssayId: opts.parentEssayId ?? null, versionNumber, text, status: "rascunho", wordCount: countWords(text), lineEstimate: estimateLines(text), examAttemptId: opts.examAttemptId ?? null }).returning();
  return e;
}

export async function getEssay(userId: string, id: string) {
  const db = await getDb();
  const [e] = await db.select().from(schema.essays).where(and(eq(schema.essays.id, id), eq(schema.essays.userId, userId)));
  if (!e) throw notFound("Redação");
  return e;
}

/** salvamento automático do rascunho (6.8, 13.5) */
export async function saveDraft(userId: string, id: string, text: string) {
  const e = await getEssay(userId, id);
  if (e.status !== "rascunho") throw new AppError("enviada", "Esta versão já foi enviada. Crie uma nova versão para reescrever.");
  if (text.length > 6000) throw new AppError("limite", "Texto acima do limite da folha.");
  const db = await getDb();
  const now = new Date();
  await db.update(schema.essays).set({ text, wordCount: countWords(text), lineEstimate: estimateLines(text), draftSavedAt: now, updatedAt: now }).where(eq(schema.essays.id, id));
  return { savedAt: now, words: countWords(text), lines: estimateLines(text), chars: text.length };
}

/* ------------------------------ RAG ------------------------------ */
async function ragContext(themeTitle: string) {
  const db = await getDb();
  const rubric = COMPETENCIES.map((c) => `C${c.n} — ${c.title}\nFoco: ${c.focus.join("; ")}\n${Object.entries(c.levels).sort((a, b) => Number(b[0]) - Number(a[0])).map(([s, d]) => `  ${s}: ${d}`).join("\n")}`).join("\n\n");
  let examples: Array<{ id: string; content: string; metadata: unknown }> = [];
  const vec = await embed(themeTitle);
  if (vec) {
    examples = await db.execute(sql`SELECT id, content, metadata FROM rag_documents WHERE allowed_for_rag = true AND in_benchmark_set = false AND kind = 'exemplo' AND embedding IS NOT NULL ORDER BY embedding <=> ${JSON.stringify(vec)}::vector LIMIT 3`).then((r) => ((r as unknown as { rows?: typeof examples }).rows ?? (r as unknown as typeof examples)));
  } else {
    examples = await db.select({ id: schema.ragDocuments.id, content: schema.ragDocuments.content, metadata: schema.ragDocuments.metadata }).from(schema.ragDocuments).where(and(eq(schema.ragDocuments.allowedForRag, true), eq(schema.ragDocuments.inBenchmarkSet, false), eq(schema.ragDocuments.kind, "exemplo"))).limit(3);
  }
  const criteria = await db.select({ id: schema.ragDocuments.id, content: schema.ragDocuments.content, competency: schema.ragDocuments.competency }).from(schema.ragDocuments).where(and(eq(schema.ragDocuments.kind, "criterio"), eq(schema.ragDocuments.allowedForRag, true)));
  return { rubric, examples, criteria, refs: [{ source: RUBRIC_SOURCE.version }, ...criteria.map((c) => ({ id: c.id })), ...examples.map((e) => ({ id: e.id }))] };
}

/** avaliação simulada do ambiente local — rotulada, sem nota real e sem consumo de franquia */
function simulateEssay(text: string): EssayEvaluation {
  const first = text.split(/(?<=[.!?])\s+/).find((s) => s.trim().length > 15)?.trim().slice(0, 80) ?? text.slice(0, 40);
  const paragraphs = text.split(/\n+/).filter((p) => p.trim()).length;
  const base = Math.min(160, Math.max(40, Math.round((paragraphs >= 4 ? 120 : 80) / 40) * 40));
  return {
    zero: { isZero: false, reason: null },
    competencies: [1, 2, 3, 4, 5].map((n) => ({
      n, score: base, quotes: [first],
      justification: "Avaliação SIMULADA do ambiente local, sem IA configurada. A pontuação é fictícia e serve apenas para testar a interface.",
      strengths: ["Texto enviado no formato digital."], issues: ["Avaliação real indisponível neste ambiente."], improvements: ["Configure OPENAI_API_KEY para obter correção fundamentada."],
    })),
    summary: "Resultado simulado: não representa uma estimativa de nota.",
  };
}

/** Correção completa (6.1, 6.2, 7.5): pré-checagem → reserva → 1 chamada → validação → confirmação */
export async function submitEssay(userId: string, essayId: string, requestId: string) {
  const db = await getDb();
  const e = await getEssay(userId, essayId);
  if (e.status !== "rascunho") return e;
  const theme = e.themeId ? await getTheme(e.themeId) : null;
  const pre = precheck(e.text);
  if (pre.block) throw new AppError("linhas", pre.block);
  const now = new Date();
  if (pre.zero) {
    await db.update(schema.essays).set({ status: "avaliada", submittedAt: now, requestId }).where(eq(schema.essays.id, e.id));
    await db.insert(schema.essayEvaluations).values({ essayId: e.id, kind: "completa", total: 0, competencies: [], zeroReason: pre.zero, summary: `Nota zero pela regra oficial: ${ZERO_REASONS[pre.zero]}. Nenhuma franquia foi consumida.`, model: "regra-oficial", promptVersion: RUBRIC_SOURCE.version });
    return getEssay(userId, e.id);
  }
  const resource = "redacoes_completas" as const;
  const reservation = await reserve(userId, resource, requestId);
  await db.update(schema.essays).set({ status: "em_avaliacao", submittedAt: now, requestId }).where(eq(schema.essays.id, e.id));
  const ctx = await ragContext(theme?.title ?? "");
  const [profile] = await db.select({ name: schema.profiles.name }).from(schema.profiles).where(eq(schema.profiles.id, userId));
  const cleanText = redactPII(e.text, profile?.name ? profile.name.split(" ") : []);
  const prompt = activePrompt("redacao");
  const user = [
    `CRITÉRIOS OFICIAIS (${RUBRIC_SOURCE.title}):\n${ctx.rubric}`,
    ctx.criteria.length ? `CRITÉRIOS COMPLEMENTARES:\n${ctx.criteria.map((c) => c.content).join("\n---\n")}` : "",
    ctx.examples.length ? `EXEMPLOS AUTORIZADOS (referência de nível, NÃO de semelhança):\n${ctx.examples.map((x) => x.content).join("\n---\n")}` : "",
    `TEMA: ${theme?.title ?? "não informado"}`,
    `TEXTO DO ESTUDANTE (${pre.lines} linhas estimadas):\n"""\n${cleanText}\n"""`,
  ].filter(Boolean).join("\n\n");
  const { plan } = await userPlan(userId);
  const outcome = await callStructured(
    { feature: "redacao", role: "redacao", system: prompt.system, user, schema: essayEvaluationSchema, maxOutputTokens: 4000, timeoutMs: 150_000, semanticCheck: (ev) => checkEvaluation(ev, cleanText).errors },
    () => simulateEssay(cleanText),
  );
  await logAiUsage({ userId, plan, feature: "redacao", outcome, promptVersion: prompt.version, requestId });
  if (outcome.status === "ok" || outcome.status === "simulado") {
    const ev = outcome.data;
    const total = ev.zero.isZero ? 0 : ev.competencies.reduce((s, c) => s + c.score, 0);
    const [ai] = await db.insert(schema.aiEvaluations).values({ feature: "redacao", subjectId: e.id, output: ev, valid: true }).returning();
    await db.insert(schema.essayEvaluations).values({ essayId: e.id, kind: "completa", total: outcome.status === "simulado" ? null : total, competencies: [...ev.competencies].sort((a, b) => a.n - b.n), zeroReason: ev.zero.isZero ? ev.zero.reason : null, summary: ev.summary, model: outcome.model, promptVersion: prompt.version, ragRefs: ctx.refs, aiEvaluationId: ai.id });
    await db.update(schema.essays).set({ status: "avaliada" }).where(eq(schema.essays.id, e.id));
    if (outcome.status === "ok") {
      await confirm(reservation);
      await awardXp(userId, "redacao_completa", `essay:${e.id}`);
    } else await release(reservation);
  } else {
    await release(reservation); // falha técnica/resultado inválido não consome franquia (6.10)
    if (outcome.status === "invalido") await db.insert(schema.aiEvaluations).values({ feature: "redacao", subjectId: e.id, output: (outcome.raw as object) ?? null, valid: false, validationErrors: { error: outcome.error } });
    // volta a rascunho para permitir novo envio sem perder o texto
    await db.update(schema.essays).set({ status: "rascunho", submittedAt: null, requestId: null }).where(eq(schema.essays.id, e.id));
    throw new AppError(outcome.status === "indisponivel" ? "ia_indisponivel" : "avaliacao_falhou", outcome.status === "indisponivel" ? "A correção por IA está indisponível no momento. Seu texto foi preservado e nenhuma franquia foi consumida." : "Não foi possível concluir a correção. Seu texto foi preservado e nenhuma franquia foi consumida. Tente novamente.", 503);
  }
  return getEssay(userId, e.id);
}

/** Reescrita direcionada de trecho/competência (6.6): franquia de reescritas, avaliação parcial (não é nota completa) */
export async function submitRewrite(userId: string, p: { parentEssayId: string; competency: number; originalExcerpt: string; rewrittenExcerpt: string; requestId: string }) {
  const db = await getDb();
  const parent = await getEssay(userId, p.parentEssayId);
  if (!quotesInText([p.originalExcerpt], parent.text).ok) throw new AppError("trecho", "O trecho original deve ser copiado da sua redação.");
  if (p.rewrittenExcerpt.trim().length < 30) throw new AppError("trecho", "Reescreva o trecho com pelo menos uma frase completa.");
  const [existing] = await db.select().from(schema.essays).where(and(eq(schema.essays.userId, userId), eq(schema.essays.requestId, p.requestId)));
  if (existing) return existing;
  const reservation = await reserve(userId, "reescritas", p.requestId);
  const [child] = await db.insert(schema.essays).values({ userId, themeId: parent.themeId, parentEssayId: parent.id, versionNumber: parent.versionNumber, kind: "reescrita_trecho", focusCompetency: p.competency, text: p.rewrittenExcerpt, status: "em_avaliacao", wordCount: countWords(p.rewrittenExcerpt), lineEstimate: estimateLines(p.rewrittenExcerpt), submittedAt: new Date(), requestId: p.requestId }).returning();
  const comp = COMPETENCIES.find((c) => c.n === p.competency)!;
  const prompt = activePrompt("reescrita");
  const user = JSON.stringify({ competencia: `C${comp.n} — ${comp.title}`, niveis: comp.levels, trecho_original: redactPII(p.originalExcerpt), trecho_reescrito: redactPII(p.rewrittenExcerpt) });
  const simulate = (): PartialEvaluation => ({ competency: p.competency, quotes: [p.rewrittenExcerpt.trim().slice(0, 50)], progress: "manteve", feedback: "Avaliação SIMULADA do ambiente local (sem IA). Configure OPENAI_API_KEY para comparar as versões.", improvements: ["Compare o trecho com os níveis da competência na cartilha."] });
  const { plan } = await userPlan(userId);
  const outcome = await callStructured({ feature: "reescrita", role: "mini", system: prompt.system, user, schema: partialEvaluationSchema, maxOutputTokens: 900, semanticCheck: (ev) => (quotesInText(ev.quotes, p.rewrittenExcerpt).ok ? [] : ["citações fora do trecho reescrito"]) }, simulate);
  await logAiUsage({ userId, plan, feature: "reescrita", outcome, promptVersion: prompt.version, requestId: p.requestId });
  if (outcome.status === "ok" || outcome.status === "simulado") {
    await db.insert(schema.essayEvaluations).values({ essayId: child.id, kind: "parcial", total: null, competencies: [{ ...outcome.data, original: p.originalExcerpt }], summary: outcome.data.feedback, model: outcome.model, promptVersion: prompt.version });
    await db.update(schema.essays).set({ status: "avaliada" }).where(eq(schema.essays.id, child.id));
    if (outcome.status === "ok") {
      await confirm(reservation);
      await awardXp(userId, "reescrita", `rewrite:${child.id}`);
    } else await release(reservation);
  } else {
    await release(reservation);
    await db.update(schema.essays).set({ status: outcome.status === "indisponivel" ? "indisponivel" : "falha" }).where(eq(schema.essays.id, child.id));
  }
  return getEssay(userId, child.id);
}

/* ------------------------------ Exercícios discursivos (6.5) ------------------------------ */
export async function listExercises(competency?: number) {
  const db = await getDb();
  const conds = [eq(schema.essayExercises.status, "publicado")];
  if (competency) conds.push(eq(schema.essayExercises.competency, competency));
  return db.select().from(schema.essayExercises).where(and(...conds)).orderBy(asc(schema.essayExercises.competency));
}

export async function submitExercise(userId: string, p: { exerciseId: string; answer: string; requestId: string }) {
  const db = await getDb();
  const [ex] = await db.select().from(schema.essayExercises).where(and(eq(schema.essayExercises.id, p.exerciseId), eq(schema.essayExercises.status, "publicado")));
  if (!ex) throw notFound("Exercício");
  if (p.answer.trim().length < 20) throw new AppError("resposta_curta", "Escreva sua resposta antes de enviar.");
  const [dup] = await db.select().from(schema.essayExerciseAttempts).where(and(eq(schema.essayExerciseAttempts.userId, userId), eq(schema.essayExerciseAttempts.requestId, p.requestId)));
  if (dup) return dup;
  const reservation = await reserve(userId, "exercicios_discursivos", p.requestId);
  const [att] = await db.insert(schema.essayExerciseAttempts).values({ userId, exerciseId: ex.id, answer: p.answer, status: "em_avaliacao", requestId: p.requestId }).returning();
  const comp = COMPETENCIES.find((c) => c.n === ex.competency)!;
  const prompt = activePrompt("exercicio");
  const user = JSON.stringify({ competencia: `C${comp.n} — ${comp.title}`, foco: comp.focus, tarefa: ex.prompt, orientacao: ex.guidance, resposta: redactPII(p.answer) });
  const simulate = (): ExerciseFeedback => ({ adequacy: "parcial", feedback: "Avaliação SIMULADA do ambiente local (sem IA). Configure OPENAI_API_KEY para receber feedback real.", quotes: [], improvements: ["Releia a orientação do exercício e compare com a competência."] });
  const { plan } = await userPlan(userId);
  const outcome = await callStructured({ feature: "exercicio", role: "mini", system: prompt.system, user, schema: exerciseFeedbackSchema, maxOutputTokens: 800, semanticCheck: (ev) => (quotesInText(ev.quotes, p.answer).ok ? [] : ["citação fora da resposta"]) }, simulate);
  await logAiUsage({ userId, plan, feature: "exercicio", outcome, promptVersion: prompt.version, requestId: p.requestId });
  if (outcome.status === "ok" || outcome.status === "simulado") {
    const [u] = await db.update(schema.essayExerciseAttempts).set({ status: "avaliada", feedback: { ...outcome.data, simulated: outcome.status === "simulado" } }).where(eq(schema.essayExerciseAttempts.id, att.id)).returning();
    if (outcome.status === "ok") {
      await confirm(reservation);
      await awardXp(userId, "exercicio_discursivo", `ex:${att.id}`);
    } else await release(reservation);
    return u;
  }
  await release(reservation);
  const [u] = await db.update(schema.essayExerciseAttempts).set({ status: outcome.status === "indisponivel" ? "indisponivel" : "falha" }).where(eq(schema.essayExerciseAttempts.id, att.id)).returning();
  return u;
}

/* ------------------------------ Histórico e indicadores (6.9) ------------------------------ */
export async function essayHistory(userId: string) {
  const db = await getDb();
  const essays = await db.select().from(schema.essays).where(and(eq(schema.essays.userId, userId), inArray(schema.essays.kind, ["completa", "diagnostica"]))).orderBy(desc(schema.essays.createdAt));
  const evals = essays.length ? await db.select().from(schema.essayEvaluations).where(inArray(schema.essayEvaluations.essayId, essays.map((e) => e.id))) : [];
  const themes = await db.select({ id: schema.essayThemes.id, title: schema.essayThemes.title }).from(schema.essayThemes);
  const tBy = new Map(themes.map((t) => [t.id, t.title]));
  return essays.map((e) => ({ ...e, themeTitle: e.themeId ? tBy.get(e.themeId) ?? "" : "", evaluation: evals.find((v) => v.essayId === e.id && v.kind === "completa") ?? null }));
}

export async function essayDetail(userId: string, id: string) {
  const db = await getDb();
  const e = await getEssay(userId, id);
  const [evaluation] = await db.select().from(schema.essayEvaluations).where(eq(schema.essayEvaluations.essayId, id)).orderBy(desc(schema.essayEvaluations.createdAt)).limit(1);
  const rewrites = await db.select().from(schema.essays).where(and(eq(schema.essays.parentEssayId, id), eq(schema.essays.userId, userId)));
  const rwEvals = rewrites.length ? await db.select().from(schema.essayEvaluations).where(inArray(schema.essayEvaluations.essayId, rewrites.map((r) => r.id))) : [];
  const versions = await db.select({ id: schema.essays.id, versionNumber: schema.essays.versionNumber, status: schema.essays.status, createdAt: schema.essays.createdAt }).from(schema.essays).where(and(eq(schema.essays.userId, userId), eq(schema.essays.kind, "completa"), e.themeId ? eq(schema.essays.themeId, e.themeId) : isNull(schema.essays.themeId)));
  const theme = e.themeId ? await getTheme(e.themeId) : null;
  return { essay: e, evaluation: evaluation ?? null, theme, rewrites: rewrites.map((r) => ({ ...r, evaluation: rwEvals.find((v) => v.essayId === r.id) ?? null })), versions };
}

/** somente indicadores de notas: última, média, máxima, evolução geral e por competência (6.9) */
export async function essayIndicators(userId: string) {
  const hist = (await essayHistory(userId)).filter((h) => h.evaluation && h.evaluation.total !== null && h.evaluation.model !== "simulado-local").reverse();
  const totals = hist.map((h) => h.evaluation!.total!);
  const perComp = [1, 2, 3, 4, 5].map((n) => {
    const series = hist.map((h) => (h.evaluation!.competencies as Array<{ n: number; score: number }>).find((c) => c.n === n)?.score ?? 0);
    return { n, last: series.at(-1) ?? null, avg: series.length ? Math.round(series.reduce((a, b) => a + b, 0) / series.length) : null, max: series.length ? Math.max(...series) : null, series };
  });
  return {
    count: totals.length,
    last: totals.at(-1) ?? null,
    avg: totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : null,
    max: totals.length ? Math.max(...totals) : null,
    series: hist.map((h) => ({ date: h.submittedAt, total: h.evaluation!.total! })),
    perComp,
    weakest: perComp.filter((c) => c.avg !== null).sort((a, b) => (a.avg ?? 0) - (b.avg ?? 0))[0]?.n ?? null,
  };
}
