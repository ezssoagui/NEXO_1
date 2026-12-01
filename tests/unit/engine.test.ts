import { describe, expect, it } from "vitest";
import { categorize, composeSession, computeFactors, individualDifficulty, questionsForSession, rankRecommendations, type SkillProfile, type SessionInventory } from "@/modules/adaptive-engine/engine";

const now = new Date("2026-06-01T12:00:00Z");
const P = (o: Partial<SkillProfile> = {}): SkillProfile => ({
  skillId: "s", subtopicName: "Sub", disciplineSlug: "matematica", areaCode: "MT", relevance: "alta", state: "nao_avaliado",
  d: null, r: null, c: null, t: null, m: null, evidenceCount: 0, lastEvidenceAt: null, recentResults: [], recentErrorTypes: [],
  reviewDueAt: null, dueFlashcards: 0, dependents: 0, dependentsNeed: 0, isFundamental: false, ...o,
});
const inv = (o: Partial<SessionInventory> = {}): SessionInventory => ({
  lessons: [{ id: "l1", kind: "aula", title: "Aula", minutes: 15, tier: "gratuito" }, { id: "l2", kind: "microaula", title: "Micro", minutes: 6, tier: "gratuito" }],
  officialItems: Array.from({ length: 12 }, (_, i) => ({ id: `q${String(i).padStart(2, "0")}`, difficulty: (["facil", "media", "dificil"] as const)[i % 3], seen: i < 2 })),
  twinItems: [], activities: [{ id: "x1", prompt: "Explique", kind: "definicao", done: false }], dueCardIds: ["c1"], lessonsAllowed: () => true, ...o,
});

describe("casos pedagógicos (15.12)", () => {
  it("conteúdo nunca estudado → exploração (aprender) com teoria e questões introdutórias", () => {
    const p = P();
    const f = computeFactors(p, now);
    expect(f.cobertura).toBe(1);
    expect(f.dificuldade).toBe(0.5); // desconhecido ≠ zero
    expect(categorize(p, f)).toBe("aprender");
    const plan = composeSession(p, "aprender", inv());
    expect(plan.activities[0].kind).toBe("teoria");
    const qs = plan.activities.filter((a) => a.kind === "questao");
    expect(qs[0]).toMatchObject({ difficulty: "facil" });
  });
  it("erro em fácil → base (melhorar) priorizando itens fáceis", () => {
    const p = P({ state: "em_aprendizagem", d: 30, r: 30, evidenceCount: 8, recentResults: [false, false, false, false, false, true], recentErrorTypes: ["lacuna"] });
    expect(categorize(p, computeFactors(p, now))).toBe("melhorar");
    const plan = composeSession(p, "melhorar", inv());
    expect(plan.activities.some((a) => a.kind === "teoria")).toBe(true);
  });
  it("acerto com explicação incorreta → compreensão (melhorar)", () => {
    const p = P({ state: "provisorio", d: 78, r: 90, c: 30, evidenceCount: 10 });
    expect(categorize(p, computeFactors(p, now))).toBe("melhorar");
    expect(composeSession(p, "melhorar", inv()).activities.some((a) => a.kind === "explicacao")).toBe(true);
  });
  it("teoria sem aplicação → transferência (aprofundar com itens inéditos)", () => {
    const p = P({ state: "provisorio", d: 80, r: 85, c: 90, t: null, evidenceCount: 10, lastEvidenceAt: now });
    expect(categorize(p, computeFactors(p, now))).toBe("aprofundar");
    const plan = composeSession(p, "aprofundar", inv());
    const qs = plan.activities.filter((a) => a.kind === "questao") as Array<{ itemId: string }>;
    expect(qs.every((q) => q.itemId !== "q00" && q.itemId !== "q01")).toBe(true);
  });
  it("perda de retenção demonstrada → revisão", () => {
    const p = P({ state: "consolidado", d: 90, r: 90, c: 90, t: 90, m: 90, evidenceCount: 20, lastEvidenceAt: new Date("2026-04-01T12:00:00Z"), reviewDueAt: new Date("2026-05-01T12:00:00Z") });
    expect(categorize(p, computeFactors(p, now))).toBe("revisar");
    expect(composeSession(p, "revisar", inv()).activities.some((a) => a.kind === "flashcards")).toBe(true);
  });
  it("domínio alto → manutenção/aprofundamento com poucas questões", () => {
    const p = P({ state: "consolidado", d: 92, r: 92, c: 90, t: 90, m: 90, evidenceCount: 20, lastEvidenceAt: now });
    expect(individualDifficulty(p)).toBe("manutencao");
    expect(questionsForSession(p).total).toBe(3);
  });
  it("ausência → retomada normal, sem penalidade: fator de dificuldade não muda com o tempo", () => {
    const p = P({ state: "provisorio", d: 75, r: 80, c: 80, evidenceCount: 10, lastEvidenceAt: new Date("2026-01-01T12:00:00Z") });
    expect(computeFactors(p, now).dificuldade).toBe(computeFactors(p, new Date("2026-01-02T12:00:00Z")).dificuldade);
  });
  it("matriz 4.5 e divisão de baterias grandes", () => {
    const q = questionsForSession(P({ state: "em_aprendizagem", d: 20, r: 20 }));
    expect(q.total).toBe(15);
    expect(q.thisSession).toBe(10);
    expect(q.deferred).toBe(5);
  });
  it("sem itens oficiais: indica alternativa, não gera gêmea indiscriminadamente", () => {
    const plan = composeSession(P(), "aprender", inv({ officialItems: [] }));
    expect(plan.notes.join(" ")).toMatch(/Alternativas/);
    expect(plan.activities.some((a) => a.kind === "questao")).toBe(false);
  });
  it("fila diversificada e determinística", () => {
    const ps = Array.from({ length: 10 }, (_, i) => P({ skillId: `s${i}`, disciplineSlug: i < 6 ? "matematica" : "biologia" }));
    const r1 = rankRecommendations(ps, { now, examDate: null, perDiscipline: 2 });
    const r2 = rankRecommendations(ps, { now, examDate: null, perDiscipline: 2 });
    expect(r1.map((r) => r.skillId)).toEqual(r2.map((r) => r.skillId));
    expect(r1.length).toBe(4);
  });
});
