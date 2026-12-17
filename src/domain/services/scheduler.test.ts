import { describe, expect, it } from 'vitest';
import {
  FSRS_REQUEST_RETENTION,
  deserializeFsrsCard,
  ensureFsrsCard,
  formatIntervalDays,
  newCard,
  previewReview,
  review,
  serializeFsrsCard,
} from '@/domain/services/scheduler';
import type { KanjiProgressRecord } from '@/domain/entities/progress';

describe('FSRS domain scheduler', () => {
  it('targets 90% recall and schedules monotonic Again < Hard < Good < Easy intervals', () => {
    expect(FSRS_REQUEST_RETENTION).toBe(0.9);
    const now = new Date(2026, 11, 16, 10, 0, 0);
    const card = newCard(now);

    const previews = previewReview(card, now);
    expect(previews.again.scheduled_days).toBeLessThanOrEqual(
      previews.hard.scheduled_days
    );
    expect(previews.hard.scheduled_days).toBeLessThanOrEqual(
      previews.good.scheduled_days
    );
    expect(previews.good.scheduled_days).toBeLessThan(
      previews.easy.scheduled_days
    );

    const afterGood = review(card, 'good', now);
    const afterBoolGood = review(card, true, now);
    expect(afterGood.scheduled_days).toBe(afterBoolGood.scheduled_days);
    expect(afterGood.stability).toBeCloseTo(afterBoolGood.stability, 6);

    const afterAgain = review(card, 'again', now);
    const afterBoolAgain = review(card, false, now);
    expect(afterAgain.scheduled_days).toBe(afterBoolAgain.scheduled_days);
    expect(afterAgain.scheduled_days).toBe(1);
  });

  it('round-trips serialized FSRS card state without losing memory parameters', () => {
    const now = new Date(2026, 11, 16, 14, 0, 0);
    const reviewed = review(newCard(now), 'good', now);
    const snapshot = serializeFsrsCard(reviewed);

    expect(typeof snapshot.due).toBe('string');
    expect(typeof snapshot.last_review).toBe('string');

    const hydrated = deserializeFsrsCard(snapshot);
    expect(hydrated.due.toISOString()).toBe(reviewed.due.toISOString());
    expect(hydrated.last_review?.toISOString()).toBe(
      reviewed.last_review?.toISOString()
    );
    expect(hydrated.stability).toBeCloseTo(reviewed.stability, 6);
    expect(hydrated.difficulty).toBeCloseTo(reviewed.difficulty, 6);
  });

  it('synthesizes a calibrated FSRS card for legacy progress records without fsrs metadata', () => {
    const now = new Date(2026, 11, 16, 10, 0, 0);
    const legacyRecord: KanjiProgressRecord = {
      kanjiId: 'legacy-1',
      status: 'mastered',
      correctCount: 3,
      attemptCount: 3,
      intervalDays: 7,
      nextReviewAt: new Date(2026, 11, 16, 0, 0, 0).toISOString(),
      lastReviewedAt: new Date(2026, 11, 9, 10, 0, 0).toISOString(),
      inStudyList: false,
    };

    const card = ensureFsrsCard(legacyRecord, now);
    const previews = previewReview(card, now);

    expect(previews.again.scheduled_days).toBe(1);
    expect(previews.good.scheduled_days).toBeGreaterThan(
      previews.hard.scheduled_days
    );
    expect(previews.easy.scheduled_days).toBeGreaterThan(
      previews.good.scheduled_days
    );
  });

  it('formats day, month, and year intervals cleanly', () => {
    expect(formatIntervalDays(1)).toBe('1d');
    expect(formatIntervalDays(14)).toBe('14d');
    expect(formatIntervalDays(30)).toBe('1mo');
    expect(formatIntervalDays(57)).toBe('1.9mo');
    expect(formatIntervalDays(365)).toBe('1y');
    expect(formatIntervalDays(586)).toBe('1.6y');
  });
});
