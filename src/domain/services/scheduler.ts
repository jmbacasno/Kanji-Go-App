import {
  createEmptyCard,
  fsrs,
  Rating,
  State,
  type Card,
  type Grade,
} from 'ts-fsrs';
import type {
  FsrsCard,
  KanjiProgress,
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

export function getCardStage(fsrsCard?: FsrsCard): CardStage {
  if (!fsrsCard || fsrsCard.state === State.New) return 'new';
  if (fsrsCard.state === State.Learning) return 'learning';
  if (fsrsCard.state === State.Relearning) return 'relearning';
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

export function serializeFsrsCard(card: Card): FsrsCard {
  return {
    state: card.state,
    dueAt: card.due.toISOString(),
    lastReviewAt: card.last_review ? card.last_review.toISOString() : null,
    intervalDays: card.scheduled_days,
    stability: card.stability,
    difficulty: card.difficulty,
    reps: card.reps,
    lapses: card.lapses,
    learningSteps: card.learning_steps,
  };
}

export function deserializeFsrsCard(snapshot: FsrsCard): Card {
  return {
    due: new Date(snapshot.dueAt),
    stability: snapshot.stability,
    difficulty: snapshot.difficulty,
    scheduled_days: snapshot.intervalDays,
    reps: snapshot.reps,
    lapses: snapshot.lapses,
    learning_steps: snapshot.learningSteps,
    state: snapshot.state as State,
    last_review: snapshot.lastReviewAt ? new Date(snapshot.lastReviewAt) : undefined,
  };
}

export function ensureFsrsCard(
  record: KanjiProgress,
  now: Date = new Date()
): Card {
  if (record.fsrsCard) {
    return deserializeFsrsCard(record.fsrsCard);
  }

  return createEmptyCard(now);
}

export function createFsrsStateForManualStatus(
  status: MasteryStatus,
  intervalDays: number,
  now: Date = new Date(),
  nextReviewAt?: string | null
): FsrsCard | undefined {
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
