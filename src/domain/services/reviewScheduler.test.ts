import { describe, expect, it } from 'vitest';
import {
  advanceReviewQueue,
  buildReviewQueue,
  computeReviewDayState,
  estimateReviewMinutesLabel,
  formatReviewDateLabel,
  getDailyExtraLimit,
  getDailyReviewedIds,
  getExtraReviewPresetOptions,
  getNextReviewDateKey,
  increaseDailyReviewLimit,
  isReviewDue,
  previewFlashcardRatings,
  recordDailyReviewedKanji,
  scheduleFlashcardReview,
  selectNextNewKanji,
  toLocalDateKey,
} from '@/domain/services/reviewScheduler';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';

function makeKanji(
  id: string,
  character: string,
  learningOrder: number,
  jlptLevel: 'N5' | 'N4' = 'N5'
): KanjiEntry {
  return {
    id,
    character,
    unicode: '04e00',
    meanings: [id],
    onyomi: ['オン'],
    kunyomi: ['くん'],
    strokeCount: 3,
    jlptLevel,
    grade: 1,
    frequency: 10,
    learningOrder,
    category: 'Foundations',
    radical: '一',
    mnemonic: 'Test',
    examples: [],
  };
}

function makeProgress(
  kanjiId: string,
  overrides: Partial<KanjiProgressRecord> = {}
): KanjiProgressRecord {
  return {
    kanjiId,
    status: 'learning',
    correctCount: 0,
    attemptCount: 0,
    intervalDays: 1,
    nextReviewAt: null,
    lastReviewedAt: null,
    inStudyList: false,
    ...overrides,
  };
}

describe('reviewScheduler due checks and queue building', () => {
  it('evaluates due dates strictly by local calendar date and excludes new kanji', () => {
    const now = new Date(2026, 11, 16, 8, 30, 0);
    const laterTodayLocal = new Date(2026, 11, 16, 22, 0, 0).toISOString();
    const yesterdayLocal = new Date(2026, 11, 15, 23, 0, 0).toISOString();
    const tomorrowLocal = new Date(2026, 11, 17, 1, 0, 0).toISOString();

    expect(
      isReviewDue(makeProgress('a', { status: 'new', nextReviewAt: yesterdayLocal }), now)
    ).toBe(false);
    expect(
      isReviewDue(makeProgress('b', { status: 'learning', nextReviewAt: laterTodayLocal }), now)
    ).toBe(true);
    expect(
      isReviewDue(makeProgress('c', { status: 'mastered', nextReviewAt: yesterdayLocal }), now)
    ).toBe(true);
    expect(
      isReviewDue(makeProgress('d', { status: 'learning', nextReviewAt: tomorrowLocal }), now)
    ).toBe(false);
  });

  it('orders queue most overdue first and enforces the daily limit', () => {
    const now = new Date(2026, 11, 16, 10, 0, 0);
    const deck = [
      makeKanji('k1', '一', 1),
      makeKanji('k2', '二', 2),
      makeKanji('k3', '三', 3),
      makeKanji('k4', '四', 4),
    ];

    const progress: Record<string, KanjiProgressRecord> = {
      k1: makeProgress('k1', {
        status: 'learning',
        nextReviewAt: new Date(2026, 11, 16, 9, 0, 0).toISOString(),
      }),
      k2: makeProgress('k2', {
        status: 'learning',
        nextReviewAt: new Date(2026, 11, 12, 9, 0, 0).toISOString(),
      }),
      k3: makeProgress('k3', {
        status: 'mastered',
        nextReviewAt: new Date(2026, 11, 14, 9, 0, 0).toISOString(),
      }),
      k4: makeProgress('k4', {
        status: 'new',
      }),
    };

    const limited = buildReviewQueue(deck, progress, 2, now);
    expect(limited.map((k) => k.id)).toEqual(['k2', 'k3']);

    const full = buildReviewQueue(deck, progress, 20, now);
    expect(full.map((k) => k.id)).toEqual(['k2', 'k3', 'k1']);
  });
});

describe('reviewScheduler FSRS intervals, mastery, and retries', () => {
  it('progresses intervals via ts-fsrs ratings (Again/Hard/Good/Easy) and marks mastered at streak 3 or high-interval Easy', () => {
    let now = new Date(2026, 11, 16, 14, 0, 0);
    let rec = makeProgress('k1', { status: 'learning', correctCount: 0, intervalDays: 0 });

    const previews = previewFlashcardRatings(rec, now);
    expect(previews.again.days).toBe(1);
    expect(previews.hard.days).toBeGreaterThanOrEqual(1);
    expect(previews.good.days).toBeGreaterThanOrEqual(previews.hard.days);
    expect(previews.easy.days).toBeGreaterThan(previews.good.days);

    // 1st review: Good
    rec = scheduleFlashcardReview(rec, 'good', { now });
    const firstInterval = rec.intervalDays;
    expect(firstInterval).toBe(previews.good.days);
    expect(rec.correctCount).toBe(1);
    expect(rec.status).toBe('learning');
    expect(rec.fsrs).toBeDefined();
    expect(toLocalDateKey(rec.nextReviewAt!)).toBe(
      toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + firstInterval))
    );

    // 2nd review on its due date: Hard keeps learning and advances interval
    now = new Date(now.getFullYear(), now.getMonth(), now.getDate() + firstInterval, 14, 0, 0);
    rec = scheduleFlashcardReview(rec, 'hard', { now });
    expect(rec.intervalDays).toBeGreaterThan(firstInterval);
    expect(rec.correctCount).toBe(2);
    expect(rec.status).toBe('learning');

    // 3rd review on its due date: Good reaches streak 3 -> mastered
    now = new Date(now.getFullYear(), now.getMonth(), now.getDate() + rec.intervalDays, 14, 0, 0);
    const prevInterval = rec.intervalDays;
    rec = scheduleFlashcardReview(rec, 'good', { now });
    expect(rec.intervalDays).toBeGreaterThan(prevInterval);
    expect(rec.correctCount).toBe(3);
    expect(rec.status).toBe('mastered');

    // Easy on a fresh card immediately reaches mastered when scheduled interval >= 7d
    const freshEasy = scheduleFlashcardReview(
      makeProgress('k2', { status: 'learning', correctCount: 0, intervalDays: 0 }),
      'easy',
      { now: new Date(2026, 11, 16, 14, 0, 0) }
    );
    expect(freshEasy.intervalDays).toBeGreaterThanOrEqual(7);
    expect(freshEasy.status).toBe('mastered');
  });

  it('resets streak to 0, sets 1 day interval and learning status on Again, and keeps schedule unchanged on retry', () => {
    const now = new Date(2026, 11, 16, 14, 0, 0);
    const mastered = makeProgress('k1', {
      status: 'mastered',
      correctCount: 4,
      attemptCount: 4,
      intervalDays: 14,
      nextReviewAt: new Date(2026, 11, 16, 0, 0, 0).toISOString(),
    });

    const afterAgain = scheduleFlashcardReview(mastered, 'again', { now });
    expect(afterAgain.intervalDays).toBeGreaterThanOrEqual(1);
    expect(afterAgain.intervalDays).toBeLessThan(mastered.intervalDays);
    expect(afterAgain.correctCount).toBe(0);
    expect(afterAgain.status).toBe('learning');
    expect(afterAgain.fsrs).toBeDefined();
    expect(toLocalDateKey(afterAgain.nextReviewAt!)).toBe(
      toLocalDateKey(
        new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + afterAgain.intervalDays
        )
      )
    );

    const afterRetryGood = scheduleFlashcardReview(afterAgain, 'good', {
      isRetry: true,
      now,
    });
    expect(afterRetryGood).toEqual(afterAgain);
  });

  it('re-queues an Again kanji once at the end and does not re-queue retries', () => {
    const initialQueue = [
      { kanjiId: 'k1', isRetry: false },
      { kanjiId: 'k2', isRetry: false },
    ];

    const step1 = advanceReviewQueue(initialQueue, 0, 'again');
    expect(step1.nextCursor).toBe(1);
    expect(step1.nextQueue).toEqual([
      { kanjiId: 'k1', isRetry: false },
      { kanjiId: 'k2', isRetry: false },
      { kanjiId: 'k1', isRetry: true },
    ]);

    const step2 = advanceReviewQueue(step1.nextQueue, 1, 'good');
    expect(step2.nextCursor).toBe(2);
    expect(step2.nextQueue.length).toBe(3);

    const step3 = advanceReviewQueue(step2.nextQueue, 2, 'again');
    expect(step3.nextCursor).toBe(3);
    expect(step3.nextQueue.length).toBe(3);
  });

  it('finds next upcoming review date and formats estimates cleanly', () => {
    const now = new Date(2026, 11, 16, 10, 0, 0);
    const deck = [makeKanji('k1', '一', 1), makeKanji('k2', '二', 2)];
    const progress = {
      k1: makeProgress('k1', {
        status: 'learning',
        nextReviewAt: new Date(2026, 11, 18, 0, 0, 0).toISOString(),
      }),
      k2: makeProgress('k2', {
        status: 'mastered',
        nextReviewAt: new Date(2026, 11, 17, 0, 0, 0).toISOString(),
      }),
    };

    const nextKey = getNextReviewDateKey(deck, progress, now);
    expect(nextKey).toBe('2026-12-17');
    expect(formatReviewDateLabel(nextKey, now)).toContain('Tomorrow');
    expect(estimateReviewMinutesLabel(3)).toBe('~1 min');
    expect(estimateReviewMinutesLabel(1)).toBe('< 1 min');
  });
});

describe('computeReviewDayState and midnight reset', () => {
  const deck = [
    makeKanji('k1', '一', 1, 'N5'),
    makeKanji('k2', '二', 2, 'N5'),
    makeKanji('k3', '三', 3, 'N5'),
    makeKanji('k4', '四', 4, 'N5'),
    makeKanji('n4-a', '心', 10, 'N4'),
  ];

  it('returns no-started when user has not started any kanji yet and selects Study List before goal', () => {
    const progress = {
      'n4-a': makeProgress('n4-a', { status: 'new', inStudyList: true }),
    };

    const state = computeReviewDayState({
      allKanji: deck,
      progress,
      goalType: 'jlpt-n5',
      dailyLimit: 20,
      now: new Date(2026, 11, 16, 9, 0, 0),
    });

    expect(state.status).toBe('no-started');
    expect(state.startedCount).toBe(0);
    expect(state.nextNewKanji?.id).toBe('n4-a');

    // Without Study List new kanji, selects from current goal in learning order
    const fallbackNew = selectNextNewKanji(deck, 'jlpt-n5', {});
    expect(fallbackNew?.id).toBe('k1');
  });

  it('returns reviews-available bounded by remaining daily limit across sessions', () => {
    const now = new Date(2026, 11, 16, 10, 0, 0);
    const dueIso = new Date(2026, 11, 16, 0, 0, 0).toISOString();
    const progress = {
      k1: makeProgress('k1', { status: 'learning', nextReviewAt: dueIso }),
      k2: makeProgress('k2', { status: 'learning', nextReviewAt: dueIso }),
      k3: makeProgress('k3', { status: 'learning', nextReviewAt: dueIso }),
    };

    // Daily limit 3, already reviewed 1 unique kanji earlier today -> 2 remaining
    const state = computeReviewDayState({
      allKanji: deck,
      progress,
      goalType: 'jlpt-n5',
      dailyLimit: 3,
      dailyReviewTracker: { dateKey: '2026-12-16', kanjiIds: ['k4'] },
      now,
    });

    expect(state.status).toBe('reviews-available');
    expect(state.reviewedTodayCount).toBe(1);
    expect(state.remainingLimit).toBe(2);
    expect(state.dueWithinLimitCount).toBe(2);
    expect(state.dueWithinLimitEntries.map((k) => k.id)).toEqual(['k1', 'k2']);
  });

  it('returns daily-goal-done when limit is reached and more reviews are still waiting', () => {
    const now = new Date(2026, 11, 16, 18, 0, 0);
    const dueIso = new Date(2026, 11, 16, 0, 0, 0).toISOString();
    const progress = {
      k1: makeProgress('k1', { status: 'learning', nextReviewAt: dueIso }),
      k2: makeProgress('k2', { status: 'learning', nextReviewAt: dueIso }),
      k3: makeProgress('k3', { status: 'learning', nextReviewAt: dueIso }),
    };

    const state = computeReviewDayState({
      allKanji: deck,
      progress,
      goalType: 'jlpt-n5',
      dailyLimit: 2,
      dailyReviewTracker: { dateKey: '2026-12-16', kanjiIds: ['k4', 'n4-a'] },
      now,
    });

    expect(state.status).toBe('daily-goal-done');
    expect(state.waitingCount).toBe(3);
    expect(state.allDueEntries.length).toBe(3);
    expect(state.extraLimit).toBe(0);
    expect(state.effectiveDailyLimit).toBe(2);
  });

  it('returns all-caught-up when started kanji > 0 and nothing is due today, including next review count and hidden study-new when exhausted', () => {
    const now = new Date(2026, 11, 16, 20, 0, 0);
    const tomorrowIso = new Date(2026, 11, 17, 0, 0, 0).toISOString();
    const twoDaysIso = new Date(2026, 11, 18, 0, 0, 0).toISOString();

    const progress = {
      k1: makeProgress('k1', { status: 'mastered', nextReviewAt: tomorrowIso }),
      k2: makeProgress('k2', { status: 'mastered', nextReviewAt: tomorrowIso }),
      k3: makeProgress('k3', { status: 'mastered', nextReviewAt: twoDaysIso }),
      k4: makeProgress('k4', { status: 'mastered', nextReviewAt: twoDaysIso }),
    };
    const logs: Record<string, ActivityLogRecord> = {
      '2026-12-15': { dateKey: '2026-12-15', reviewedCount: 4, learnedCount: 0 },
      '2026-12-16': { dateKey: '2026-12-16', reviewedCount: 2, learnedCount: 0 },
    };

    const state = computeReviewDayState({
      allKanji: deck,
      progress,
      goalType: 'jlpt-n5',
      dailyLimit: 20,
      dailyReviewTracker: { dateKey: '2026-12-16', kanjiIds: ['k1', 'k2'] },
      activityLogs: logs,
      now,
    });

    expect(state.status).toBe('all-caught-up');
    expect(state.reviewedTodayCount).toBe(2);
    expect(state.streakDays).toBe(2);
    expect(state.nextReviewDateKey).toBe('2026-12-17');
    expect(state.nextReviewCount).toBe(2);
    // All N5 kanji are mastered and n4-a is neither in Study List nor N5 goal
    expect(state.nextNewKanji).toBeNull();
  });

  it('tracks unique kanji without counting retries and resets cleanly after midnight', () => {
    let tracker = recordDailyReviewedKanji(null, 'k1', '2026-12-16', false);
    tracker = recordDailyReviewedKanji(tracker, 'k1', '2026-12-16', true); // retry ignored
    tracker = recordDailyReviewedKanji(tracker, 'k1', '2026-12-16', false); // duplicate ignored
    tracker = recordDailyReviewedKanji(tracker, 'k2', '2026-12-16', false);

    expect(getDailyReviewedIds(tracker, '2026-12-16')).toEqual(['k1', 'k2']);

    // Midnight passes to 2026-12-17 -> reviewed today resets to 0 and yesterday's cards due tomorrow become available
    expect(getDailyReviewedIds(tracker, '2026-12-17')).toEqual([]);

    const dec17Morning = new Date(2026, 11, 17, 0, 5, 0);
    const tomorrowIso = new Date(2026, 11, 17, 0, 0, 0).toISOString();
    const progress = {
      k1: makeProgress('k1', { status: 'learning', nextReviewAt: tomorrowIso }),
      k2: makeProgress('k2', { status: 'learning', nextReviewAt: tomorrowIso }),
    };

    const nextDayState = computeReviewDayState({
      allKanji: deck,
      progress,
      goalType: 'jlpt-n5',
      dailyLimit: 2,
      dailyReviewTracker: tracker, // still stamped 2026-12-16!
      now: dec17Morning,
    });

    expect(nextDayState.reviewedTodayCount).toBe(0);
    expect(nextDayState.remainingLimit).toBe(2);
    expect(nextDayState.extraLimit).toBe(0);
    expect(nextDayState.effectiveDailyLimit).toBe(2);
    expect(nextDayState.status).toBe('reviews-available');
    expect(nextDayState.dueWithinLimitCount).toBe(2);
  });

  it('increases today-only extraLimit, preserves it across answers, updates remainingLimit mid-batch, and resets at midnight', () => {
    const dec16Evening = new Date(2026, 11, 16, 19, 0, 0);
    const dueIso = new Date(2026, 11, 16, 0, 0, 0).toISOString();
    const progress = {
      k1: makeProgress('k1', { status: 'learning', nextReviewAt: dueIso }),
      k2: makeProgress('k2', { status: 'learning', nextReviewAt: dueIso }),
      k3: makeProgress('k3', { status: 'learning', nextReviewAt: dueIso }),
      k4: makeProgress('k4', { status: 'learning', nextReviewAt: dueIso }),
    };

    // Base daily limit 2 already reached -> 4 waiting
    let tracker = increaseDailyReviewLimit(
      { dateKey: '2026-12-16', kanjiIds: ['n4-a', 'k1'] },
      3,
      '2026-12-16'
    );
    expect(getDailyExtraLimit(tracker, '2026-12-16')).toBe(3);

    // Completing 1 extra card preserves extraLimit and leaves 2 remaining (2 + 3 - 3 = 2)
    tracker = recordDailyReviewedKanji(tracker, 'k2', '2026-12-16', false);
    expect(getDailyExtraLimit(tracker, '2026-12-16')).toBe(3);

    const midBatchState = computeReviewDayState({
      allKanji: deck,
      progress: {
        ...progress,
        k1: makeProgress('k1', {
          status: 'learning',
          nextReviewAt: new Date(2026, 11, 18, 0, 0, 0).toISOString(),
        }),
        k2: makeProgress('k2', {
          status: 'learning',
          nextReviewAt: new Date(2026, 11, 18, 0, 0, 0).toISOString(),
        }),
      },
      goalType: 'jlpt-n5',
      dailyLimit: 2,
      dailyReviewTracker: tracker,
      now: dec16Evening,
    });

    expect(midBatchState.status).toBe('reviews-available');
    expect(midBatchState.dailyLimit).toBe(2);
    expect(midBatchState.extraLimit).toBe(3);
    expect(midBatchState.effectiveDailyLimit).toBe(5);
    expect(midBatchState.reviewedTodayCount).toBe(3);
    expect(midBatchState.remainingLimit).toBe(2);
    expect(midBatchState.dueWithinLimitEntries.map((k) => k.id)).toEqual(['k3', 'k4']);

    // Preset generation respects user dailyLimit and waitingCount
    expect(getExtraReviewPresetOptions(5, 12)).toEqual([5, 10, 12]);
    expect(getExtraReviewPresetOptions(5, 3)).toEqual([3]);

    // Next day resets extraLimit back to 0 so base dailyLimit = 2 applies again
    const dec17Morning = new Date(2026, 11, 17, 8, 0, 0);
    expect(getDailyExtraLimit(tracker, '2026-12-17')).toBe(0);
    const nextDayState = computeReviewDayState({
      allKanji: deck,
      progress,
      goalType: 'jlpt-n5',
      dailyLimit: 2,
      dailyReviewTracker: tracker,
      now: dec17Morning,
    });
    expect(nextDayState.extraLimit).toBe(0);
    expect(nextDayState.effectiveDailyLimit).toBe(2);
    expect(nextDayState.remainingLimit).toBe(2);
  });
});
