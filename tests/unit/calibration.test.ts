import { describe, expect, it } from "vitest";
import { planCalibration, type CalibrationQuestion } from "@/modules/questions/calibration";
import type { MatchResult } from "@/modules/questions/inep-match";

const q = (id: string, p: Partial<CalibrationQuestion> = {}): CalibrationQuestion => ({
  id, areaCode: "MT", status: "publicado", annulled: false, answerKey: "C", difficulty: "media", difficultySource: "pedagogica_provisoria",
  paramA: null, paramB: null, paramC: null, coItem: null, coProva: null, importIssues: null, ...p,
});
const m = (id: string, p: Partial<MatchResult>): MatchResult => ({
  questionId: id, status: "confirmada", motivos: [], divergencias: [], coItem: 100, cadernos: [9], posicaoInep: 1, gabaritoInep: "C", areaInep: "MT",
  paramA: 2, paramB: 2.5, paramC: 0.2, habilidadeOficial: "MT-H1", abandonado: false, motivoAbandono: null, ...p,
});

describe("plano de calibração D′", () => {
  const questions = [
    q("cal"), q("baixa"), q("area", { areaCode: "CH" }), q("anul"), q("bis"), q("tri"), q("gab"), q("nf"),
  ];
  const matches = [
    m("cal", {}),
    m("baixa", { coItem: 101, paramA: 0.3, paramB: 9 }),
    m("area", { coItem: 102, areaInep: "CN", paramB: 0.9, habilidadeOficial: "CN-H5" }), // < 1,107 (corte de CN)
    m("anul", { coItem: 103, status: "ambigua", abandonado: true, motivoAbandono: "Anulado", paramA: null, paramB: null, paramC: null, habilidadeOficial: null }),
    m("bis", { coItem: 104, status: "ambigua", abandonado: true, motivoAbandono: "bisblg < -0.15", paramA: null, paramB: null, paramC: null }),
    m("tri", { coItem: 105, status: "ambigua", abandonado: true, motivoAbandono: "Não permitiu a convergência", paramA: null, paramB: null, paramC: null }),
    m("gab", { coItem: 106, status: "ambigua", motivos: ["gabarito divergente (acervo C, Inep D)"] }),
    m("nf", { coItem: null, status: "nao_encontrada", cadernos: [], areaInep: null }),
  ];
  const plan = planCalibration(questions, matches);
  const get = (id: string) => plan.changes.find((c) => c.questionId === id);

  it("classifica cada caso conforme a decisão dos sócios", () => {
    expect(get("cal")!.patch).toMatchObject({ difficulty: "dificil", difficultySource: "oficial_param_b", paramB: 2.5, coItem: 100, coProva: 9 });
    expect(get("baixa")!.patch).toMatchObject({ difficultySource: "provisoria_baixa_discriminacao", paramB: 9 });
    expect(get("baixa")!.patch.difficulty).toBeUndefined(); // continua "media"
    expect(get("area")!.patch).toMatchObject({ areaCode: "CN", difficulty: "facil" }); // cortes da área do Inep
    expect(get("area")!.areaFrom).toBe("CH");
    expect(get("anul")!.patch).toMatchObject({ annulled: true, status: "desativado" });
    expect(get("bis")!.patch.status).toBe("em_validacao");
    expect(get("bis")!.patch.importIssues![0]).toMatch(/^curadoria: bisserial/);
    expect(get("tri")!.patch).toMatchObject({ difficultySource: "provisoria_sem_parametro" });
    expect(get("tri")!.patch.status).toBeUndefined(); // continua publicada
    expect(get("gab")!.patch.status).toBe("em_validacao");
    expect(get("nf")).toBeUndefined();
    expect(plan.byCategory).toMatchObject({ calibrada: 2, baixa_discriminacao: 1, area_corrigida: 1, anulada_despublicada: 1, curadoria_bisserial: 1, descartada_tri_mantida: 1, curadoria_gabarito: 1, nao_encontrada: 1 });
  });

  it("é idempotente: aplicado o plano, o replanejamento fica vazio", () => {
    const applied = questions.map((x) => ({ ...x, ...(get(x.id)?.patch ?? {}) })) as CalibrationQuestion[];
    const official = new Map(plan.changes.filter((c) => c.officialSkill).map((c) => [c.questionId, c.officialSkill]));
    const again = planCalibration(applied, matches, official);
    expect(again.changes).toEqual([]);
  });

  it("descartada da TRI com problema de integridade não é tratada como íntegra", () => {
    const p = planCalibration([q("tri", { importIssues: ["imagem quebrada"] })], [matches[5]]);
    expect(p.byCategory.descartada_tri_nao_integra).toBe(1);
  });

  it("não grava habilidade oficial desconhecida na matriz", () => {
    const p = planCalibration([q("cal")], [m("cal", { habilidadeOficial: "MT-H99" })], new Map([["cal", null]]), new Set(["MT-H1"]));
    expect(p.changes[0].officialSkill).toBeNull();
  });

  it("habilidade oficial só onde existe classificação principal (rascunho sem classificação fica estável)", () => {
    const applied = q("cal", { difficulty: "dificil", difficultySource: "oficial_param_b", paramA: 2, paramB: 2.5, paramC: 0.2, coItem: 100, coProva: 9 });
    expect(planCalibration([applied], [m("cal", {})], new Map()).changes).toEqual([]);
    expect(planCalibration([applied], [m("cal", {})], new Map([["cal", null]])).changes[0].officialSkill).toBe("MT-H1");
  });
});
