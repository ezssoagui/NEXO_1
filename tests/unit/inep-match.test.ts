import { describe, expect, it } from "vitest";
import { bandFixed, cutsByArea, matchQuestions, quantile, scoreBooklets, type AcervoQuestion, type InepItem } from "@/modules/questions/inep-match";

const keys = "ABCDEABCDEABCDEABCDEABCDE".split("");
const item = (p: Partial<InepItem> & { co_item: number; co_prova: number; co_posicao: number }): InepItem => ({
  area: "MT", gabarito: "A", habilidade: 10, abandonado: false, param_a: 1.5, param_b: 1.2, param_c: 0.2, cor: "AZUL", lingua: null, ...p,
});
// caderno 1 (origem): gabaritos na ordem do acervo; caderno 2: mesmos itens em ordem invertida
const prova1 = keys.map((g, i) => item({ co_item: 1000 + i, co_prova: 1, co_posicao: 136 + i, gabarito: g, param_b: i / 10 }));
const prova2 = keys.map((g, i) => item({ co_item: 1000 + i, co_prova: 2, co_posicao: 136 + (keys.length - 1 - i), gabarito: g, cor: "AMARELO", param_b: i / 10 }));
const acervo: AcervoQuestion[] = keys.map((g, i) => ({ id: `q${i}`, year: 2020, position: 136 + i, language: null, answerKey: g, areaCode: "MT" }));

describe("cruzamento com microdados do Inep", () => {
  it("identifica o caderno de origem pela sequência de gabaritos", () => {
    const r = scoreBooklets(2020, "MT", acervo, [...prova1, ...prova2]);
    expect(r.aceito).toBe(true);
    expect(r.melhores.map((m) => m.coProva)).toEqual([1]);
    expect(r.melhores[0].concordancia).toBe(1);
  });

  it("confirma item, parâmetros e habilidade quando gabarito e área conferem", () => {
    const { results } = matchQuestions(acervo, new Map([[2020, [...prova1, ...prova2]]]));
    expect(results.every((r) => r.status === "confirmada")).toBe(true);
    expect(results[3]).toMatchObject({ coItem: 1003, paramB: 0.3, habilidadeOficial: "MT-H10" });
  });

  it("gabarito divergente vira ambígua (não corrige nada)", () => {
    const qs = acervo.map((q, i) => (i === 0 ? { ...q, answerKey: "E" } : q));
    const { results } = matchQuestions(qs, new Map([[2020, prova1]]));
    expect(results[0].status).toBe("ambigua");
    expect(results[0].motivos.join()).toMatch(/gabarito divergente/);
    expect(results[1].status).toBe("confirmada");
  });

  it("item anulado pelo Inep é ambíguo; ano sem microdados não é encontrado", () => {
    const anulado = prova1.map((it, i) => (i === 2 ? { ...it, abandonado: true, gabarito: null } : it));
    expect(matchQuestions(acervo, new Map([[2020, anulado]])).results[2].status).toBe("ambigua");
    expect(matchQuestions(acervo, new Map()).results[0]).toMatchObject({ status: "nao_encontrada" });
  });

  it("não aceita caderno com concordância de acaso", () => {
    const outro = keys.map((_, i) => item({ co_item: 9000 + i, co_prova: 3, co_posicao: 136 + i, gabarito: "A" }));
    const r = scoreBooklets(2020, "MT", acervo, outro);
    expect(r.aceito).toBe(false);
  });

  it("respeita o idioma de LEM quando a posição tem duas versões", () => {
    const lem = [item({ co_item: 1, co_prova: 7, co_posicao: 1, area: "LC", gabarito: "B", lingua: "ingles" }), item({ co_item: 2, co_prova: 7, co_posicao: 1, area: "LC", gabarito: "D", lingua: "espanhol" })];
    const qs: AcervoQuestion[] = [{ id: "i", year: 2021, position: 1, language: "ingles", answerKey: "B", areaCode: "LC" }, { id: "e", year: 2021, position: 1, language: "espanhol", answerKey: "D", areaCode: "LC" }];
    const { results } = matchQuestions(qs, new Map([[2021, lem]]));
    expect(results.map((r) => r.coItem)).toEqual([1, 2]);
  });

  it("revela área cadastrada errada sem perder a identidade do item (caso 2009)", () => {
    const comoCN = prova1.map((it) => ({ ...it, area: "CN", co_posicao: it.co_posicao - 135 })); // Inep: CN em 1–25
    const qs = acervo.map((q) => ({ ...q, year: 2009, areaCode: "CH", position: q.position! - 135 }));
    const { results } = matchQuestions(qs, new Map([[2009, comoCN]]));
    expect(results.every((r) => r.status === "confirmada")).toBe(true);
    expect(results[0].divergencias[0]).toMatch(/CH, Inep CN/);
  });

  it("alinha numerações diferentes do arquivo (2017: inglês 1–5, espanhol 6–10, comuns a partir de 11)", () => {
    const ing = [1, 2].map((p) => item({ co_item: 10 + p, co_prova: 9, co_posicao: p, area: "LC", gabarito: "B", lingua: "ingles" }));
    const esp = [6, 7].map((p) => item({ co_item: 20 + p, co_prova: 9, co_posicao: p, area: "LC", gabarito: "C", lingua: "espanhol" }));
    const com = [11, 12, 13].map((p) => item({ co_item: 30 + p, co_prova: 9, co_posicao: p, area: "LC", gabarito: "E" }));
    const qs: AcervoQuestion[] = [
      { id: "i1", year: 2017, position: 1, language: "ingles", answerKey: "B", areaCode: "LC" },
      { id: "e2", year: 2017, position: 2, language: "espanhol", answerKey: "C", areaCode: "LC" },
      { id: "c3", year: 2017, position: 3, language: null, answerKey: "E", areaCode: "LC" },
      { id: "c4", year: 2017, position: 4, language: null, answerKey: "E", areaCode: "LC" },
    ];
    // k = 2 itens por idioma neste exemplo: a posição relativa 3 é o primeiro comum (posição 11 no arquivo)
    const { results } = matchQuestions(qs, new Map([[2017, [...ing, ...esp, ...com]]]));
    expect(results.map((r) => r.coItem)).toEqual([11, 27, 41, 42]);
  });

  it("faixas fixas e por quantis da área", () => {
    expect(bandFixed(0.9, { media: 1, dificil: 2 })).toBe("facil");
    expect(bandFixed(2, { media: 1, dificil: 2 })).toBe("dificil");
    expect(quantile([1, 2, 3, 4, 5], 0.5)).toBe(3);
    const cuts = cutsByArea([1, 2, 3, 4, 5, 6].map((b) => ({ area: "MT", b })), 1 / 3, 2 / 3);
    expect(cuts.MT.media).toBeCloseTo(2.667, 2);
  });
});
