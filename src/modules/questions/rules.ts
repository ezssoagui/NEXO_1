/**
 * Regras puras do banco de questões (2.4, 2.6, 2.12, 3.7, 5.5, 7.6).
 */
import { z } from "zod";
import { DIFFICULTY_CALIBRATION, type Difficulty, type DifficultySource } from "@/config/pedagogy";

/** cortes fixos de regras-v1.0.0, mantidos só para comparação histórica nos relatórios */
export const LEGACY_PARAM_B_THRESHOLDS = { media: 1.0, dificil: 2.0 } as const;

/**
 * 3.7 — critério D′ (regras-v1.1.0): parâmetros oficiais → três níveis simples, por área.
 * - sem b (item descartado da TRI) → média provisória "sem parâmetro";
 * - a < mínimo de discriminação → média provisória "baixa discriminação";
 * - senão, terços congelados de b da área.
 * Não estima nota TRI e não vira pontuação fixa.
 */
export function difficultyFromParams(p: { areaCode: string; a: number | null | undefined; b: number | null | undefined }): { difficulty: Difficulty; source: DifficultySource } {
  const cuts = DIFFICULTY_CALIBRATION.cutsByArea[p.areaCode];
  if (!cuts || p.b === null || p.b === undefined || !Number.isFinite(p.b)) return { difficulty: "media", source: "provisoria_sem_parametro" };
  if (p.a === null || p.a === undefined || !Number.isFinite(p.a) || p.a < DIFFICULTY_CALIBRATION.minDiscrimination) return { difficulty: "media", source: "provisoria_baixa_discriminacao" };
  const difficulty: Difficulty = p.b >= cuts.dificil ? "dificil" : p.b >= cuts.media ? "media" : "facil";
  return { difficulty, source: "oficial_param_b" };
}

export const DIFFICULTY_SOURCE_LABEL: Record<string, string> = {
  oficial_param_b: "Dificuldade estatística oficial (parâmetro b do Inep, terços por área)",
  pedagogica_provisoria: "Classificação pedagógica provisória",
  provisoria_baixa_discriminacao: "Provisória: o parâmetro oficial do item tem baixa discriminação",
  provisoria_sem_parametro: "Provisória: item sem parâmetro oficial (fora do cálculo da TRI pelo Inep)",
};

/** 2.6 — CPE somente em erro, questão média/difícil, Linguagens ou Humanas, quando pertinente */
export function cpeApplies(p: { areaCode: string; difficulty: Difficulty; isCorrect: boolean; cpeEnabled?: boolean }): boolean {
  if (p.isCorrect) return false;
  if (p.cpeEnabled === false) return false;
  if (p.areaCode !== "LC" && p.areaCode !== "CH") return false;
  return p.difficulty === "media" || p.difficulty === "dificil";
}

/** 2.7 — classificação de erro opcional apenas em Matemática e Natureza */
export function errorClassificationApplies(p: { areaCode: string; isCorrect: boolean }): boolean {
  return !p.isCorrect && (p.areaCode === "MT" || p.areaCode === "CN");
}

export const CPE_STEPS = [
  { id: "comando", title: "Comando", prompt: "O que exatamente a questão pede?" },
  { id: "prova", title: "Prova", prompt: "Qual trecho do texto ou do contexto sustenta a resposta correta?" },
  { id: "eliminacao", title: "Eliminação", prompt: "Por que a alternativa que você marcou é incompatível?" },
] as const;

export type Alternative = { letter: string; text: string; imageUrl?: string | null };
export const LETTERS = ["A", "B", "C", "D", "E"] as const;

/** 7.6 — checagens estruturais em código para gêmeas (antes da validação independente por IA) */
export const twinDraftSchema = z.object({
  stem: z.string().min(60),
  alternatives: z.array(z.object({ letter: z.enum(LETTERS), text: z.string().min(1) })).length(5),
  answerKey: z.enum(LETTERS),
  solution: z.string().min(80),
  difficulty: z.enum(["facil", "media", "dificil"]),
});
export type TwinDraft = z.infer<typeof twinDraftSchema>;

export function structuralTwinChecks(d: TwinDraft): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  const letters = d.alternatives.map((a) => a.letter).join("");
  if (letters !== "ABCDE") issues.push("alternativas devem estar em ordem A–E");
  const texts = d.alternatives.map((a) => a.text.trim().toLowerCase());
  if (new Set(texts).size !== texts.length) issues.push("alternativas duplicadas");
  if (/\b(oficial|enem \d{4}|inep)\b/i.test(d.stem)) issues.push("gêmea não pode se apresentar como questão oficial");
  if (/\btri\b/i.test(d.stem + d.solution)) issues.push("não usar nota TRI");
  return { ok: issues.length === 0, issues };
}

export const twinValidationSchema = z.object({
  valid: z.boolean(),
  uniqueAnswer: z.boolean(),
  answerKeyAgrees: z.boolean(),
  independentAnswer: z.enum(LETTERS),
  equivalence: z.object({ content: z.boolean(), skill: z.boolean(), reasoning: z.boolean() }),
  solutionCorrect: z.boolean(),
  issues: z.array(z.string()),
});
export type TwinValidation = z.infer<typeof twinValidationSchema>;

/** aprovação exige estrutura + validação independente concordante em todos os critérios (5.5) */
export function twinApproved(structural: { ok: boolean }, v: TwinValidation, draft: TwinDraft): boolean {
  return (
    structural.ok && v.valid && v.uniqueAnswer && v.answerKeyAgrees && v.independentAnswer === draft.answerKey &&
    v.equivalence.content && v.equivalence.skill && v.equivalence.reasoning && v.solutionCorrect
  );
}

/** 2.12 — ordem obrigatória de busca para confirmar transferência */
export type EquivalentSource = { kind: "oficial"; id: string } | { kind: "gemea"; id: string } | { kind: "gerar" } | { kind: "nenhuma"; reason: string };
export function equivalentSearchOrder(p: {
  officialUnseen: string[];
  approvedTwinsUnseen: string[];
  generationAllowed: boolean;
}): EquivalentSource {
  if (p.officialUnseen.length) return { kind: "oficial", id: p.officialUnseen[0] };
  if (p.approvedTwinsUnseen.length) return { kind: "gemea", id: p.approvedTwinsUnseen[0] };
  if (p.generationAllowed) return { kind: "gerar" };
  return { kind: "nenhuma", reason: "Sem item oficial ou gêmea validada; geração indisponível no orçamento atual." };
}
