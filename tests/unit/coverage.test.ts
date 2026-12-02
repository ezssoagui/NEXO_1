import { describe, expect, it } from "vitest";
import { resolutionDeficit } from "@/modules/questions/coverage";
import { meetsResolutionMinimum } from "@/modules/mastery/calc";

describe("déficit de questões por habilidade (mínimos 8.2 inalterados)", () => {
  it("sem questões: alta exige 15 (3 difíceis, 4 médias, 8 fáceis)", () => {
    expect(resolutionDeficit({ facil: 0, media: 0, dificil: 0 }, "alta")).toEqual({ dificil: 3, media: 4, facil: 8, total: 15 });
  });
  it("substituição ascendente: difíceis excedentes cobrem médias e fáceis", () => {
    expect(resolutionDeficit({ facil: 0, media: 0, dificil: 10 }, "media")).toEqual({ dificil: 0, media: 0, facil: 0, total: 0 });
  });
  it("só falta difícil: muitas fáceis não compensam", () => {
    expect(resolutionDeficit({ facil: 20, media: 5, dificil: 0 }, "baixa")).toEqual({ dificil: 1, media: 0, facil: 0, total: 1 });
  });
  it("provisório usa 60% dos mínimos (arredondado para cima)", () => {
    expect(resolutionDeficit({ facil: 0, media: 0, dificil: 0 }, "alta", 0.6)).toEqual({ dificil: 2, media: 3, facil: 4, total: 9 });
  });
  it("completar o déficit sempre satisfaz o mínimo do motor", () => {
    for (const have of [{ facil: 3, media: 1, dificil: 0 }, { facil: 0, media: 6, dificil: 1 }, { facil: 2, media: 2, dificil: 2 }]) {
      for (const rel of ["baixa", "media", "alta"] as const) {
        const d = resolutionDeficit(have, rel);
        expect(meetsResolutionMinimum({ facil: have.facil + d.facil, media: have.media + d.media, dificil: have.dificil + d.dificil }, rel)).toBe(true);
      }
    }
  });
});
