import "server-only";
/**
 * Pipeline único de evidências → domínio → revisões (2.14, 5.15, 8.x, 15.5–15.7).
 * Todos os módulos alimentam o mesmo perfil. Evidências são idempotentes (dedupeKey) e
 * preservadas com a versão da regra para auditoria/reprocessamento.
 */
import { and, desc, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { computeMastery } from "./calc";
import type { DerivedEvidence } from "./evidence";
import type { Relevance } from "@/config/pedagogy";
import { getCurriculum } from "@/modules/curriculum/service";
import { nextReview, satisfiesReview } from "@/modules/reviews/curricular";
import { daysToExam } from "@/modules/adaptive-engine/engine";
import { RULES_VERSION } from "@/config/pedagogy";
import { examDateFor } from "@/modules/adaptive-engine/service";

export async function recordEvidence(userId: string, items: DerivedEvidence[]): Promise<string[]> {
  if (!items.length) return [];
  const db = await getDb();
  const inserted = await db
    .insert(schema.learningEvidence)
    .values(items.map((e) => ({ userId, skillId: e.skillId, dimension: e.dimension, sourceKind: e.sourceKind, sourceId: e.sourceId, value: e.value, difficulty: e.difficulty, strength: e.strength, independent: e.independent, occurredAt: e.occurredAt, rulesVersion: RULES_VERSION, dedupeKey: e.dedupeKey })))
    .onConflictDoNothing()
    .returning({ id: schema.learningEvidence.id, skillId: schema.learningEvidence.skillId, dimension: schema.learningEvidence.dimension, independent: schema.learningEvidence.independent, sourceKind: schema.learningEvidence.sourceKind, occurredAt: schema.learningEvidence.occurredAt });
  const skills = [...new Set(inserted.map((i) => i.skillId))];
  if (skills.length) {
    await satisfyReviews(userId, inserted);
    await recomputeSkills(userId, skills);
  }
  return skills;
}

async function satisfyReviews(userId: string, evs: Array<{ id: string; skillId: string; dimension: string; independent: boolean; sourceKind: string; occurredAt: Date }>) {
  const db = await getDb();
  const pending = await db.select().from(schema.reviewSchedules).where(and(eq(schema.reviewSchedules.userId, userId), eq(schema.reviewSchedules.status, "pendente"), inArray(schema.reviewSchedules.skillId, evs.map((e) => e.skillId))));
  for (const r of pending) {
    const ev = evs.find((e) => e.skillId === r.skillId && satisfiesReview(e, r.dueAt));
    if (!ev) continue;
    await db.update(schema.reviewSchedules).set({ status: "satisfeita", satisfiedByEvidenceId: ev.id, updatedAt: new Date() }).where(eq(schema.reviewSchedules.id, r.id));
    await db.insert(schema.reviewEvidence).values({ reviewId: r.id, evidenceId: ev.id }).onConflictDoNothing();
  }
}

export async function recomputeSkills(userId: string, skillIds: string[]) {
  const db = await getDb();
  const tree = await getCurriculum();
  const [profile] = await db.select({ year: schema.profiles.enemTargetYear }).from(schema.profiles).where(eq(schema.profiles.id, userId));
  const examDate = await examDateFor(profile?.year ?? null);
  for (const skillId of skillIds) {
    const node = tree.bySkill.get(skillId);
    const relevance: Relevance = node?.relevance ?? "media";
    const rows = await db.select().from(schema.learningEvidence).where(and(eq(schema.learningEvidence.userId, userId), eq(schema.learningEvidence.skillId, skillId), isNull(schema.learningEvidence.invalidatedAt)));
    const result = computeMastery(rows.map((r) => ({ dimension: r.dimension as "R", value: r.value, difficulty: (r.difficulty as "facil" | null) ?? null, strength: r.strength, occurredAt: r.occurredAt, independent: r.independent })), relevance);
    const values = { r: result.r, c: result.c, t: result.t, m: result.m, d: result.d, state: result.state, evidenceSummary: { ...result.summary, explanation: result.explanation }, lastEvidenceAt: result.lastEvidenceAt, rulesVersion: result.rulesVersion, updatedAt: new Date() };
    await db.insert(schema.skillMastery).values({ userId, skillId, ...values }).onConflictDoUpdate({ target: [schema.skillMastery.userId, schema.skillMastery.skillId], set: values });

    // agenda revisão curricular (não obrigatória) a partir da evidência mais recente
    if (result.lastEvidenceAt && result.state !== "nao_avaliado") {
      const lastM = rows.filter((r) => r.dimension === "M").sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0];
      const nr = nextReview({ state: result.state, relevance, lastEvidenceAt: result.lastEvidenceAt, daysToExam: daysToExam(new Date(), examDate), lastRetentionOk: lastM ? lastM.value >= 0.6 : null });
      if (nr) {
        await db.delete(schema.reviewSchedules).where(and(eq(schema.reviewSchedules.userId, userId), eq(schema.reviewSchedules.skillId, skillId), eq(schema.reviewSchedules.status, "pendente")));
        await db.insert(schema.reviewSchedules).values({ userId, skillId, dueAt: nr.dueAt, horizon: nr.horizon, reason: nr.reason });
      }
    }
    await updateErrorNotebook(userId, skillId);
  }
}

/**
 * 5.7 — erro superado mediante NOVAS evidências (itens diferentes), não só por acertar a mesma questão.
 * em_recuperacao: acerto na mesma questão ou em 1 item novo; superado: ≥2 acertos independentes em itens
 * diferentes após o erro, ou acerto de transferência.
 */
async function updateErrorNotebook(userId: string, skillId: string) {
  const db = await getDb();
  const open = await db.select().from(schema.errorNotebook).where(and(eq(schema.errorNotebook.userId, userId), eq(schema.errorNotebook.skillId, skillId), inArray(schema.errorNotebook.status, ["aberto", "em_recuperacao"])));
  if (!open.length) return;
  for (const entry of open) {
    const later = await db
      .select({ value: schema.learningEvidence.value, dimension: schema.learningEvidence.dimension, independent: schema.learningEvidence.independent, sourceId: schema.learningEvidence.sourceId })
      .from(schema.learningEvidence)
      .where(and(eq(schema.learningEvidence.userId, userId), eq(schema.learningEvidence.skillId, skillId), lte(schema.learningEvidence.createdAt, new Date())))
      .orderBy(desc(schema.learningEvidence.occurredAt));
    const attempts = await db.select({ id: schema.questionAttempts.id, questionId: schema.questionAttempts.questionId, isCorrect: schema.questionAttempts.isCorrect, createdAt: schema.questionAttempts.createdAt }).from(schema.questionAttempts).where(and(eq(schema.questionAttempts.userId, userId), gte(schema.questionAttempts.createdAt, entry.createdAt)));
    const errAt = attempts.find((a) => a.id === entry.lastAttemptId)?.createdAt ?? entry.updatedAt;
    const after = attempts.filter((a) => a.createdAt > errAt && a.isCorrect);
    const otherItems = new Set(after.filter((a) => a.questionId !== entry.questionId).map((a) => a.questionId));
    const sameItemFixed = after.some((a) => a.questionId === entry.questionId);
    const transferOk = later.some((l) => l.dimension === "T" && l.value >= 1 && after.some((a) => a.id === l.sourceId));
    const status = otherItems.size >= 2 || transferOk ? "superado" : otherItems.size === 1 || sameItemFixed ? "em_recuperacao" : "aberto";
    if (status !== entry.status) {
      await db.update(schema.errorNotebook).set({ status, resolvedEvidence: status === "superado" ? { otherItems: [...otherItems], transferOk, at: new Date().toISOString() } : null, updatedAt: new Date() }).where(eq(schema.errorNotebook.id, entry.id));
    }
  }
}

export async function masteryForUser(userId: string) {
  const db = await getDb();
  return db.select().from(schema.skillMastery).where(eq(schema.skillMastery.userId, userId));
}
