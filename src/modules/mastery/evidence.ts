/**
 * Derivação de evidências a partir de eventos (2.14, 8.1, A.3 regra 1). Puro e determinístico.
 * Uma questão oficial respondida livremente gera o MESMO tipo de evidência que na sessão;
 * a chave de deduplicação impede contar duas vezes o mesmo evento.
 */
import { ELIGIBILITY, EVIDENCE_STRENGTH, EXPLANATION_SCORE_TO_C, type Difficulty, type Dimension } from "@/config/pedagogy";

export type DerivedEvidence = {
  skillId: string;
  dimension: Dimension;
  value: number;
  difficulty: Difficulty | null;
  strength: number;
  independent: boolean;
  sourceKind: string;
  sourceId: string;
  dedupeKey: string;
  occurredAt: Date;
};

export type PriorSkillHistory = {
  /** evidências R anteriores nesta habilidade vindas de OUTROS itens */
  priorOtherItemR: number;
  /** data da evidência mais recente desta habilidade (qualquer dimensão), antes deste evento */
  lastEvidenceAt: Date | null;
};

export type AttemptEvent = {
  attemptId: string;
  itemId: string;
  isCorrect: boolean;
  difficulty: Difficulty;
  /** quantas vezes o usuário já respondeu este mesmo item ANTES deste evento */
  previousAttemptsOnItem: number;
  context: "avulsa" | "lista" | "sessao" | "simulado" | "diagnostico" | "aula";
  occurredAt: Date;
  /** habilidades classificadas: principal e secundárias (erro não implica fragilidade em todas, 3.9) */
  skills: Array<{ skillId: string; role: "principal" | "secundario" | "transversal" }>;
  history: Record<string, PriorSkillHistory>;
};

/**
 * Regras:
 * - R: toda tentativa válida. Repetição do mesmo item vale menos (não comprova transferência, 2.12).
 * - T: primeira tentativa em item inédito após ≥3 evidências R de outros itens na habilidade (aplicação nova).
 * - M: tentativa que ocorre ≥7 dias após a evidência anterior da habilidade (retenção posterior).
 * - Secundárias/transversais recebem apenas R com força reduzida, e um ERRO não penaliza
 *   etiquetas secundárias (3.9): somente acertos alimentam habilidades não principais.
 */
export function deriveFromAttempt(ev: AttemptEvent): DerivedEvidence[] {
  const out: DerivedEvidence[] = [];
  const firstTime = ev.previousAttemptsOnItem === 0;
  const value = ev.isCorrect ? 1 : 0;
  for (const s of ev.skills) {
    const h = ev.history[s.skillId] ?? { priorOtherItemR: 0, lastEvidenceAt: null };
    const base = { skillId: s.skillId, difficulty: ev.difficulty, sourceKind: "questao", sourceId: ev.attemptId, occurredAt: ev.occurredAt };
    if (s.role !== "principal") {
      if (!ev.isCorrect || !firstTime) continue;
      out.push({ ...base, dimension: "R", value, strength: 0.5, independent: true, dedupeKey: `q:${ev.attemptId}:${s.skillId}:R` });
      continue;
    }
    out.push({
      ...base,
      dimension: "R",
      value,
      strength: firstTime ? EVIDENCE_STRENGTH.independenteInedita : EVIDENCE_STRENGTH.repeticaoMesmoItem,
      independent: firstTime,
      dedupeKey: `q:${ev.attemptId}:${s.skillId}:R`,
    });
    if (firstTime && h.priorOtherItemR >= 3) {
      out.push({ ...base, dimension: "T", value, strength: 1, independent: true, dedupeKey: `q:${ev.attemptId}:${s.skillId}:T` });
    }
    if (h.lastEvidenceAt && (ev.occurredAt.getTime() - h.lastEvidenceAt.getTime()) / 86_400_000 >= ELIGIBILITY.minRetentionGapDays) {
      out.push({
        ...base,
        dimension: "M",
        value,
        strength: firstTime ? 1 : 0.6,
        independent: firstTime,
        dedupeKey: `q:${ev.attemptId}:${s.skillId}:M`,
      });
    }
  }
  return out;
}

/** 7.4 — explicação ativa avaliada validamente gera evidência C; inválida/falha não gera nada (7.8) */
export function deriveFromExplanation(p: { attemptId: string; skillId: string; score: 0 | 1 | 2 | 3; occurredAt: Date }): DerivedEvidence {
  return {
    skillId: p.skillId,
    dimension: "C",
    value: EXPLANATION_SCORE_TO_C[p.score],
    difficulty: null,
    strength: 1,
    independent: true,
    sourceKind: "explicacao",
    sourceId: p.attemptId,
    dedupeKey: `exp:${p.attemptId}:C`,
    occurredAt: p.occurredAt,
  };
}

/** 2.6 — CPE concluído produz evidência adicional de compreensão, mais fraca; o erro permanece registrado */
export function deriveFromCpe(p: { attemptId: string; skillId: string; stepsCorrect: number; stepsTotal: number; occurredAt: Date }): DerivedEvidence | null {
  if (p.stepsTotal <= 0) return null;
  return {
    skillId: p.skillId,
    dimension: "C",
    value: (p.stepsCorrect / p.stepsTotal) * 100,
    difficulty: null,
    strength: 0.5,
    independent: false,
    sourceKind: "cpe",
    sourceId: p.attemptId,
    dedupeKey: `cpe:${p.attemptId}:C`,
    occurredAt: p.occurredAt,
  };
}

/** 5.6/2.10 — revisão de flashcard contribui para retenção (força reduzida: não comprova domínio completo) */
export const FLASHCARD_RATING_VALUE: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0.6, 3: 0.85, 4: 1 };
export function deriveFromFlashcard(p: { reviewId: string; skillId: string; rating: 1 | 2 | 3 | 4; occurredAt: Date; reps: number }): DerivedEvidence | null {
  if (p.reps < 1) return null; // primeiro contato com o cartão não é retenção
  return {
    skillId: p.skillId,
    dimension: "M",
    value: FLASHCARD_RATING_VALUE[p.rating],
    difficulty: null,
    strength: EVIDENCE_STRENGTH.revisaoFlashcard,
    independent: false,
    sourceKind: "flashcard",
    sourceId: p.reviewId,
    dedupeKey: `fc:${p.reviewId}:M`,
    occurredAt: p.occurredAt,
  };
}
