/**
 * Motor de revisões curriculares, distinto do FSRS (2.10, 2.11, 15.7).
 * Agenda por evidência de retenção e relevância; atividade livre pode satisfazer revisão;
 * não há cronograma obrigatório nem punição por inatividade.
 */
import type { MasteryState, Relevance } from "@/config/pedagogy";
import { examProximityBoost, REVIEW_INTERVAL_DAYS } from "@/modules/adaptive-engine/engine";

export type Horizon = "curto" | "medio" | "longo";

export function nextReview(p: { state: MasteryState; relevance: Relevance; lastEvidenceAt: Date; daysToExam: number | null; lastRetentionOk: boolean | null }) {
  if (p.state === "nao_avaliado") return null;
  let days = REVIEW_INTERVAL_DAYS[p.state];
  if (p.relevance === "alta") days *= 0.8;
  if (p.relevance === "baixa") days *= 1.25;
  if (p.lastRetentionOk === false) days *= 0.5; // perda de retenção demonstrada → revisão antes (15.12)
  days *= 1 - 0.5 * examProximityBoost(p.daysToExam); // reta final aumenta gradualmente a prioridade (2.11)
  days = Math.max(1, Math.round(days));
  const horizon: Horizon = days <= 5 ? "curto" : days <= 15 ? "medio" : "longo";
  const reason =
    p.lastRetentionOk === false ? "Retenção abaixo do esperado na última verificação" :
    p.state === "consolidado" ? "Manutenção de habilidade consolidada" :
    p.state === "provisorio" ? "Confirmar retenção do domínio provisório" : "Recuperação ativa do conteúdo em aprendizagem";
  return { dueAt: new Date(p.lastEvidenceAt.getTime() + days * 86_400_000), horizon, reason, days };
}

/** evidência independente (item inédito, transferência, retenção ou flashcard) satisfaz revisão pendente (5.10) */
export function satisfiesReview(e: { dimension: string; independent: boolean; sourceKind: string; occurredAt: Date }, dueAt: Date): boolean {
  const windowStart = dueAt.getTime() - 2 * 86_400_000;
  if (e.occurredAt.getTime() < windowStart) return false;
  return e.independent || e.dimension === "M" || e.sourceKind === "flashcard";
}
