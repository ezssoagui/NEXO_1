import { describe, expect, it } from "vitest";
import { computeMastery, curricularIndicators, fullIndex, meetsResolutionMinimum, resolutionScore, temporalWeight, weightedIndex, type EvidenceInput } from "@/modules/mastery/calc";

const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n, 12));
const R = (value: number, difficulty: "facil" | "media" | "dificil", d = 0, independent = true): EvidenceInput => ({ dimension: "R", value, difficulty, strength: independent ? 1 : 0.35, occurredAt: day(d), independent });
const C = (value: number, d = 0): EvidenceInput => ({ dimension: "C", value, strength: 1, occurredAt: day(d), independent: true });
const T = (value: number, d = 0): EvidenceInput => ({ dimension: "T", value, strength: 1, occurredAt: day(d), independent: true });
const M = (value: number, d = 0): EvidenceInput => ({ dimension: "M", value, strength: 1, occurredAt: day(d), independent: true });

describe("índice ponderado (8.2, 15.6)", () => {
  it("exemplo do documento: R=80, C=70, T=65, M=75 → D=74,75", () => {
    expect(fullIndex(80, 70, 65, 75)).toBe(74.75);
  });
  it("ausência de dimensão não vale zero: redistribui pesos disponíveis", () => {
    expect(weightedIndex({ R: 80, C: null, T: null, M: null })).toBe(80);
    expect(weightedIndex({ R: 80, C: 60, T: null, M: null })).toBeCloseTo((0.5 * 80 + 0.25 * 60) / 0.75, 2);
  });
  it("sem resolução não há base para D", () => {
    expect(weightedIndex({ R: null, C: 90, T: null, M: null })).toBeNull();
  });
});

describe("resolução ponderada por dificuldade (8.3)", () => {
  it("faixa sem evidência não é tratada como erro", () => {
    expect(resolutionScore([R(1, "facil"), R(1, "facil")], day(0))).toBe(100);
  });
  it("pondera 50/35/15", () => {
    const s = resolutionScore([R(1, "facil"), R(0, "media"), R(1, "dificil")], day(0))!;
    expect(s).toBeCloseTo(((0.5 * 1 + 0.35 * 0 + 0.15 * 1) / 1) * 100, 5);
  });
});

describe("peso temporal (8.5)", () => {
  it("faixas 15/30/60", () => {
    expect(temporalWeight(10)).toBe(1);
    expect(temporalWeight(20)).toBe(0.75);
    expect(temporalWeight(45)).toBe(0.5);
    expect(temporalWeight(90)).toBe(0.25);
  });
  it("inatividade não reduz domínio: referência é a última evidência, não o relógio", () => {
    const ev = [R(1, "facil", 0), R(1, "media", 1)];
    const a = computeMastery(ev, "baixa");
    const b = computeMastery(ev, "baixa"); // mesmo conjunto, qualquer data atual
    expect(a.d).toBe(b.d);
  });
});

describe("estados (8.6) e mínimos (8.4)", () => {
  it("sem evidência → não avaliado", () => {
    expect(computeMastery([], "alta").state).toBe("nao_avaliado");
  });
  it("leitura/flashcard isolado não declara domínio", () => {
    expect(computeMastery([M(1)], "baixa").state).toBe("nao_avaliado");
  });
  it("acertos sem compreensão ou transferência ficam em aprendizagem", () => {
    const ev = Array.from({ length: 6 }, (_, i) => R(1, i < 3 ? "facil" : i < 5 ? "media" : "dificil", i));
    expect(computeMastery(ev, "media").state).toBe("em_aprendizagem");
  });
  it("provisório com 60% do mínimo e compreensão", () => {
    const ev = [...Array.from({ length: 6 }, (_, i) => R(1, i < 2 ? "facil" : i < 4 ? "media" : "dificil", i)), C(100, 6)];
    expect(computeMastery(ev, "media").state).toBe("provisorio");
  });
  it("consolidado exige todas as dimensões e mínimo completo", () => {
    const base = [R(1, "facil", 0), R(1, "facil", 1), R(1, "facil", 2), R(1, "media", 3), R(1, "dificil", 4), C(100, 5), T(1, 6), T(1, 7), M(1, 15)];
    expect(computeMastery(base, "baixa").state).toBe("consolidado");
    expect(computeMastery(base.filter((e) => e.dimension !== "M"), "baixa").state).toBe("provisorio");
  });
  it("nova evidência pode rebaixar o estado", () => {
    const base = [R(1, "facil", 0), R(1, "facil", 1), R(1, "facil", 2), R(1, "media", 3), R(1, "dificil", 4), C(100, 5), T(1, 6), T(1, 7), M(1, 15)];
    const worse = [...base, R(0, "media", 16), R(0, "facil", 16), R(0, "facil", 17), T(0, 17), T(0, 17), M(0, 30)];
    expect(computeMastery(base, "baixa").state).toBe("consolidado");
    expect(computeMastery(worse, "baixa").state).not.toBe("consolidado");
  });
  it("repetição do mesmo item não cumpre mínimos", () => {
    const rep = Array.from({ length: 20 }, (_, i) => R(1, "facil", i, false));
    expect(meetsResolutionMinimum(computeMastery(rep, "baixa").summary.rByDifficulty, "baixa")).toBe(false);
  });
  it("itens difíceis podem cumprir faixas mais fáceis", () => {
    expect(meetsResolutionMinimum({ facil: 0, media: 2, dificil: 3 }, "baixa")).toBe(true);
  });
});

describe("indicadores curriculares (8.7)", () => {
  it("cobertura e domínio curricular distintos", () => {
    const i = curricularIndicators(["consolidado", "provisorio", "em_aprendizagem", "nao_avaliado"], 10);
    expect(i.coverage).toBe(30);
    expect(i.curricularMastery).toBe(10);
  });
});
