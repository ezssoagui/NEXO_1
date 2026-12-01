import { describe, expect, it } from "vitest";
import { deriveFromAttempt, deriveFromFlashcard } from "@/modules/mastery/evidence";

const base = {
  attemptId: "a1", itemId: "q1", isCorrect: true, difficulty: "media" as const, previousAttemptsOnItem: 0,
  context: "avulsa" as const, occurredAt: new Date("2026-03-20T12:00:00Z"),
  skills: [{ skillId: "s1", role: "principal" as const }, { skillId: "s2", role: "secundario" as const }],
  history: { s1: { priorOtherItemR: 0, lastEvidenceAt: null } },
};

describe("derivação de evidências (2.14, A.3)", () => {
  it("questão livre e de sessão geram o mesmo tipo de evidência", () => {
    const a = deriveFromAttempt(base).map((e) => e.dimension);
    const b = deriveFromAttempt({ ...base, context: "sessao" }).map((e) => e.dimension);
    expect(a).toEqual(b);
  });
  it("erro não penaliza etiquetas secundárias (3.9)", () => {
    const ev = deriveFromAttempt({ ...base, isCorrect: false });
    expect(ev.some((e) => e.skillId === "s2")).toBe(false);
  });
  it("repetir a mesma questão não comprova transferência (2.12)", () => {
    const ev = deriveFromAttempt({ ...base, previousAttemptsOnItem: 2, history: { s1: { priorOtherItemR: 5, lastEvidenceAt: null } } });
    expect(ev.find((e) => e.dimension === "T")).toBeUndefined();
    expect(ev.find((e) => e.dimension === "R")!.strength).toBeLessThan(1);
  });
  it("item inédito após prática em outros itens gera transferência", () => {
    const ev = deriveFromAttempt({ ...base, history: { s1: { priorOtherItemR: 3, lastEvidenceAt: null } } });
    expect(ev.some((e) => e.dimension === "T")).toBe(true);
  });
  it("evidência posterior (≥7 dias) gera retenção", () => {
    const ev = deriveFromAttempt({ ...base, history: { s1: { priorOtherItemR: 1, lastEvidenceAt: new Date("2026-03-01T12:00:00Z") } } });
    expect(ev.some((e) => e.dimension === "M")).toBe(true);
  });
  it("chaves de deduplicação estáveis", () => {
    expect(deriveFromAttempt(base)[0].dedupeKey).toBe(deriveFromAttempt(base)[0].dedupeKey);
  });
  it("primeiro contato com cartão não é retenção", () => {
    expect(deriveFromFlashcard({ reviewId: "r", skillId: "s", rating: 3, occurredAt: new Date(), reps: 0 })).toBeNull();
  });
});
