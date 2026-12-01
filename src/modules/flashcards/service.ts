import "server-only";
/**
 * Flashcards (5.6, 15.7): seleção automática de cartões relevantes, baralhos curriculares,
 * cartões próprios e FSRS com Errei/Difícil/Bom/Fácil. Franquia diária no Gratuito.
 */
import { and, asc, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { AppError, notFound } from "@/lib/errors";
import { FSRS_VERSION, newCardState, reviewCard, previewIntervals, type StoredCardState, type UserRating } from "@/modules/reviews/fsrs";
import { consume } from "@/modules/quotas/service";
import { deriveFromFlashcard } from "@/modules/mastery/evidence";
import { recordEvidence } from "@/modules/mastery/service";
import { awardXp } from "@/modules/gamification/service";
import { getCurriculum } from "@/modules/curriculum/service";

export async function decksOverview(userId: string) {
  const db = await getDb();
  const decks = await db.select().from(schema.decks).where(or(and(isNull(schema.decks.ownerId), eq(schema.decks.status, "publicado")), eq(schema.decks.ownerId, userId)));
  const cards = await db.select({ deckId: schema.flashcards.deckId, id: schema.flashcards.id }).from(schema.flashcards).where(or(isNull(schema.flashcards.ownerId), eq(schema.flashcards.ownerId, userId)));
  const states = await db.select({ cardId: schema.flashcardStates.cardId, due: schema.flashcardStates.due }).from(schema.flashcardStates).where(eq(schema.flashcardStates.userId, userId));
  const stBy = new Map(states.map((s) => [s.cardId, s.due]));
  const now = new Date();
  return decks.map((d) => {
    const ids = cards.filter((c) => c.deckId === d.id).map((c) => c.id);
    return { ...d, total: ids.length, studied: ids.filter((i) => stBy.has(i)).length, due: ids.filter((i) => (stBy.get(i)?.getTime() ?? Infinity) <= now.getTime()).length };
  });
}

/** seleção automática: vencidos primeiro; depois novos de habilidades relevantes ainda não consolidadas */
export async function nextCards(userId: string, p: { deckId?: string; limit?: number } = {}) {
  const db = await getDb();
  const limit = p.limit ?? 20;
  const now = new Date();
  const deckCond = p.deckId ? eq(schema.flashcards.deckId, p.deckId) : undefined;
  const due = await db
    .select({ card: schema.flashcards, state: schema.flashcardStates })
    .from(schema.flashcardStates)
    .innerJoin(schema.flashcards, eq(schema.flashcards.id, schema.flashcardStates.cardId))
    .where(and(eq(schema.flashcardStates.userId, userId), lte(schema.flashcardStates.due, now), deckCond))
    .orderBy(asc(schema.flashcardStates.due))
    .limit(limit);
  let out = due.map((d) => ({ ...d.card, isNew: false }));
  if (out.length < limit) {
    const studied = db.select({ id: schema.flashcardStates.cardId }).from(schema.flashcardStates).where(eq(schema.flashcardStates.userId, userId));
    const fresh = await db
      .select()
      .from(schema.flashcards)
      .where(and(sql`${schema.flashcards.id} NOT IN (${studied})`, eq(schema.flashcards.status, "publicado"), or(isNull(schema.flashcards.ownerId), eq(schema.flashcards.ownerId, userId)), deckCond))
      .limit(200);
    const mastery = await db.select({ skillId: schema.skillMastery.skillId, state: schema.skillMastery.state }).from(schema.skillMastery).where(eq(schema.skillMastery.userId, userId));
    const mBy = new Map(mastery.map((m) => [m.skillId, m.state]));
    const tree = await getCurriculum();
    const rank = (c: typeof fresh[number]) => {
      const node = c.skillId ? tree.bySkill.get(c.skillId) : undefined;
      const rel = node?.relevance === "alta" ? 0 : node?.relevance === "media" ? 1 : 2;
      const st = c.skillId ? mBy.get(c.skillId) : undefined;
      const started = st === "em_aprendizagem" || st === "provisorio" ? 0 : st === "consolidado" ? 2 : 1;
      return started * 10 + rel;
    };
    fresh.sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
    out = out.concat(fresh.slice(0, limit - out.length).map((c) => ({ ...c, isNew: true })));
  }
  return out;
}

export async function cardPreview(userId: string, cardId: string) {
  const db = await getDb();
  const [st] = await db.select().from(schema.flashcardStates).where(and(eq(schema.flashcardStates.userId, userId), eq(schema.flashcardStates.cardId, cardId)));
  const state: StoredCardState = st ? { ...st, lastReview: st.lastReview } : newCardState(new Date());
  return previewIntervals(state, new Date());
}

export async function reviewFlashcard(userId: string, p: { cardId: string; rating: UserRating; requestId: string }) {
  const db = await getDb();
  const [card] = await db.select().from(schema.flashcards).where(and(eq(schema.flashcards.id, p.cardId), or(isNull(schema.flashcards.ownerId), eq(schema.flashcards.ownerId, userId))));
  if (!card) throw notFound("Cartão");
  const [dup] = await db.select().from(schema.flashcardReviews).where(and(eq(schema.flashcardReviews.userId, userId), eq(schema.flashcardReviews.idempotencyKey, p.requestId)));
  if (dup) return { due: (dup.stateAfter as { due: string }).due };
  if (!card.ownerId) await consume(userId, "flashcards", `fc:${p.requestId}`);
  const now = new Date();
  const [st] = await db.select().from(schema.flashcardStates).where(and(eq(schema.flashcardStates.userId, userId), eq(schema.flashcardStates.cardId, card.id)));
  const before: StoredCardState = st ? { due: st.due, stability: st.stability, difficulty: st.difficulty, scheduledDays: st.scheduledDays, learningSteps: st.learningSteps, reps: st.reps, lapses: st.lapses, state: st.state, lastReview: st.lastReview } : newCardState(now);
  const after = reviewCard(before, p.rating, now);
  const values = { due: after.due, stability: after.stability, difficulty: after.difficulty, scheduledDays: after.scheduledDays, learningSteps: after.learningSteps, reps: after.reps, lapses: after.lapses, state: after.state, lastReview: after.lastReview, fsrsVersion: FSRS_VERSION };
  await db.insert(schema.flashcardStates).values({ userId, cardId: card.id, ...values }).onConflictDoUpdate({ target: [schema.flashcardStates.userId, schema.flashcardStates.cardId], set: values });
  const [rev] = await db.insert(schema.flashcardReviews).values({ userId, cardId: card.id, rating: p.rating, stateBefore: st ? before : null, stateAfter: after, fsrsVersion: FSRS_VERSION, idempotencyKey: p.requestId, reviewedAt: now }).returning();
  if (card.skillId) {
    const ev = deriveFromFlashcard({ reviewId: rev.id, skillId: card.skillId, rating: p.rating, occurredAt: now, reps: before.reps });
    if (ev) await recordEvidence(userId, [ev]);
  }
  await awardXp(userId, "flashcard", `fc:${rev.id}`, now);
  return { due: after.due };
}

export async function createOwnCard(userId: string, p: { front: string; back: string; skillId?: string | null }) {
  const db = await getDb();
  let [deck] = await db.select().from(schema.decks).where(and(eq(schema.decks.ownerId, userId), eq(schema.decks.kind, "proprio")));
  if (!deck) [deck] = await db.insert(schema.decks).values({ title: "Meus cartões", kind: "proprio", ownerId: userId, status: "publicado", rightsStatus: "proprio" }).returning();
  const [card] = await db.insert(schema.flashcards).values({ deckId: deck.id, front: p.front.trim(), back: p.back.trim(), skillId: p.skillId ?? null, ownerId: userId }).returning();
  return card;
}

export async function deleteOwnCard(userId: string, cardId: string) {
  const db = await getDb();
  const res = await db.delete(schema.flashcards).where(and(eq(schema.flashcards.id, cardId), eq(schema.flashcards.ownerId, userId))).returning({ id: schema.flashcards.id });
  if (!res.length) throw new AppError("cartao", "Somente cartões próprios podem ser excluídos.", 403);
}

export async function deckCards(userId: string, deckId: string) {
  const db = await getDb();
  return db.select().from(schema.flashcards).where(and(eq(schema.flashcards.deckId, deckId), or(isNull(schema.flashcards.ownerId), eq(schema.flashcards.ownerId, userId))));
}

export async function dueCount(userId: string) {
  const db = await getDb();
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.flashcardStates).where(and(eq(schema.flashcardStates.userId, userId), lte(schema.flashcardStates.due, new Date())));
  return Number(r.n);
}

export async function cardsByIds(ids: string[]) {
  if (!ids.length) return [];
  const db = await getDb();
  return db.select().from(schema.flashcards).where(inArray(schema.flashcards.id, ids));
}
