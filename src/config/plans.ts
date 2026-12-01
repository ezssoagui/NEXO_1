/**
 * Planos e franquias (11.4, 11.5, 6.10, 7.9, 15.9). Limites finais vigentes:
 * explicações 1/5/15 por dia; redações 1/6/12, reescritas 3/20/60, discursivos 5/30/90 por mês.
 * As franquias antigas (2/10/30 e 4 redações no Plus) foram REVOGADAS (A.1).
 * Valores configuráveis pela administração (app_config) e versionados; preços continuam em aberto (11.10).
 */
export const PLANS_VERSION = "planos-v1.0.0";

export type PlanId = "gratuito" | "plus" | "pro";
export type QuotaResource =
  | "questoes_oficiais"
  | "sessoes_adaptativas"
  | "flashcards"
  | "explicacoes_ativas"
  | "redacoes_completas"
  | "reescritas"
  | "exercicios_discursivos"
  | "simulados";

export type QuotaPeriod = "dia" | "mes";
export type QuotaRule = { limit: number | null; period: QuotaPeriod };

export const QUOTA_PERIOD: Record<QuotaResource, QuotaPeriod> = {
  questoes_oficiais: "dia",
  sessoes_adaptativas: "dia",
  flashcards: "dia",
  explicacoes_ativas: "dia",
  redacoes_completas: "mes",
  reescritas: "mes",
  exercicios_discursivos: "mes",
  simulados: "mes",
};

/** null = ilimitado para uso legítimo (13.8: não é acesso automatizado irrestrito) */
export const PLAN_LIMITS: Record<PlanId, Record<QuotaResource, number | null>> = {
  gratuito: {
    questoes_oficiais: 20,
    sessoes_adaptativas: 2,
    flashcards: 20,
    explicacoes_ativas: 1,
    redacoes_completas: 1,
    reescritas: 3,
    exercicios_discursivos: 5,
    simulados: 1,
  },
  plus: {
    questoes_oficiais: null,
    sessoes_adaptativas: null,
    flashcards: null,
    explicacoes_ativas: 5,
    redacoes_completas: 6,
    reescritas: 20,
    exercicios_discursivos: 30,
    simulados: null,
  },
  pro: {
    questoes_oficiais: null,
    sessoes_adaptativas: null,
    flashcards: null,
    explicacoes_ativas: 15,
    redacoes_completas: 12,
    reescritas: 60,
    exercicios_discursivos: 90,
    simulados: null,
  },
};

/** Recursos de IA: falha técnica/resultado inválido nunca consome franquia (5.4, 6.10, 7.8) */
export const AI_RESOURCES: QuotaResource[] = ["explicacoes_ativas", "redacoes_completas", "reescritas", "exercicios_discursivos"];

export const PLAN_INFO: Record<PlanId, { name: string; lessons: "limitado" | "completo"; tagline: string }> = {
  gratuito: { name: "Gratuito", lessons: "limitado", tagline: "Conheça a metodologia, sem prazo de expiração." },
  plus: { name: "Plus", lessons: "completo", tagline: "Estudo completo com volume de IA moderado." },
  pro: { name: "Pro", lessons: "completo", tagline: "Mesma metodologia, volume de IA significativamente maior." },
};

/** Recursos sempre completos em todos os planos (11.5) */
export const ALWAYS_FULL = ["Repertórios", "Mapa e indicadores", "Gamificação e ranking"] as const;

export const QUOTA_LABEL: Record<QuotaResource, string> = {
  questoes_oficiais: "Questões oficiais",
  sessoes_adaptativas: "Sessões adaptativas",
  flashcards: "Flashcards",
  explicacoes_ativas: "Explicações ativas (IA)",
  redacoes_completas: "Redações completas",
  reescritas: "Reescritas",
  exercicios_discursivos: "Exercícios discursivos",
  simulados: "Simulados",
};

/** 13.7 — tolerância de pagamento recusado antes de retornar ao Gratuito */
export const PAYMENT_GRACE_DAYS = 3;
/** CDC art. 49 — direito de arrependimento */
export const WITHDRAWAL_DAYS = 7;

/** 12.7 — alertas de orçamento de IA */
export const AI_BUDGET_ALERTS = [0.7, 0.9, 1.0] as const;

/** Preços: cenários ilustrativos, NÃO aprovados (11.10). Null até decisão dos sócios. */
export const PRICES_CENTS: Record<Exclude<PlanId, "gratuito">, { mensal: number | null; anual: number | null }> = {
  plus: { mensal: null, anual: null },
  pro: { mensal: null, anual: null },
};
