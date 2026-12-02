import { describe, expect, it } from "vitest";
import { computeStreak, levelFromXp } from "@/modules/gamification/rules";
import { applyPaymentEvent, effectivePlan, expire, planChangeKind, prorationCents, type SubscriptionRow } from "@/modules/subscriptions/state";
import { canReserve, periodKey } from "@/modules/quotas/policy";
import { newCardState, reviewCard } from "@/modules/reviews/fsrs";
import { checkEvaluation, estimateLines, precheck, discrepancy, type EssayEvaluation } from "@/modules/essays/validation";
import { cpeApplies, difficultyFromParams, equivalentSearchOrder, structuralTwinChecks, twinApproved } from "@/modules/questions/rules";
import { composeExam, examResult } from "@/modules/simulations/compose";

describe("gamificação (9.3, 9.5)", () => {
  it("fronteira de nível: 0–499 = nível 1; 500 = nível 2; classes a cada 5 níveis", () => {
    expect(levelFromXp(0)).toMatchObject({ level: 1, className: "Bronze" });
    expect(levelFromXp(499).level).toBe(1);
    expect(levelFromXp(500).level).toBe(2);
    expect(levelFromXp(2500)).toMatchObject({ level: 6, className: "Prata" });
    expect(levelFromXp(15000)).toMatchObject({ level: 31, className: "Lendário" });
  });
  it("streak conta dias consecutivos e reinicia sem afetar XP", () => {
    expect(computeStreak(["2026-01-01", "2026-01-02", "2026-01-03"], "2026-01-03")).toBe(3);
    expect(computeStreak(["2026-01-01", "2026-01-02"], "2026-01-03")).toBe(2);
    expect(computeStreak(["2026-01-01"], "2026-01-03")).toBe(0);
  });
});

describe("quotas (15.9)", () => {
  it("virada de dia no fuso de São Paulo", () => {
    expect(periodKey("explicacoes_ativas", new Date("2026-03-02T02:30:00Z"))).toBe("2026-03-01");
    expect(periodKey("redacoes_completas", new Date("2026-04-01T02:30:00Z"))).toBe("2026-03");
  });
  it("reserva respeita usado + reservado", () => {
    expect(canReserve(1, 0, 0)).toBe(true);
    expect(canReserve(1, 0, 1)).toBe(false);
    expect(canReserve(null, 999, 999)).toBe(true);
  });
});

describe("assinaturas (13.7)", () => {
  const now = new Date("2026-05-10T12:00:00Z");
  const sub: SubscriptionRow = { planId: "plus", status: "pendente", currentPeriodStart: null, currentPeriodEnd: null, graceUntil: null, cancelAtPeriodEnd: false, pendingPlanId: null, cycle: "mensal" };
  it("pagamento confirmado ativa; recusado dá 3 dias de tolerância e depois volta ao Gratuito", () => {
    const active = applyPaymentEvent(sub, "PAYMENT_CONFIRMED", now);
    expect(active.status).toBe("ativa");
    const overdue = applyPaymentEvent(active, "PAYMENT_OVERDUE", new Date("2026-06-10T12:00:00Z"));
    expect(overdue.status).toBe("tolerancia");
    expect(effectivePlan([overdue], [], new Date("2026-06-12T12:00:00Z")).plan).toBe("plus");
    const expired = expire(overdue, new Date("2026-06-14T12:00:00Z"));
    expect(effectivePlan([expired], [], new Date("2026-06-14T12:00:00Z")).plan).toBe("gratuito");
  });
  it("cancelamento mantém acesso até o fim do período pago", () => {
    const active = applyPaymentEvent(sub, "PAYMENT_CONFIRMED", now);
    const canceled = applyPaymentEvent(active, "SUBSCRIPTION_DELETED", new Date("2026-05-20T12:00:00Z"));
    expect(canceled.status).toBe("cancelada");
    expect(effectivePlan([canceled], [], new Date("2026-06-01T12:00:00Z")).plan).toBe("plus");
    expect(effectivePlan([canceled], [], new Date("2026-06-11T12:00:00Z")).plan).toBe("gratuito");
  });
  it("downgrade Pro→Plus aplicado na renovação; upgrade imediato com prorrata", () => {
    const pro = { ...applyPaymentEvent({ ...sub, planId: "pro" }, "PAYMENT_CONFIRMED", now), pendingPlanId: "plus" as const };
    expect(applyPaymentEvent(pro, "PAYMENT_RECEIVED", new Date("2026-06-10T12:00:00Z")).planId).toBe("plus");
    expect(planChangeKind("plus", "pro")).toBe("upgrade_imediato");
    expect(prorationCents({ fromPriceCents: 3000, toPriceCents: 6000, periodStart: new Date("2026-05-01"), periodEnd: new Date("2026-05-31"), now: new Date("2026-05-16") })).toBe(1500);
  });
  it("concessão temporária Pro sobrepõe Gratuito", () => {
    expect(effectivePlan([], [{ planId: "pro", startsAt: new Date("2026-05-01"), endsAt: new Date("2026-06-01") }], now).plan).toBe("pro");
  });
});

describe("FSRS (15.7)", () => {
  it("Errei agenda antes de Fácil", () => {
    const now = new Date("2026-01-01T12:00:00Z");
    const s = reviewCard(newCardState(now), 3, now);
    const later = new Date("2026-01-05T12:00:00Z");
    expect(reviewCard(s, 1, later).due.getTime()).toBeLessThan(reviewCard(s, 4, later).due.getTime());
  });
});

describe("redação (6.1, 7.5)", () => {
  const text = "A Constituição de 1988 garante direitos fundamentais a todos os cidadãos brasileiros sem distinção.\n".repeat(9);
  const comp = (n: number, score: number) => ({ n, score, justification: "Justificativa suficientemente longa para a competência avaliada.", quotes: ["A Constituição de 1988 garante direitos"], strengths: [], issues: [], improvements: ["Detalhar"] });
  const ev: EssayEvaluation = { zero: { isZero: false, reason: null }, competencies: [1, 2, 3, 4, 5].map((n) => comp(n, 160)), summary: "Resumo da avaliação estimada." };
  it("total = soma das competências; citações devem existir no texto", () => {
    expect(checkEvaluation(ev, text)).toMatchObject({ valid: true, total: 800 });
    const bad = { ...ev, competencies: ev.competencies.map((c) => ({ ...c, quotes: ["trecho inventado que não está no texto"] })) };
    expect(checkEvaluation(bad, text).valid).toBe(false);
  });
  it("texto de até 7 linhas é zero pela regra oficial, sem chamar IA", () => {
    expect(precheck("Texto curto.").zero).toBe("texto_insuficiente");
    expect(precheck("").zero).toBe("em_branco");
    expect(estimateLines("a".repeat(160))).toBe(2);
  });
  it("discrepância pelo critério do Inep", () => {
    expect(discrepancy([200, 200, 200, 200, 200], [120, 200, 200, 200, 200]).discrepant).toBe(false);
    expect(discrepancy([200, 200, 200, 200, 200], [100, 200, 200, 200, 200]).discrepant).toBe(true);
  });
});

describe("questões (2.6, 3.7, 5.5, 2.12)", () => {
  it("CPE apenas em erro médio/difícil de LC/CH", () => {
    expect(cpeApplies({ areaCode: "CH", difficulty: "media", isCorrect: false })).toBe(true);
    expect(cpeApplies({ areaCode: "CH", difficulty: "facil", isCorrect: false })).toBe(false);
    expect(cpeApplies({ areaCode: "MT", difficulty: "dificil", isCorrect: false })).toBe(false);
    expect(cpeApplies({ areaCode: "LC", difficulty: "dificil", isCorrect: true })).toBe(false);
  });
  it("critério D′: terços de b por área, a ≥ 0,65, ausência de parâmetro", () => {
    // mesmo b, áreas diferentes → faixas diferentes (escalas independentes)
    expect(difficultyFromParams({ areaCode: "LC", a: 2, b: 1.2 })).toEqual({ difficulty: "dificil", source: "oficial_param_b" });
    expect(difficultyFromParams({ areaCode: "MT", a: 2, b: 1.2 })).toEqual({ difficulty: "facil", source: "oficial_param_b" });
    expect(difficultyFromParams({ areaCode: "MT", a: 2, b: 1.558 }).difficulty).toBe("media"); // limite inclusivo
    expect(difficultyFromParams({ areaCode: "MT", a: 2, b: 2.274 }).difficulty).toBe("dificil");
    expect(difficultyFromParams({ areaCode: "CN", a: 0.64, b: 61 })).toEqual({ difficulty: "media", source: "provisoria_baixa_discriminacao" });
    expect(difficultyFromParams({ areaCode: "CN", a: 0.65, b: 61 }).source).toBe("oficial_param_b");
    expect(difficultyFromParams({ areaCode: "CH", a: null, b: null })).toEqual({ difficulty: "media", source: "provisoria_sem_parametro" });
  });
  it("gêmea: busca oficial → gêmea validada → geração", () => {
    expect(equivalentSearchOrder({ officialUnseen: ["q"], approvedTwinsUnseen: ["t"], generationAllowed: true }).kind).toBe("oficial");
    expect(equivalentSearchOrder({ officialUnseen: [], approvedTwinsUnseen: ["t"], generationAllowed: true }).kind).toBe("gemea");
    expect(equivalentSearchOrder({ officialUnseen: [], approvedTwinsUnseen: [], generationAllowed: false }).kind).toBe("nenhuma");
  });
  it("gêmea inválida não é aprovada", () => {
    const draft = { stem: "x".repeat(80), alternatives: ["A", "B", "C", "D", "E"].map((l) => ({ letter: l as "A", text: `alt ${l}` })), answerKey: "B" as const, solution: "y".repeat(90), difficulty: "media" as const };
    const s = structuralTwinChecks(draft);
    const v = { valid: true, uniqueAnswer: true, answerKeyAgrees: true, independentAnswer: "C" as const, equivalence: { content: true, skill: true, reasoning: true }, solutionCorrect: true, issues: [] };
    expect(twinApproved(s, v, draft)).toBe(false);
    expect(twinApproved(s, { ...v, independentAnswer: "B" }, draft)).toBe(true);
  });
});

describe("simulados (5.9, 8.8)", () => {
  it("prioriza não vistos e não estima TRI", () => {
    const cands = Array.from({ length: 20 }, (_, i) => ({ id: `q${i}`, areaCode: "MT", difficulty: (["facil", "media", "dificil"] as const)[i % 3], year: 2015 + (i % 5), seen: i < 10, language: null }));
    const { ids } = composeExam(cands, { areas: ["MT"], perArea: 5, language: null });
    expect(ids.length).toBe(5);
    expect(ids.filter((id) => Number(id.slice(1)) < 10).length).toBe(0);
    const r = examResult([{ questionId: "q1", areaCode: "MT", answerKey: "A", annulled: false }], { q1: { selected: "A" } });
    expect(r).toMatchObject({ correct: 1, total: 1, pct: 100, triEstimate: null });
  });
});
