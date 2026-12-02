/**
 * Parâmetros pedagógicos versionados (Documento Mestre, etapas 2, 4, 8, 9 e 15).
 * Valores marcados como experimentais NÃO são resultados de testes: devem ser
 * calibrados no piloto (2.15, 8.10). Agentes não podem alterá-los sem decisão dos sócios (15.14).
 * Toda evidência e todo cálculo de domínio registram RULES_VERSION para auditoria/reprocessamento.
 */
/**
 * Histórico:
 * - regras-v1.0.0 — versão inicial.
 * - regras-v1.1.0 (2026-12-02, aprovada pelos sócios) — dificuldade oficial pelo critério D′
 *   (DIFFICULTY_CALIBRATION). Pesos, limites e mínimos do motor inalterados.
 *   Motivação, impacto e testes: docs/relatorios/PESQUISA_CALIBRACAO_DIFICULDADE.md.
 */
export const RULES_VERSION = "regras-v1.1.0";

export type Relevance = "baixa" | "media" | "alta";
export type Difficulty = "facil" | "media" | "dificil";
export type Dimension = "R" | "C" | "T" | "M";
export type MasteryState = "nao_avaliado" | "em_aprendizagem" | "provisorio" | "consolidado";
export type Category = "aprender" | "melhorar" | "aprofundar" | "revisar";

/** 8.2 — índice ponderado aprovado: D = 0,50R + 0,25C + 0,15T + 0,10M */
export const MASTERY_WEIGHTS: Record<Dimension, number> = { R: 0.5, C: 0.25, T: 0.15, M: 0.1 };

/** 8.2 — limites experimentais de estado (sujeitos a calibração e mínimos de evidência) */
export const MASTERY_THRESHOLDS = { provisorio: 70, consolidado: 85 } as const;

/** 8.3 — resolução ponderada por dificuldade */
export const DIFFICULTY_WEIGHTS: Record<Difficulty, number> = { facil: 0.5, media: 0.35, dificil: 0.15 };

/**
 * 3.7 — Calibração da dificuldade oficial, critério D′ (aprovado em 2026-12-02; experimental).
 * - Fonte: NU_PARAM_A/B dos microdados do ENEM 2009–2023 (ITENS_PROVA, Inep).
 * - Cortes: terços de b por área (escalas TRI das áreas são independentes; dentro da área, as
 *   edições são equalizadas na escala de referência de 2009 — Inep, Procedimentos de análise, 2021),
 *   calculados entre os 2.606 itens confirmados com a ≥ 0,65 e CONGELADOS (não recalcular a cada ano).
 * - a < 0,65 (abaixo de "moderada" em Baker, 2001, Tab. 2-4): b instável → média provisória.
 * - Faixa = dificuldade estatística para a população do ENEM; não é complexidade cognitiva
 *   e não é nota TRI (proibida no produto).
 */
export const DIFFICULTY_CALIBRATION = {
  version: "dificuldade-d-linha-v1",
  minDiscrimination: 0.65,
  /** b ≥ media → média; b ≥ dificil → difícil; abaixo de media → fácil */
  cutsByArea: {
    LC: { media: 0.48, dificil: 1.059 },
    CH: { media: 0.776, dificil: 1.381 },
    CN: { media: 1.107, dificil: 1.705 },
    MT: { media: 1.558, dificil: 2.274 },
  } as Record<string, { media: number; dificil: number }>,
} as const;

/** origem da dificuldade registrada em questions.difficulty_source */
export type DifficultySource = "oficial_param_b" | "pedagogica_provisoria" | "provisoria_baixa_discriminacao" | "provisoria_sem_parametro";

/** 8.4 — mínimos experimentais de evidência por relevância (não são cotas de sessão) */
export const MIN_EVIDENCE: Record<Relevance, { total: number; facil: number; media: number; dificil: number }> = {
  baixa: { total: 5, facil: 3, media: 1, dificil: 1 },
  media: { total: 10, facil: 5, media: 3, dificil: 2 },
  alta: { total: 15, facil: 8, media: 4, dificil: 3 },
};

/**
 * Regra técnica de elegibilidade (proposta 8.2, a fechar nos testes do motor):
 * - "provisório" exige ao menos 60% do mínimo de resolução e evidência de compreensão OU transferência;
 * - "consolidado" exige o mínimo completo de resolução, compreensão e transferência, e retenção posterior.
 * Dimensões sem evidência têm peso redistribuído proporcionalmente, mas nunca permitem consolidar.
 */
export const ELIGIBILITY = {
  provisorioResolutionShare: 0.6,
  minConceptualForC: 1,
  minTransferForT: 2,
  minRetentionForM: 1,
  minRetentionGapDays: 7,
} as const;

/** 8.5 — peso temporal aplicado na interpretação de evidências; nunca reduz domínio por inatividade */
export const TEMPORAL_WEIGHTS: Array<{ maxDays: number; weight: number }> = [
  { maxDays: 15, weight: 1 },
  { maxDays: 30, weight: 0.75 },
  { maxDays: 60, weight: 0.5 },
  { maxDays: Number.POSITIVE_INFINITY, weight: 0.25 },
];

/** 2.14 — força relativa da evidência: atividade assistida/repetida vale menos que aplicação inédita */
export const EVIDENCE_STRENGTH = { independenteInedita: 1, repeticaoMesmoItem: 0.35, assistida: 0.5, revisaoFlashcard: 0.6 } as const;

/** 7.4 — rubrica das explicações ativas (0–3) convertida para a dimensão C (0–100) */
export const EXPLANATION_SCORE_TO_C: Record<0 | 1 | 2 | 3, number> = { 0: 0, 1: 40, 2: 75, 3: 100 };

/** 15.5 — pesos técnicos experimentais de prioridade */
export const PRIORITY_WEIGHTS = { dificuldade: 0.3, relevancia: 0.25, revisao: 0.2, cobertura: 0.15, conexoes: 0.1 } as const;

export const RELEVANCE_SCORE: Record<Relevance, number> = { baixa: 0.35, media: 0.65, alta: 1 };

/** 4.5 — matriz experimental de questões por sessão (dificuldade individual × relevância) */
export type IndividualDifficulty = "muito_alta" | "alta" | "moderada" | "pontual" | "manutencao";
export const SESSION_QUESTION_MATRIX: Record<IndividualDifficulty, Record<Relevance, number>> = {
  muito_alta: { baixa: 5, media: 10, alta: 15 },
  alta: { baixa: 4, media: 7, alta: 12 },
  moderada: { baixa: 3, media: 5, alta: 10 },
  pontual: { baixa: 2, media: 4, alta: 6 },
  manutencao: { baixa: 1, media: 2, alta: 3 },
};
/** baterias grandes são divididas (4.5) */
export const MAX_QUESTIONS_PER_SESSION = 10;

/** 4.10 / 2.11 — janelas de reta final (referências a calibrar) */
export const FINAL_STRETCH_WINDOWS = { far: 90, near: 30, eve: 7 } as const;

/** 9.2 — XP por atividade concluída, independentemente de acerto */
export const XP_VALUES = {
  questao: 5,
  flashcard: 2,
  microaula: 10,
  aula: 20,
  explicacao_ativa: 10,
  exercicio_discursivo: 10,
  reescrita: 10,
  redacao_completa: 30,
} as const;
export type XpActivity = keyof typeof XP_VALUES;

/** 9.3 — 500 XP por nível; classe a cada 5 níveis. Convenção: nível 1 = [0, 500) XP. */
export const XP_PER_LEVEL = 500;
export const CLASSES = [
  { name: "Bronze", fromLevel: 1 },
  { name: "Prata", fromLevel: 6 },
  { name: "Ouro", fromLevel: 11 },
  { name: "Platina", fromLevel: 16 },
  { name: "Diamante", fromLevel: 21 },
  { name: "Mestre", fromLevel: 26 },
  { name: "Lendário", fromLevel: 31 },
] as const;

/** 2.7 — classificação opcional de erros em Matemática e Natureza */
export const ERROR_TYPES = [
  { id: "lacuna", label: "Lacuna de conhecimento" },
  { id: "conceitual", label: "Erro conceitual" },
  { id: "interpretativa", label: "Interpretação do texto" },
  { id: "aplicacao", label: "Aplicação" },
  { id: "procedimental", label: "Procedimento / cálculo" },
  { id: "atencao", label: "Atenção" },
  { id: "nao_sei", label: "Não sei" },
] as const;
export type ErrorType = (typeof ERROR_TYPES)[number]["id"];

/** 2.8 — padrão relevante de erro que justifica sugerir sessão de recuperação */
export const RECOVERY_PATTERN = { windowAttempts: 10, minErrors: 5 } as const;

/** 4.11 — formato oficial do ENEM */
export const ENEM_FORMAT = {
  day1: { questions: 90, minutes: 330, areas: ["LC", "CH"], essay: true },
  day2: { questions: 90, minutes: 300, areas: ["CN", "MT"], essay: false },
  perArea: 45,
  diagnosticQuestions: 180,
} as const;

/** 6.1 — redação */
export const ESSAY = { competencyMax: 200, step: 40, totalMax: 1000, maxLines: 30, minLinesForZero: 7, charsPerLine: 80 } as const;

/** 7.4 — tamanho máximo da explicação ativa (texto digitado) */
export const EXPLANATION_MAX_CHARS = 1200;
