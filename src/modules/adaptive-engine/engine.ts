/**
 * Motor adaptativo determinístico, configurável e auditável (2.8, 4.3–4.5, 4.10, 15.5).
 * Nunca chama IA para decidir a rota. Não usa XP, ranking, conquistas ou streak (9.8).
 * Ausência de evidência é tratada como desconhecida (neutra), nunca como zero.
 */
import {
  FINAL_STRETCH_WINDOWS, MAX_QUESTIONS_PER_SESSION, MASTERY_THRESHOLDS, PRIORITY_WEIGHTS, RECOVERY_PATTERN, RELEVANCE_SCORE,
  RULES_VERSION, SESSION_QUESTION_MATRIX,
  type Category, type Difficulty, type IndividualDifficulty, type MasteryState, type Relevance,
} from "@/config/pedagogy";

export type SkillProfile = {
  skillId: string;
  subtopicName: string;
  disciplineSlug: string;
  areaCode: string;
  relevance: Relevance;
  state: MasteryState;
  d: number | null;
  r: number | null;
  c: number | null;
  t: number | null;
  m: number | null;
  evidenceCount: number;
  lastEvidenceAt: Date | null;
  /** resultados (true=acerto) das tentativas mais recentes da habilidade, mais novo primeiro */
  recentResults: boolean[];
  /** tipos de erro informados recentemente */
  recentErrorTypes: string[];
  reviewDueAt: Date | null;
  dueFlashcards: number;
  /** quantas habilidades dependem desta (pré-requisito/conexão) e seu déficit médio 0..1 */
  dependents: number;
  dependentsNeed: number;
  isFundamental: boolean;
};

export type Factors = { dificuldade: number; relevancia: number; revisao: number; cobertura: number; conexoes: number };
export type Recommendation = {
  skillId: string;
  category: Category;
  score: number;
  factors: Factors;
  reason: string;
  rulesVersion: string;
};

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** intervalo-base de revisão curricular por estado (dias) — experimental */
export const REVIEW_INTERVAL_DAYS: Record<MasteryState, number> = { nao_avaliado: 0, em_aprendizagem: 4, provisorio: 12, consolidado: 30 };

export function daysToExam(now: Date, examDate: Date | null): number | null {
  if (!examDate) return null;
  return Math.ceil((examDate.getTime() - now.getTime()) / 86_400_000);
}

/** 4.10 — proximidade aumenta revisões/prática gradualmente, sem modo obrigatório */
export function examProximityBoost(days: number | null): number {
  if (days === null || days < 0) return 0;
  if (days <= FINAL_STRETCH_WINDOWS.eve) return 1;
  if (days <= FINAL_STRETCH_WINDOWS.near) return 0.6;
  if (days <= FINAL_STRETCH_WINDOWS.far) return 0.3;
  return 0;
}

export function recentErrorPattern(results: boolean[]): { errors: number; window: number; triggered: boolean } {
  const window = results.slice(0, RECOVERY_PATTERN.windowAttempts);
  const errors = window.filter((r) => !r).length;
  return { errors, window: window.length, triggered: errors >= RECOVERY_PATTERN.minErrors };
}

export function reviewNeed(p: SkillProfile, now: Date): number {
  if (p.state === "nao_avaliado" || !p.lastEvidenceAt) return p.dueFlashcards > 0 ? 0.4 : 0;
  if (p.reviewDueAt && p.reviewDueAt.getTime() <= now.getTime()) return 1;
  const interval = REVIEW_INTERVAL_DAYS[p.state] || 1;
  const elapsed = (now.getTime() - p.lastEvidenceAt.getTime()) / 86_400_000;
  return clamp(Math.max(elapsed / interval, p.dueFlashcards > 0 ? 0.5 : 0));
}

export function computeFactors(p: SkillProfile, now: Date): Factors {
  const pattern = recentErrorPattern(p.recentResults);
  const level = p.d ?? p.r;
  const dificuldade = level === null ? 0.5 : clamp(1 - level / 100 + (pattern.triggered ? 0.2 : 0));
  const cobertura = p.state === "nao_avaliado" ? 1 : p.evidenceCount < 3 ? 0.4 : 0;
  const conexoes = clamp((p.isFundamental ? 0.4 : 0) + Math.min(1, p.dependents / 4) * 0.6 * (p.dependentsNeed || 0.5));
  return { dificuldade, relevancia: RELEVANCE_SCORE[p.relevance], revisao: reviewNeed(p, now), cobertura, conexoes };
}

export function categorize(p: SkillProfile, f: Factors): Category {
  const pattern = recentErrorPattern(p.recentResults);
  if (p.state === "nao_avaliado" || p.evidenceCount < 3) return "aprender";
  if (pattern.triggered || (p.d !== null && p.d < MASTERY_THRESHOLDS.provisorio) || (p.c !== null && p.c < 50)) return "melhorar";
  if (f.revisao >= 0.8) return "revisar";
  return "aprofundar";
}

export function explain(p: SkillProfile, f: Factors, category: Category, now: Date = new Date()): string {
  const pattern = recentErrorPattern(p.recentResults);
  const parts: string[] = [];
  if (category === "aprender") parts.push(p.state === "nao_avaliado" ? "Ainda não avaliado" : "Poucas evidências até agora");
  if (pattern.triggered) parts.push(`${pattern.errors} erros nas últimas ${pattern.window} questões`);
  if (category === "melhorar" && !pattern.triggered && p.c !== null && p.c < 50) parts.push("Compreensão conceitual abaixo do esperado");
  if (category === "melhorar" && !pattern.triggered && p.d !== null && p.d < MASTERY_THRESHOLDS.provisorio) parts.push("Domínio ainda em construção");
  if (category === "revisar" && p.lastEvidenceAt) {
    const days = Math.floor((now.getTime() - p.lastEvidenceAt.getTime()) / 86_400_000);
    parts.push(`Última evidência há ${days} dia${days === 1 ? "" : "s"}`);
  }
  if (category === "revisar" && p.dueFlashcards > 0) parts.push(`${p.dueFlashcards} flashcard${p.dueFlashcards === 1 ? "" : "s"} para revisar`);
  if (category === "aprofundar") parts.push(p.t === null ? "Hora de testar a transferência em situações novas" : "Bom domínio: aprofunde com aplicações mais complexas");
  if (p.relevance === "alta") parts.push("alta relevância no ENEM");
  if (f.conexoes >= 0.5) parts.push("base para outros conteúdos");
  const s = parts.join(" • ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function scoreSkill(p: SkillProfile, now: Date, examDate: Date | null): Recommendation {
  const f = computeFactors(p, now);
  const boost = examProximityBoost(daysToExam(now, examDate));
  const w = PRIORITY_WEIGHTS;
  // reta final: revisão ganha peso e lacunas de cobertura de baixa relevância perdem (calibrar)
  const revisao = clamp(f.revisao * (1 + boost));
  const cobertura = f.cobertura * (1 - 0.5 * boost * (p.relevance === "baixa" ? 1 : 0.3));
  const score = w.dificuldade * f.dificuldade + w.relevancia * f.relevancia + w.revisao * revisao + w.cobertura * cobertura + w.conexoes * f.conexoes;
  const category = categorize(p, f);
  return { skillId: p.skillId, category, score: Math.round(score * 10000) / 10000, factors: f, reason: explain(p, f, category, now), rulesVersion: RULES_VERSION };
}

/**
 * Fila única de prioridades (4.3). Sem cotas fixas entre categorias.
 * Diversidade: no máximo `perDiscipline` itens por disciplina no topo, o que também
 * garante exploração para alunos novos (2.1, 4.2). Desempate determinístico por skillId.
 */
export function rankRecommendations(
  profiles: SkillProfile[],
  opts: { now: Date; examDate: Date | null; limit?: number; perDiscipline?: number; excluded?: Set<string> },
): Recommendation[] {
  const { now, examDate, limit = 12, perDiscipline = 2, excluded } = opts;
  const scored = profiles
    .filter((p) => !excluded?.has(p.skillId))
    .map((p) => ({ p, rec: scoreSkill(p, now, examDate) }))
    .sort((a, b) => b.rec.score - a.rec.score || a.p.skillId.localeCompare(b.p.skillId));
  const perDisc = new Map<string, number>();
  const out: Recommendation[] = [];
  for (const { p, rec } of scored) {
    const n = perDisc.get(p.disciplineSlug) ?? 0;
    if (n >= perDiscipline) continue;
    perDisc.set(p.disciplineSlug, n + 1);
    out.push(rec);
    if (out.length >= limit) break;
  }
  return out;
}

/** dificuldade individual para a matriz 4.5 */
export function individualDifficulty(p: Pick<SkillProfile, "d" | "r" | "state" | "recentResults">): IndividualDifficulty {
  if (p.state === "consolidado") return "manutencao";
  const level = p.d ?? p.r;
  const pattern = recentErrorPattern(p.recentResults);
  if (level === null) return "moderada";
  if (level < 40 || (pattern.triggered && pattern.errors >= 7)) return "muito_alta";
  if (level < 55 || pattern.triggered) return "alta";
  if (level < 70) return "moderada";
  if (level < 85) return "pontual";
  return "manutencao";
}

export function questionsForSession(p: Pick<SkillProfile, "d" | "r" | "state" | "recentResults" | "relevance">): { total: number; thisSession: number; deferred: number } {
  const total = SESSION_QUESTION_MATRIX[individualDifficulty(p)][p.relevance];
  const thisSession = Math.min(total, MAX_QUESTIONS_PER_SESSION);
  return { total, thisSession, deferred: total - thisSession };
}

export type PlanActivity =
  | { kind: "teoria"; lessonId: string; title: string; minutes: number; reason: string }
  | { kind: "questao"; itemKind: "oficial" | "gemea"; itemId: string; difficulty: Difficulty }
  | { kind: "explicacao"; activityId: string; prompt: string }
  | { kind: "flashcards"; cardIds: string[] };

export type SessionInventory = {
  lessons: Array<{ id: string; kind: string; title: string; minutes: number; tier: string }>;
  officialItems: Array<{ id: string; difficulty: Difficulty; seen: boolean }>;
  twinItems: Array<{ id: string; difficulty: Difficulty; seen: boolean }>;
  activities: Array<{ id: string; prompt: string; kind: string; done: boolean }>;
  dueCardIds: string[];
  lessonsAllowed: (tier: string) => boolean;
};

export type SessionPlan = {
  category: Category;
  activities: PlanActivity[];
  notes: string[];
  questionTarget: { total: number; thisSession: number; deferred: number };
  rulesVersion: string;
};

/** dificuldade-alvo dos itens por categoria (prioriza fundamentos para quem tem lacunas, 8.3) */
function targetDifficulties(category: Category, level: number | null): Difficulty[] {
  if (category === "aprender") return ["facil", "media"];
  if (category === "melhorar") return level !== null && level < 40 ? ["facil", "media"] : ["media", "facil", "dificil"];
  if (category === "aprofundar") return ["dificil", "media"];
  return ["media", "facil", "dificil"];
}

function pickItems(pool: Array<{ id: string; difficulty: Difficulty; seen: boolean }>, n: number, order: Difficulty[], allowSeen: boolean) {
  const rank = (d: Difficulty) => {
    const i = order.indexOf(d);
    return i === -1 ? order.length : i;
  };
  return pool
    .filter((q) => allowSeen || !q.seen)
    .sort((a, b) => Number(a.seen) - Number(b.seen) || rank(a.difficulty) - rank(b.difficulty) || a.id.localeCompare(b.id))
    .slice(0, n);
}

/**
 * Composição dinâmica (4.4, 15.5): combinações possíveis, nunca sequência obrigatória.
 * - Não repete teoria quando já há compreensão suficiente (C ≥ 75).
 * - Repetir a mesma questão não comprova transferência: aprofundar/revisar só usam itens inéditos.
 * - Sem item oficial adequado: usa gêmea validada; se não houver, indica alternativa viável (não gera indiscriminadamente).
 * O plano é fixado antes do início e não muda durante a execução (5.8).
 */
export function composeSession(p: SkillProfile, category: Category, inv: SessionInventory): SessionPlan {
  const activities: PlanActivity[] = [];
  const notes: string[] = [];
  const level = p.d ?? p.r;
  const target = category === "revisar" ? { total: 3, thisSession: 3, deferred: 0 } : questionsForSession(p);
  const conceptOk = p.c !== null && p.c >= 75;
  const conceptualErrors = p.recentErrorTypes.some((t) => t === "lacuna" || t === "conceitual");

  const allowedLessons = inv.lessons.filter((l) => inv.lessonsAllowed(l.tier));
  const lessonFor = (kinds: string[]) => allowedLessons.find((l) => kinds.includes(l.kind));
  const wantTheory =
    (category === "aprender" && !conceptOk) ||
    (category === "melhorar" && (conceptualErrors || (p.c !== null && p.c < 50))) ||
    (category === "revisar" && level !== null && level < 55);
  if (wantTheory) {
    const l = category === "aprender" ? lessonFor(["aula", "microaula"]) ?? lessonFor(["resumo"]) : lessonFor(["microaula", "resumo", "exemplo_resolvido"]) ?? lessonFor(["aula"]);
    if (l) activities.push({ kind: "teoria", lessonId: l.id, title: l.title, minutes: l.minutes, reason: category === "aprender" ? "Teoria essencial" : "Recuperação conceitual" });
    else if (inv.lessons.length) notes.push("Material teórico completo disponível nos planos Plus e Pro.");
    else notes.push("Material teórico deste subtópico ainda em produção.");
  }

  if (category === "revisar" && inv.dueCardIds.length) activities.push({ kind: "flashcards", cardIds: inv.dueCardIds.slice(0, 20) });

  const allowSeen = category === "aprender" || category === "melhorar";
  const order = targetDifficulties(category, level);
  let items: Array<{ id: string; difficulty: Difficulty; seen: boolean; itemKind: "oficial" | "gemea" }> = pickItems(inv.officialItems, target.thisSession, order, allowSeen).map((q) => ({ ...q, itemKind: "oficial" as const }));
  if (items.length < target.thisSession) {
    const twins = pickItems(inv.twinItems, target.thisSession - items.length, order, allowSeen).map((q) => ({ ...q, itemKind: "gemea" as const }));
    items = items.concat(twins);
  }
  if (items.length < target.thisSession) {
    notes.push(
      items.length === 0
        ? "Ainda não há questões oficiais classificadas neste subtópico. Alternativas: teoria, flashcards ou explicação ativa."
        : `Acervo disponível: ${items.length} de ${target.thisSession} questões planejadas para esta sessão.`,
    );
  }
  const rankOf = (d: Difficulty) => (order.indexOf(d) === -1 ? order.length : order.indexOf(d));
  if (category === "aprender") items.sort((a, b) => rankOf(a.difficulty) - rankOf(b.difficulty));
  for (const q of items) activities.push({ kind: "questao", itemKind: q.itemKind, itemId: q.id, difficulty: q.difficulty });
  if (target.deferred > 0) notes.push(`${target.deferred} questões restantes ficam para a próxima sessão ou revisão.`);

  const wantExplanation =
    (category === "aprender") ||
    (category === "melhorar" && (p.c === null || p.c < 75)) ||
    (category === "aprofundar" && (p.c === null || p.t === null));
  if (wantExplanation) {
    const act = inv.activities.find((a) => !a.done && (category !== "aprofundar" || a.kind === "aplicacao")) ?? inv.activities.find((a) => !a.done);
    if (act) activities.push({ kind: "explicacao", activityId: act.id, prompt: act.prompt });
  }
  if (!activities.length) notes.push("Nenhuma atividade disponível no acervo atual para esta combinação.");
  return { category, activities, notes, questionTarget: target, rulesVersion: RULES_VERSION };
}

export const CATEGORY_LABEL: Record<Category, string> = { aprender: "Aprender", melhorar: "Melhorar", aprofundar: "Aprofundar", revisar: "Revisar" };
