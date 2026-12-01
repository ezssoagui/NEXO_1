/**
 * Validação estrutural das saídas de IA da redação (6.1, 7.5, 7.8, 15.8) e pré-checagens em código.
 * Saída inválida não altera aprendizagem nem consome franquia.
 */
import { z } from "zod";
import { ESSAY } from "@/config/pedagogy";
import { ZERO_REASONS, DISCREPANCY } from "./rubric";

const score40 = z.number().int().refine((n) => n >= 0 && n <= ESSAY.competencyMax && n % ESSAY.step === 0, "nota deve ser 0–200 em passos de 40");

export const competencySchema = z.object({
  n: z.number().int().min(1).max(5),
  score: score40,
  justification: z.string().min(40),
  quotes: z.array(z.string().min(3)).min(1).max(6),
  strengths: z.array(z.string()).max(6),
  issues: z.array(z.string()).max(8),
  improvements: z.array(z.string()).min(1).max(6),
});

export const essayEvaluationSchema = z.object({
  zero: z.object({ isZero: z.boolean(), reason: z.enum(Object.keys(ZERO_REASONS) as [keyof typeof ZERO_REASONS, ...Array<keyof typeof ZERO_REASONS>]).nullable() }),
  competencies: z.array(competencySchema).length(5),
  summary: z.string().min(20),
});
export type EssayEvaluation = z.infer<typeof essayEvaluationSchema>;

export const partialEvaluationSchema = z.object({
  competency: z.number().int().min(1).max(5),
  quotes: z.array(z.string().min(3)).min(1).max(6),
  progress: z.enum(["melhorou", "manteve", "piorou"]),
  feedback: z.string().min(30),
  improvements: z.array(z.string()).min(1).max(5),
});
export type PartialEvaluation = z.infer<typeof partialEvaluationSchema>;

export const exerciseFeedbackSchema = z.object({
  adequacy: z.enum(["insuficiente", "parcial", "adequada", "excelente"]),
  feedback: z.string().min(30),
  quotes: z.array(z.string()).max(5),
  improvements: z.array(z.string()).min(1).max(5),
});
export type ExerciseFeedback = z.infer<typeof exerciseFeedbackSchema>;

export function normalize(s: string): string {
  return s.normalize("NFKC").replace(/[“”"«»]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
}

/** citações devem ser trechos do próprio texto do estudante (não inventar referências, 15.8) */
export function quotesInText(quotes: string[], text: string): { ok: boolean; missing: string[] } {
  const t = normalize(text);
  const missing = quotes.filter((q) => {
    const nq = normalize(q).replace(/^\.\.\.|\.\.\.$/g, "").replace(/^"|"$/g, "").trim();
    return nq.length > 0 && !t.includes(nq);
  });
  return { ok: missing.length === 0, missing };
}

export type SemanticCheck = { valid: boolean; errors: string[]; total: number | null };

export function checkEvaluation(ev: EssayEvaluation, text: string): SemanticCheck {
  const errors: string[] = [];
  const ns = ev.competencies.map((c) => c.n).sort();
  if (ns.join(",") !== "1,2,3,4,5") errors.push("competências devem ser exatamente C1–C5");
  if (ev.zero.isZero) {
    if (!ev.zero.reason) errors.push("nota zero exige motivo oficial");
    if (ev.competencies.some((c) => c.score !== 0)) errors.push("redação anulada deve ter todas as competências em 0");
  }
  for (const c of ev.competencies) {
    const q = quotesInText(c.quotes, text);
    if (!q.ok) errors.push(`C${c.n}: citação não encontrada no texto (${q.missing.slice(0, 2).join(" | ")})`);
  }
  const total = ev.competencies.reduce((s, c) => s + c.score, 0);
  return { valid: errors.length === 0, errors, total: errors.length ? null : total };
}

/** estimativa de linhas da folha digital (cerca de 80 caracteres por linha) */
export function estimateLines(text: string, charsPerLine: number = ESSAY.charsPerLine): number {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .filter((p) => p.trim().length > 0)
    .reduce((sum, p) => sum + Math.max(1, Math.ceil(p.trim().length / charsPerLine)), 0);
}

/** pré-checagens determinísticas: evitam chamada de IA quando a regra oficial já decide (sem custo, sem franquia) */
export function precheck(text: string): { block: string | null; zero: keyof typeof ZERO_REASONS | null; lines: number } {
  const lines = estimateLines(text);
  if (!text.trim()) return { block: null, zero: "em_branco", lines };
  if (lines > ESSAY.maxLines) return { block: `O texto ultrapassa o limite de ${ESSAY.maxLines} linhas da folha oficial.`, zero: null, lines };
  if (lines <= ESSAY.minLinesForZero) return { block: null, zero: "texto_insuficiente", lines };
  return { block: null, zero: null, lines };
}

/** concordância IA × humano pelo critério de discrepância do Inep (benchmark, 6.3/15.12) */
export function discrepancy(ai: number[], human: number[]): { discrepant: boolean; totalDiff: number; maxCompDiff: number } {
  const totalDiff = Math.abs(ai.reduce((a, b) => a + b, 0) - human.reduce((a, b) => a + b, 0));
  const maxCompDiff = Math.max(...ai.map((v, i) => Math.abs(v - (human[i] ?? 0))));
  return { discrepant: totalDiff > DISCREPANCY.total || maxCompDiff > DISCREPANCY.competency, totalDiff, maxCompDiff };
}
