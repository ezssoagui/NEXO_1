/**
 * Calibração D′ com banco (PGlite + migrações): aplicação em lote, IDs preservados, auditoria,
 * reprocessamento de evidências, idempotência, reversão e simulado com item retirado.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { planCalibration, type CalibrationQuestion } from "@/modules/questions/calibration";
import { applyCalibration, revertCalibration } from "@/modules/questions/calibration-apply";
import type { MatchResult } from "@/modules/questions/inep-match";
import { examQuestions, finishExam } from "@/modules/simulations/service";
import { invalidateCurriculumCache } from "@/modules/curriculum/service";

const user = randomUUID();
const ids: Record<string, string> = {};
let skillA = "", skillB = "", versionId = "", principalRowId = "", examAttemptId = "";

const alts = ["A", "B", "C", "D", "E"].map((l) => ({ letter: l, text: `alt ${l}` }));
const base = { year: 2009, editionType: "regular", stem: "Enunciado", alternatives: alts, answerKey: "C", difficulty: "media", difficultySource: "pedagogica_provisoria", status: "publicado", rightsStatus: "pendente", isSyntheticSample: false, curationLevel: "provisoria" } as const;

async function snapshot() {
  const db = await getDb();
  const qid = Object.values(ids);
  return {
    questions: (await db.select().from(schema.questions).where(inArray(schema.questions.id, qid))) as unknown as Array<Record<string, unknown>>,
    classifications: (await db.select().from(schema.questionClassifications).where(inArray(schema.questionClassifications.questionId, qid))) as unknown as Array<Record<string, unknown>>,
    examItems: (await db.select().from(schema.examItems).where(inArray(schema.examItems.questionId, qid))) as unknown as Array<Record<string, unknown>>,
    evidence: (await db.select().from(schema.learningEvidence).where(eq(schema.learningEvidence.userId, user))) as unknown as Array<Record<string, unknown>>,
  };
}

async function state(): Promise<CalibrationQuestion[]> {
  const db = await getDb();
  const rows = await db.select().from(schema.questions).where(inArray(schema.questions.id, Object.values(ids)));
  return rows.map((r) => ({ id: r.id, areaCode: r.areaCode, status: r.status, annulled: r.annulled, answerKey: r.answerKey, difficulty: r.difficulty, difficultySource: r.difficultySource, paramA: r.paramA, paramB: r.paramB, paramC: r.paramC, coItem: r.coItem, coProva: r.coProva, importIssues: r.importIssues as string[] | null }));
}

const matches = (): MatchResult[] => [
  { questionId: ids.cal, status: "confirmada", motivos: [], divergencias: [], coItem: 501, cadernos: [53], posicaoInep: 136, gabaritoInep: "C", areaInep: "MT", paramA: 2, paramB: 2.6, paramC: 0.2, habilidadeOficial: null, abandonado: false, motivoAbandono: null },
  { questionId: ids.area, status: "confirmada", motivos: [], divergencias: ["área cadastrada CH, Inep CN"], coItem: 502, cadernos: [49], posicaoInep: 1, gabaritoInep: "C", areaInep: "CN", paramA: 1.5, paramB: 0.5, paramC: 0.2, habilidadeOficial: null, abandonado: false, motivoAbandono: null },
  { questionId: ids.anul, status: "ambigua", motivos: ["item anulado pelo Inep: Anulado"], divergencias: [], coItem: 503, cadernos: [63], posicaoInep: 140, gabaritoInep: null, areaInep: "MT", paramA: null, paramB: null, paramC: null, habilidadeOficial: null, abandonado: true, motivoAbandono: "Anulado" },
];

beforeAll(async () => {
  const db = await getDb();
  await db.insert(schema.profiles).values({ id: user, name: "Calib", displayName: "C", email: `c-${user}@x.local`, enemTargetYear: 2027 });
  await db.insert(schema.preferences).values({ userId: user });
  const [v] = await db.insert(schema.curriculumVersions).values({ version: `calib-${user}`, status: "publicado" }).returning();
  versionId = v.id;
  for (const [code, slug] of [["CH", "humanas"], ["CN", "natureza"]] as const) {
    const [a] = await db.insert(schema.areas).values({ code, slug: `${slug}-${user}`, name: slug, position: 0, curriculumVersionId: v.id }).returning();
    const [d] = await db.insert(schema.disciplines).values({ areaId: a.id, slug: `${slug}-d-${user}`, name: slug, position: 0 }).returning();
    const [t] = await db.insert(schema.topics).values({ disciplineId: d.id, slug: `${slug}-t-${user}`, name: "Tópico", position: 0 }).returning();
    const [s] = await db.insert(schema.subtopics).values({ topicId: t.id, slug: `${slug}-s-${user}`, name: `Sub ${slug}`, position: 0, relevance: "alta", relevanceStatus: "checklist_v1" }).returning();
    const [sk] = await db.insert(schema.skills).values({ subtopicId: s.id, slug: `${slug}-sk-${user}`, name: `Sub ${slug}`, curriculumVersionId: v.id }).returning();
    if (code === "CH") skillA = sk.id; else skillB = sk.id;
  }
  ids.cal = (await db.insert(schema.questions).values({ ...base, areaCode: "MT", coPosicao: 136, checksum: `t:${user}:1` }).returning())[0].id;
  ids.area = (await db.insert(schema.questions).values({ ...base, areaCode: "CH", coPosicao: 1, checksum: `t:${user}:2` }).returning())[0].id;
  ids.anul = (await db.insert(schema.questions).values({ ...base, areaCode: "MT", coPosicao: 140, checksum: `t:${user}:3` }).returning())[0].id;
  const [pc] = await db.insert(schema.questionClassifications).values({ questionId: ids.area, skillId: skillA, role: "principal", confidence: "inferida", origin: "automatica", curriculumVersionId: v.id }).returning();
  principalRowId = pc.id;
  // tentativa + evidência no item calibrado, no anulado e no de área corrigida (este na habilidade antiga, skillA)
  for (const k of ["cal", "anul", "area"]) {
    const [att] = await db.insert(schema.questionAttempts).values({ userId: user, questionId: ids[k], context: "avulsa", selected: "C", isCorrect: true, attemptNumber: 1, idempotencyKey: `t:${k}:${user}` }).returning();
    await db.insert(schema.learningEvidence).values({ userId: user, skillId: skillA, dimension: "R", sourceKind: "questao", sourceId: att.id, value: 1, difficulty: "media", strength: 1, independent: true, occurredAt: new Date(), rulesVersion: "regras-v1.0.0", dedupeKey: k === "area" ? `q:${att.id}:${skillA}:R` : `t:${k}:${user}` });
  }
  // simulado oficial com o item que será anulado
  const [exam] = await db.insert(schema.exams).values({ kind: "oficial", title: `ENEM teste ${user}`, year: 2009, editionType: "regular", day: 2, durationMinutes: 300, includesEssay: false, config: {} }).returning();
  await db.insert(schema.examItems).values([{ examId: exam.id, position: 1, questionId: ids.cal, areaCode: "MT" }, { examId: exam.id, position: 2, questionId: ids.anul, areaCode: "MT" }]);
  const [ea] = await db.insert(schema.examAttempts).values({ userId: user, examId: exam.id, status: "em_andamento", startedAt: new Date(), lastResumedAt: new Date(), answers: { [ids.cal]: { selected: "C" }, [ids.anul]: { selected: "C" } } }).returning();
  examAttemptId = ea.id;
  invalidateCurriculumCache();
});

describe("calibração D′ aplicada em lote", () => {
  it("aplica, preserva IDs, audita, reprocessa evidências e é idempotente; a reversão restaura", async () => {
    const db = await getDb();
    const before = await snapshot();
    const plan = planCalibration(await state(), matches());
    expect(plan.changes).toHaveLength(3);
    const current = new Map(before.questions.map((q) => [q.id as string, q]));
    const reclass = new Map([[ids.area, { skillId: skillB, transversal: [], curriculumVersionId: versionId, oldSkillId: skillA, oldTransversal: [] }]]);
    const res = await applyCalibration(plan, current, reclass, { actorId: null, backupRef: "teste" });
    expect(res.questoes).toBe(3);

    const [cal] = await db.select().from(schema.questions).where(eq(schema.questions.id, ids.cal));
    expect(cal).toMatchObject({ difficulty: "dificil", difficultySource: "oficial_param_b", paramB: 2.6, coItem: 501, coProva: 53 });
    const [area] = await db.select().from(schema.questions).where(eq(schema.questions.id, ids.area));
    expect(area).toMatchObject({ areaCode: "CN", difficulty: "facil" });
    const [pc] = await db.select().from(schema.questionClassifications).where(eq(schema.questionClassifications.questionId, ids.area));
    expect(pc).toMatchObject({ id: principalRowId, skillId: skillB }); // mesma linha, nova habilidade
    const [anul] = await db.select().from(schema.questions).where(eq(schema.questions.id, ids.anul));
    expect(anul).toMatchObject({ annulled: true, status: "desativado" });

    const ev = await db.select().from(schema.learningEvidence).where(eq(schema.learningEvidence.userId, user));
    expect(ev.find((e) => e.dedupeKey.startsWith("t:cal"))).toMatchObject({ difficulty: "dificil", rulesVersion: "regras-v1.1.0" });
    expect(ev.find((e) => e.dedupeKey.startsWith("t:anul"))!.invalidatedAt).not.toBeNull();
    const moved = ev.find((e) => e.dedupeKey.startsWith("q:"))!;
    expect(moved).toMatchObject({ skillId: skillB, dedupeKey: expect.stringContaining(skillB) }); // evidência reatribuída, mesma linha
    expect(res.evidenciasReatribuidas).toBe(1);
    const reviews = await db.select().from(schema.contentReviews).where(inArray(schema.contentReviews.contentId, [ids.area, ids.anul]));
    expect(reviews.map((r) => r.action).sort()).toEqual(["corrigir_area", "despublicar_anulada_inep"]);
    const items = await db.select().from(schema.examItems).where(inArray(schema.examItems.questionId, [ids.cal, ids.anul]));
    expect(items).toHaveLength(2); // vínculo do simulado preservado

    // idempotência
    expect(planCalibration(await state(), matches()).changes).toEqual([]);

    // simulado: item anulado sai do caderno e da correção, sem erro ao finalizar
    expect((await examQuestions(user, examAttemptId)).map((x) => x.id)).toEqual([ids.cal]);
    const done = await finishExam(user, examAttemptId);
    expect((done.result as { total: number }).total).toBe(1);

    // reversão a partir do backup
    await revertCalibration(before, Object.values(ids), { actorId: null, backupRef: "teste" });
    const [cal2] = await db.select().from(schema.questions).where(eq(schema.questions.id, ids.cal));
    expect(cal2).toMatchObject({ difficulty: "media", difficultySource: "pedagogica_provisoria", paramB: null, coItem: null });
    const [pc2] = await db.select().from(schema.questionClassifications).where(eq(schema.questionClassifications.questionId, ids.area));
    expect(pc2).toMatchObject({ id: principalRowId, skillId: skillA });
    const ev2 = await db.select().from(schema.learningEvidence).where(eq(schema.learningEvidence.userId, user));
    expect(ev2.find((e) => e.dedupeKey.startsWith("t:anul"))!.invalidatedAt).toBeNull();
    expect(ev2.find((e) => e.id === moved.id)).toMatchObject({ skillId: skillA, dedupeKey: expect.stringContaining(skillA) });
  });
});
