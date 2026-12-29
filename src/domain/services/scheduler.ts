import {
  createEmptyCard,
  fsrs,
  Rating,
  State,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type {
  FsrsCardState,
  KanjiProgressRecord,
  MasteryStatus,
  ReviewRating,
} from '@/domain/entities/progress';

export const FSRS_REQUEST_RETENTION = 0.9;

const scheduler = fsrs({
  request_retention: FSRS_REQUEST_RETENTION, // aim for 90% recall
  enable_short_term: true,
});

export type CardStage = 'new' | 'learning' | 'relearning' | 'review';

export function isShortTermState(state: number | undefined): boolean {
  return state === State.Learning || state === State.Relearning;
}

export function getCardStage(fsrsState?: FsrsCardState): CardStage {
  if (!fsrsState || fsrsState.state === State.New) return 'new';
  if (fsrsState.state === State.Learning) return 'learning';
  if (fsrsState.state === State.Relearning) return 'relearning';
  return 'review';
}

const DAY_MS = 86_400_000;

export function toFsrsGrade(rating: ReviewRating): Grade {
  switch (rating) {
    case 'again':
      return Rating.Again;
    case 'hard':
      return Rating.Hard;
    case 'good':
      return Rating.Good;
    case 'easy':
      return Rating.Easy;
  }
}

export const newCard = (now: Date = new Date()): Card => createEmptyCard(now);

export function review(
  card: Card,
  ratingOrRemembered: ReviewRating | boolean,
  now: Date = new Date()
): Card {
  const grade =
    typeof ratingOrRemembered === 'boolean'
      ? ratingOrRemembered
        ? Rating.Good
        : Rating.Again
      : toFsrsGrade(ratingOrRemembered);
  return scheduler.next(card, now, grade).card;
}

export function previewReview(
  card: Card,
  now: Date = new Date()
): Record<ReviewRating, Card> {
  const recordLog = scheduler.repeat(card, now);
  return {
    again: recordLog[Rating.Again].card,
    hard: recordLog[Rating.Hard].card,
    good: recordLog[Rating.Good].card,
    easy: recordLog[Rating.Easy].card,
  };
}

export function serializeFsrsCard(card: Card): FsrsCardState {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    scheduled_days: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learning_steps: card.learning_steps,
    state: card.state,
    last_review: card.last_review ? card.last_review.toISOString() : undefined,
  };
}

export function deserializeFsrsCard(snapshot: FsrsCardState): Card {
  return {
    due: new Date(snapshot.due),
    stability: snapshot.stability,
    difficulty: snapshot.difficulty,
    scheduled_days: snapshot.scheduled_days,
    reps: snapshot.reps,
    lapses: snapshot.lapses,
    learning_steps: snapshot.learning_steps,
    state: snapshot.state as State,
    last_review: snapshot.last_review ? new Date(snapshot.last_review) : undefined,
  };
}

export function ensureFsrsCard(
  record: KanjiProgressRecord,
  now: Date = new Date()
): Card {
  if (record.fsrs) {
    return deserializeFsrsCard(record.fsrs);
  }

  if (record.status === 'new' || record.intervalDays <= 0) {
    return createEmptyCard(now);
  }

  const intervalDays = Math.max(1, record.intervalDays);
  const due = record.nextReviewAt ? new Date(record.nextReviewAt) : now;
  const lastReview = record.lastReviewedAt
    ? new Date(record.lastReviewedAt)
    : new Date(now.getTime() - intervalDays * DAY_MS);

  return {
    ...createEmptyCard(now),
    state: State.Review,
    scheduled_days: intervalDays,
    stability: intervalDays,
    difficulty: 5,
    reps: Math.max(1, record.attemptCount || record.correctCount || 1),
    lapses: 0,
    learning_steps: 0,
    due,
    last_review: lastReview,
  };
}

export function createFsrsStateForManualStatus(
  status: MasteryStatus,
  intervalDays: number,
  now: Date = new Date(),
  nextReviewAt?: string | null
): FsrsCardState | undefined {
  if (status === 'new') {
    return undefined;
  }

  const safeInterval = Math.max(1, intervalDays);
  const due = nextReviewAt
    ? new Date(nextReviewAt)
    : new Date(now.getTime() + safeInterval * DAY_MS);

  return serializeFsrsCard({
    ...createEmptyCard(now),
    state: State.Review,
    scheduled_days: safeInterval,
    stability: safeInterval,
    difficulty: 5,
    reps: status === 'mastered' ? 3 : 1,
    lapses: 0,
    learning_steps: 0,
    due,
    last_review: now,
  });
}
