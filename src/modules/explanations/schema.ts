/** 7.4 — saída estruturada da avaliação de explicações ativas (conteúdo, não estilo). */
import { z } from "zod";

export const explanationEvaluationSchema = z.object({
  score: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  criteria: z.object({
    correctness: z.enum(["incorreta", "parcial", "correta"]),
    completeness: z.enum(["insuficiente", "parcial", "completa"]),
    relations: z.enum(["ausentes", "parciais", "presentes"]),
  }),
  justification: z.string().min(30),
  keyPointsHit: z.array(z.string()).max(8),
  misconceptions: z.array(z.string()).max(6),
  feedback: z.string().min(30),
  nextStep: z.string().min(10),
});
export type ExplanationEvaluation = z.infer<typeof explanationEvaluationSchema>;

export const SCORE_LABEL: Record<0 | 1 | 2 | 3, string> = { 0: "Insuficiente", 1: "Parcial", 2: "Adequada", 3: "Profunda" };
