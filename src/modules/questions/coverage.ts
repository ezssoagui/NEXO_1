/**
 * Cobertura do acervo por habilidade — regras puras (sem banco), usadas na análise de lacunas.
 * Não alteram os mínimos do motor (8.2): apenas medem quanto falta para cumpri-los.
 */
import { MIN_EVIDENCE, type Difficulty, type Relevance } from "@/config/pedagogy";

export type Bands = Record<Difficulty, number>;

/**
 * Menor número de questões novas (e sua composição) para cumprir os mínimos de resolução,
 * com substituição ascendente (difícil cumpre média e fácil; média cumpre fácil), como em meetsResolutionMinimum.
 */
export function resolutionDeficit(have: Bands, relevance: Relevance, share = 1): Bands & { total: number } {
  const min = MIN_EVIDENCE[relevance];
  const need = (n: number) => Math.ceil(n * share);
  const dificil = Math.max(0, need(min.dificil) - have.dificil);
  const media = Math.max(0, need(min.dificil + min.media) - (have.dificil + dificil + have.media));
  const facil = Math.max(0, need(min.total) - (have.dificil + dificil + have.media + media + have.facil));
  return { dificil, media, facil, total: dificil + media + facil };
}
