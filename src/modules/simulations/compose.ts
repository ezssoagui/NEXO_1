/**
 * Composição de simulados personalizados (5.9): somente questões oficiais de diferentes edições,
 * distribuição representativa de áreas e dificuldades, priorizando itens não vistos. Sem IA.
 */
import type { Difficulty } from "@/config/pedagogy";

export type Candidate = { id: string; areaCode: string; difficulty: Difficulty; year: number; seen: boolean; language: string | null };
export const DIFFICULTY_MIX: Record<Difficulty, number> = { facil: 0.3, media: 0.45, dificil: 0.25 };

export function composeExam(candidates: Candidate[], p: { areas: string[]; perArea: number; language: string | null }): { ids: string[]; shortfall: Record<string, number> } {
  const ids: string[] = [];
  const shortfall: Record<string, number> = {};
  for (const area of p.areas) {
    const pool = candidates.filter((c) => c.areaCode === area && (c.language === null || c.language === p.language));
    const picked: Candidate[] = [];
    for (const diff of ["facil", "media", "dificil"] as Difficulty[]) {
      const want = Math.round(p.perArea * DIFFICULTY_MIX[diff]);
      const byDiff = pool.filter((c) => c.difficulty === diff && !picked.includes(c));
      picked.push(...spreadByYear(byDiff, want));
    }
    if (picked.length < p.perArea) picked.push(...spreadByYear(pool.filter((c) => !picked.includes(c)), p.perArea - picked.length));
    const final = picked.slice(0, p.perArea);
    if (final.length < p.perArea) shortfall[area] = p.perArea - final.length;
    ids.push(...final.map((c) => c.id));
  }
  return { ids, shortfall };
}

/** não vistos primeiro, alternando edições para diversidade; ordem determinística */
function spreadByYear(pool: Candidate[], n: number): Candidate[] {
  const sorted = [...pool].sort((a, b) => Number(a.seen) - Number(b.seen) || b.year - a.year || a.id.localeCompare(b.id));
  const byYear = new Map<number, Candidate[]>();
  for (const c of sorted) byYear.set(c.year, [...(byYear.get(c.year) ?? []), c]);
  const out: Candidate[] = [];
  const queues = [...byYear.values()];
  while (out.length < n && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.shift();
      if (next) out.push(next);
      if (out.length >= n) break;
    }
  }
  return out;
}

/** 8.8 — resultado: acertos/total/percentual por área e geral; nenhuma estimativa TRI */
export function examResult(items: Array<{ questionId: string; areaCode: string; answerKey: string; annulled: boolean }>, answers: Record<string, { selected?: string | null }>) {
  const byArea: Record<string, { correct: number; total: number; answered: number; pct: number }> = {};
  let correct = 0;
  let total = 0;
  for (const it of items) {
    if (it.annulled) continue;
    const a = (byArea[it.areaCode] ??= { correct: 0, total: 0, answered: 0, pct: 0 });
    const sel = answers[it.questionId]?.selected ?? null;
    a.total += 1;
    total += 1;
    if (sel) a.answered += 1;
    if (sel && sel === it.answerKey) {
      a.correct += 1;
      correct += 1;
    }
  }
  for (const a of Object.values(byArea)) a.pct = a.total ? Math.round((a.correct / a.total) * 1000) / 10 : 0;
  return { correct, total, pct: total ? Math.round((correct / total) * 1000) / 10 : 0, byArea, triEstimate: null as null };
}
