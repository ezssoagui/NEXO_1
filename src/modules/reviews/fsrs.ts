/**
 * FSRS via ts-fsrs (5.6, 15.7). Estado individual por cartão, histórico e reprocessamento.
 * Errei/Difícil/Bom/Fácil → Again/Hard/Good/Easy. Fuzz desativado para reprocessamento determinístico.
 */
import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from "ts-fsrs";

export const FSRS_VERSION = "ts-fsrs@6.0.1/params-default/fuzz-off";
const scheduler = fsrs(generatorParameters({ enable_fuzz: false }));

export type UserRating = 1 | 2 | 3 | 4;
export const RATING_LABEL: Record<UserRating, string> = { 1: "Errei", 2: "Difícil", 3: "Bom", 4: "Fácil" };
const MAP: Record<UserRating, Grade> = { 1: Rating.Again, 2: Rating.Hard, 3: Rating.Good, 4: Rating.Easy };

export type StoredCardState = {
  due: Date;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview: Date | null;
};

export function newCardState(now: Date): StoredCardState {
  return fromCard(createEmptyCard(now));
}

function toCard(s: StoredCardState): Card {
  return {
    due: s.due,
    stability: s.stability,
    difficulty: s.difficulty,
    elapsed_days: 0,
    scheduled_days: s.scheduledDays,
    learning_steps: s.learningSteps,
    reps: s.reps,
    lapses: s.lapses,
    state: s.state as State,
    last_review: s.lastReview ?? undefined,
  } as Card;
}

function fromCard(c: Card): StoredCardState {
  return {
    due: c.due,
    stability: c.stability,
    difficulty: c.difficulty,
    scheduledDays: c.scheduled_days,
    learningSteps: c.learning_steps ?? 0,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state,
    lastReview: c.last_review ?? null,
  };
}

export function reviewCard(state: StoredCardState, rating: UserRating, now: Date): StoredCardState {
  return fromCard(scheduler.next(toCard(state), now, MAP[rating]).card);
}

/** prévia dos próximos intervalos por botão (exibida após virar o cartão) */
export function previewIntervals(state: StoredCardState, now: Date): Record<UserRating, Date> {
  const out = {} as Record<UserRating, Date>;
  for (const r of [1, 2, 3, 4] as UserRating[]) out[r] = reviewCard(state, r, now).due;
  return out;
}
