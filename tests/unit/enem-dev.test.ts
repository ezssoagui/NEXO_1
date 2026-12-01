import { describe, expect, it } from "vitest";
import { areaFromPosition, extractImages, mapEnemDevQuestion, type EnemDevQuestion } from "@/modules/questions/enem-dev";

const base: EnemDevQuestion = {
  index: 140, year: 2023, discipline: "matematica", language: null, context: "Um reservatório tem **5 m** de altura.", files: [],
  correctAlternative: "C", alternativesIntroduction: "A capacidade, em litros, é",
  alternatives: ["A", "B", "C", "D", "E"].map((l) => ({ letter: l, text: `alt ${l}`, file: null, isCorrect: l === "C" })),
};

describe("importação enem.dev (3.8, 15.4)", () => {
  it("área pela ordem oficial do caderno (até 2016 e a partir de 2017)", () => {
    expect(areaFromPosition(2023, 1)).toEqual({ areaCode: "LC", day: 1 });
    expect(areaFromPosition(2023, 91)).toEqual({ areaCode: "CN", day: 2 });
    expect(areaFromPosition(2015, 1)).toEqual({ areaCode: "CH", day: 1 });
    expect(areaFromPosition(2015, 91)).toEqual({ areaCode: "LC", day: 2 });
    expect(areaFromPosition(2015, 180)).toEqual({ areaCode: "MT", day: 2 });
    expect(areaFromPosition(2009, 1)).toEqual({ areaCode: "CN", day: 1 });
    expect(areaFromPosition(2009, 46)).toEqual({ areaCode: "CH", day: 1 });
  });
  it("rótulo errado da fonte é corrigido pela posição e sinalizado", () => {
    const m = mapEnemDevQuestion({ ...base, index: 30, discipline: "ciencias-humanas" });
    expect(m.areaCode).toBe("LC");
    expect(m.labelDisagreement).toBe(true);
  });
  it("texto-base vira enunciado e a introdução vira comando", () => {
    const m = mapEnemDevQuestion(base);
    expect(m.stem).toContain("reservatório");
    expect(m.command).toBe("A capacidade, em litros, é");
    expect(m.answerKey).toBe("C");
    expect(m.needsVisualCheck).toBe(false);
    expect(m.checksumKey).toBe("enemdev:2023:140:-");
  });
  it("imagens separadas do texto; imagem quebrada exige conferência visual", () => {
    const e = extractImages("Texto ![](https://enem.dev/a.png) fim ![](https://enem.dev/broken-image.svg)");
    expect(e.images).toEqual([{ key: "https://enem.dev/a.png", alt: "Imagem da questão" }]);
    expect(e.broken).toBe(1);
    expect(mapEnemDevQuestion({ ...base, context: "![](https://enem.dev/broken-image.svg)" }).needsVisualCheck).toBe(true);
  });
  it("sem gabarito é tratado como anulado, nunca inferido", () => {
    const m = mapEnemDevQuestion({ ...base, correctAlternative: null });
    expect(m.annulled).toBe(true);
    expect(m.answerKey).toBeNull();
  });
  it("LEM recebe idioma e chave própria", () => {
    const m = mapEnemDevQuestion({ ...base, index: 3, language: "ingles" });
    expect(m.language).toBe("ingles");
    expect(m.checksumKey).toBe("enemdev:2023:3:ingles");
  });
});
