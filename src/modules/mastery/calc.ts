/**
 * Cálculo de domínio por habilidade — funções puras e versionadas (8.1–8.7, 15.6).
 * D = 0,50R + 0,25C + 0,15T + 0,10M, dimensões em 0–100.
 * - Ausência de evidência NÃO é zero: a dimensão fica `null`.
 * - Peso temporal é relativo à evidência mais recente da habilidade (não ao relógio),
 *   portanto inatividade nunca reduz o domínio (8.5, 4.7).
 * - O estado é recalculado do zero a cada evidência: novas evidências podem rebaixar (8.6).
 */
import {
  DIFFICULTY_WEIGHTS, ELIGIBILITY, MASTERY_THRESHOLDS, MASTERY_WEIGHTS, MIN_EVIDENCE, RULES_VERSION, TEMPORAL_WEIGHTS,
  type Difficulty, type Dimension, type MasteryState, type Relevance,
} from "@/config/pedagogy";

export type EvidenceInput = {
  dimension: Dimension;
  /** R/T/M: 0..1 (acerto ou retenção); C: 0..100 */
  value: number;
  difficulty?: Difficulty | null;
  strength: number;
  occurredAt: Date;
  independent: boolean;
};

export type EvidenceSummary = {
  counts: Record<Dimension, number>;
  rByDifficulty: Record<Difficulty, number>;
  rawCorrect: number;
  rawConsidered: number;
};

export type MasteryResult = {
  r: number | null;
  c: number | null;
  t: number | null;
  m: number | null;
  d: number | null;
  state: MasteryState;
  summary: EvidenceSummary;
  lastEvidenceAt: Date | null;
  rulesVersion: string;
  /** motivo auditável do estado (8.6, 8.10) */
  explanation: string[];
};

export function temporalWeight(ageDays: number): number {
  for (const band of TEMPORAL_WEIGHTS) if (ageDays <= band.maxDays) return band.weight;
  return TEMPORAL_WEIGHTS[TEMPORAL_WEIGHTS.length - 1].weight;
}

function weightedMean(items: Array<{ v: number; w: number }>): number | null {
  const den = items.reduce((s, i) => s + i.w, 0);
  if (den <= 0) return null;
  return items.reduce((s, i) => s + i.v * i.w, 0) / den;
}

/** 8.3 — resolução ponderada por dificuldade; faixa sem evidência é ignorada (não vira erro) */
export function resolutionScore(items: EvidenceInput[], ref: Date): number | null {
  const bands: Difficulty[] = ["facil", "media", "dificil"];
  let num = 0;
  let den = 0;
  for (const b of bands) {
    const inBand = items.filter((e) => (e.difficulty ?? "media") === b);
    const acc = weightedMean(inBand.map((e) => ({ v: e.value, w: e.strength * temporalWeight(ageDays(e, ref)) })));
    if (acc === null) continue;
    num += DIFFICULTY_WEIGHTS[b] * acc;
    den += DIFFICULTY_WEIGHTS[b];
  }
  return den > 0 ? (num / den) * 100 : null;
}

function ageDays(e: EvidenceInput, ref: Date): number {
  return Math.max(0, (ref.getTime() - e.occurredAt.getTime()) / 86_400_000);
}

function dimScore(items: EvidenceInput[], ref: Date, scale: 1 | 100): number | null {
  const mean = weightedMean(items.map((e) => ({ v: e.value, w: e.strength * temporalWeight(ageDays(e, ref)) })));
  return mean === null ? null : scale === 1 ? mean * 100 : mean;
}

/** D com redistribuição proporcional dos pesos disponíveis; sem R não há base para D */
export function weightedIndex(dims: Record<Dimension, number | null>): number | null {
  if (dims.R === null) return null;
  let num = 0;
  let den = 0;
  for (const k of Object.keys(MASTERY_WEIGHTS) as Dimension[]) {
    const v = dims[k];
    if (v === null) continue;
    num += MASTERY_WEIGHTS[k] * v;
    den += MASTERY_WEIGHTS[k];
  }
  return den > 0 ? round2(num / den) : null;
}

/** índice sem redistribuição — usado só quando todas as dimensões existem */
export function fullIndex(r: number, c: number, t: number, m: number): number {
  return round2(MASTERY_WEIGHTS.R * r + MASTERY_WEIGHTS.C * c + MASTERY_WEIGHTS.T * t + MASTERY_WEIGHTS.M * m);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** mínimos com substituição ascendente: itens difíceis podem cumprir faixas mais fáceis */
export function meetsResolutionMinimum(byDiff: Record<Difficulty, number>, relevance: Relevance, share = 1): boolean {
  const min = MIN_EVIDENCE[relevance];
  const need = (n: number) => Math.ceil(n * share);
  const total = byDiff.facil + byDiff.media + byDiff.dificil;
  return (
    byDiff.dificil >= need(min.dificil) &&
    byDiff.dificil + byDiff.media >= need(min.dificil + min.media) &&
    total >= need(min.total)
  );
}

export function computeMastery(evidence: EvidenceInput[], relevance: Relevance): MasteryResult {
  const valid = evidence.filter((e) => Number.isFinite(e.value));
  const counts: Record<Dimension, number> = { R: 0, C: 0, T: 0, M: 0 };
  const rByDifficulty: Record<Difficulty, number> = { facil: 0, media: 0, dificil: 0 };
  let rawCorrect = 0;
  let rawConsidered = 0;
  for (const e of valid) {
    counts[e.dimension] += 1;
    if (e.dimension === "R") {
      rByDifficulty[e.difficulty ?? "media"] += e.independent ? 1 : 0;
      rawConsidered += 1;
      rawCorrect += e.value >= 0.5 ? 1 : 0;
    }
  }
  const summary: EvidenceSummary = { counts, rByDifficulty, rawCorrect, rawConsidered };
  const lastEvidenceAt = valid.length ? new Date(Math.max(...valid.map((e) => e.occurredAt.getTime()))) : null;
  const explanation: string[] = [];

  if (!lastEvidenceAt) {
    return { r: null, c: null, t: null, m: null, d: null, state: "nao_avaliado", summary, lastEvidenceAt, rulesVersion: RULES_VERSION, explanation: ["Sem evidência válida."] };
  }
  const ref = lastEvidenceAt;
  const by = (d: Dimension) => valid.filter((e) => e.dimension === d);
  const r = resolutionScore(by("R"), ref);
  const c = dimScore(by("C"), ref, 100);
  const t = dimScore(by("T"), ref, 1);
  const m = dimScore(by("M"), ref, 1);
  const dims = { R: r === null ? null : round2(r), C: c === null ? null : round2(c), T: t === null ? null : round2(t), M: m === null ? null : round2(m) };
  const d = weightedIndex(dims);

  let state: MasteryState;
  if (dims.R === null && dims.C === null) {
    state = "nao_avaliado";
    explanation.push("Somente evidências complementares; resolução e compreensão ainda não avaliadas.");
  } else {
    state = "em_aprendizagem";
    const provisorioEligible =
      meetsResolutionMinimum(rByDifficulty, relevance, ELIGIBILITY.provisorioResolutionShare) &&
      (counts.C >= ELIGIBILITY.minConceptualForC || counts.T >= ELIGIBILITY.minTransferForT);
    const consolidadoEligible =
      meetsResolutionMinimum(rByDifficulty, relevance) &&
      counts.C >= ELIGIBILITY.minConceptualForC &&
      counts.T >= ELIGIBILITY.minTransferForT &&
      counts.M >= ELIGIBILITY.minRetentionForM &&
      dims.C !== null && dims.T !== null && dims.M !== null && dims.R !== null;

    if (consolidadoEligible && fullIndex(dims.R!, dims.C!, dims.T!, dims.M!) >= MASTERY_THRESHOLDS.consolidado) {
      state = "consolidado";
      explanation.push("Índice completo ≥ limite de consolidação com mínimos de resolução, compreensão, transferência e retenção.");
    } else if (provisorioEligible && d !== null && d >= MASTERY_THRESHOLDS.provisorio) {
      state = "provisorio";
      explanation.push("Índice ≥ limite provisório com evidência mínima de resolução e de compreensão ou transferência.");
      if (!consolidadoEligible) explanation.push("Consolidação aguarda evidências mínimas em todas as dimensões.");
    } else {
      if (d === null) explanation.push("Resolução ainda sem evidência: índice não calculado.");
      else if (d < MASTERY_THRESHOLDS.provisorio) explanation.push("Índice abaixo do limite provisório.");
      if (!provisorioEligible) explanation.push("Evidência insuficiente para estado provisório.");
    }
  }
  return { r: dims.R, c: dims.C, t: dims.T, m: dims.M, d, state, summary, lastEvidenceAt, rulesVersion: RULES_VERSION, explanation };
}

/** 8.7 — indicadores curriculares; peso visual igual por habilidade; denominador = habilidades elegíveis da versão */
export function curricularIndicators(states: MasteryState[], totalEligible: number) {
  const evaluated = states.filter((s) => s !== "nao_avaliado").length;
  const consolidated = states.filter((s) => s === "consolidado").length;
  const provisional = states.filter((s) => s === "provisorio").length;
  const learning = states.filter((s) => s === "em_aprendizagem").length;
  return {
    totalEligible,
    evaluated,
    consolidated,
    provisional,
    learning,
    notEvaluated: Math.max(0, totalEligible - evaluated),
    coverage: totalEligible > 0 ? (evaluated / totalEligible) * 100 : 0,
    curricularMastery: totalEligible > 0 ? (consolidated / totalEligible) * 100 : 0,
  };
}

export const STATE_LABEL: Record<MasteryState, string> = {
  nao_avaliado: "Não avaliado",
  em_aprendizagem: "Em aprendizagem",
  provisorio: "Provisório",
  consolidado: "Consolidado",
};
