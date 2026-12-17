import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { GoalType, KanjiEntry } from '@/domain/entities/kanji';
import type {
  DailyReviewTracker,
  KanjiProgressRecord,
  MasteryStatus,
  ReviewRating,
} from '@/domain/entities/progress';
import { computeStreakStats } from '@/domain/services/homeStats';
import {
  ensureFsrsCard,
  formatIntervalDays,
  previewReview,
  review,
  serializeFsrsCard,
} from '@/domain/services/scheduler';
import { getCumulativeKanjiForGoal } from '@/domain/services/studyGoals';

export const MASTERED_STREAK_THRESHOLD = 3;
export const DEFAULT_REVIEW_DAILY_LIMIT = 20;

export interface ReviewQueueItem {
  kanjiId: string;
  isRetry: boolean;
}

export type ReviewDayStatus =
  | 'no-started'
  | 'reviews-available'
  | 'daily-goal-done'
  | 'all-caught-up';

export interface ReviewDayState {
  status: ReviewDayStatus;
  todayKey: string;
  dailyLimit: number;
  extraLimit: number;
  effectiveDailyLimit: number;
  reviewedTodayCount: number;
  remainingLimit: number;
  startedCount: number;
  totalDueCount: number;
  dueWithinLimitCount: number;
  dueWithinLimitEntries: KanjiEntry[];
  allDueEntries: KanjiEntry[];
  waitingCount: number;
  nextReviewDateKey: string | null;
  nextReviewDateLabel: string | null;
  nextReviewCount: number;
  streakDays: number;
  nextNewKanji: KanjiEntry | null;
}

export function toLocalDateKey(input: Date | string = new Date()): string {
  if (typeof input === 'string') {
    const bareDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.trim());
    if (bareDateMatch) {
      const y = Number(bareDateMatch[1]);
      const m = Number(bareDateMatch[2]);
      const d = Number(bareDateMatch[3]);
      return formatDateParts(new Date(y, m - 1, d));
    }
    const parsed = new Date(input);
    if (!Number.isNaN(parsed.getTime())) {
      return formatDateParts(parsed);
    }
  }
  if (input instanceof Date && !Number.isNaN(input.getTime())) {
    return formatDateParts(input);
  }
  return formatDateParts(new Date());
}

function formatDateParts(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addLocalDaysIso(now: Date, days: number): string {
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + days,
    0,
    0,
    0,
    0
  );
  return target.toISOString();
}

export function getDailyReviewedIds(
  tracker: DailyReviewTracker | null | undefined,
  todayKey: string = toLocalDateKey()
): string[] {
  if (!tracker || tracker.dateKey !== todayKey) {
    return [];
  }
  return Array.from(new Set(tracker.kanjiIds));
}

export function getDailyExtraLimit(
  tracker: DailyReviewTracker | null | undefined,
  todayKey: string = toLocalDateKey()
): number {
  if (!tracker || tracker.dateKey !== todayKey) {
    return 0;
  }
  const raw = tracker.extraLimit ?? 0;
  return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
}

export function increaseDailyReviewLimit(
  tracker: DailyReviewTracker | null | undefined,
  amount: number,
  todayKey: string = toLocalDateKey()
): DailyReviewTracker {
  const currentIds = getDailyReviewedIds(tracker, todayKey);
  const currentExtra = getDailyExtraLimit(tracker, todayKey);
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  return {
    dateKey: todayKey,
    kanjiIds: currentIds,
    extraLimit: currentExtra + safeAmount,
  };
}

export function getExtraReviewPresetOptions(
  dailyLimit: number,
  waitingCount: number
): number[] {
  if (waitingCount <= 0) return [];
  const baseLimit = Math.max(1, Math.floor(dailyLimit || DEFAULT_REVIEW_DAILY_LIMIT));
  const candidates = [baseLimit, baseLimit * 2, 10, 20]
    .filter((value) => value > 0 && value < waitingCount);
  const uniqueSmaller = Array.from(new Set(candidates))
    .sort((a, b) => a - b)
    .slice(0, 3);
  return [...uniqueSmaller, waitingCount];
}

export function recordDailyReviewedKanji(
  tracker: DailyReviewTracker | null | undefined,
  kanjiId: string,
  todayKey: string = toLocalDateKey(),
  isRetry: boolean = false
): DailyReviewTracker {
  const currentIds = getDailyReviewedIds(tracker, todayKey);
  const currentExtra = getDailyExtraLimit(tracker, todayKey);
  const nextIds =
    isRetry || currentIds.includes(kanjiId)
      ? currentIds
      : [...currentIds, kanjiId];

  return currentExtra > 0
    ? {
        dateKey: todayKey,
        kanjiIds: nextIds,
        extraLimit: currentExtra,
      }
    : {
        dateKey: todayKey,
        kanjiIds: nextIds,
      };
}

export function isReviewDue(
  record: KanjiProgressRecord | undefined,
  now: Date = new Date()
): boolean {
  if (!record || record.status === 'new') return false;
  if (!record.nextReviewAt) return true;
  const dueKey = toLocalDateKey(record.nextReviewAt);
  const todayKey = toLocalDateKey(now);
  return dueKey <= todayKey;
}

export function buildReviewQueue(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  limit: number = DEFAULT_REVIEW_DAILY_LIMIT,
  now: Date = new Date()
): KanjiEntry[] {
  const safeLimit = Math.max(0, limit);
  if (safeLimit === 0) return [];
  const todayKey = toLocalDateKey(now);

  const dueEntries = allKanji.filter((k) =>
    isReviewDue(progress[k.id], now)
  );

  dueEntries.sort((a, b) => {
    const recA = progress[a.id];
    const recB = progress[b.id];
    const keyA = recA?.nextReviewAt ? toLocalDateKey(recA.nextReviewAt) : todayKey;
    const keyB = recB?.nextReviewAt ? toLocalDateKey(recB.nextReviewAt) : todayKey;

    if (keyA !== keyB) {
      return keyA.localeCompare(keyB);
    }

    const tsA = recA?.nextReviewAt ? Date.parse(recA.nextReviewAt) : Number.MAX_SAFE_INTEGER;
    const tsB = recB?.nextReviewAt ? Date.parse(recB.nextReviewAt) : Number.MAX_SAFE_INTEGER;
    if (tsA !== tsB) {
      return tsA - tsB;
    }

    const orderA = a.learningOrder ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.learningOrder ?? Number.MAX_SAFE_INTEGER;
    return orderA - orderB;
  });

  return dueEntries.slice(0, safeLimit);
}

export function selectNextNewKanji(
  allKanji: readonly KanjiEntry[],
  goalType: GoalType,
  progress: Record<string, KanjiProgressRecord>
): KanjiEntry | null {
  const sortByOrder = (a: KanjiEntry, b: KanjiEntry) =>
    (a.learningOrder ?? Number.MAX_SAFE_INTEGER) -
    (b.learningOrder ?? Number.MAX_SAFE_INTEGER);

  const studyListNew = [...allKanji]
    .filter(
      (k) =>
        progress[k.id]?.inStudyList === true &&
        (progress[k.id]?.status ?? 'new') === 'new'
    )
    .sort(sortByOrder);

  if (studyListNew.length > 0) {
    return studyListNew[0];
  }

  const goalNew = getCumulativeKanjiForGoal(goalType, allKanji)
    .filter((k) => (progress[k.id]?.status ?? 'new') === 'new')
    .sort(sortByOrder);

  return goalNew[0] ?? null;
}

export function getNextReviewSummary(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  now: Date = new Date()
): { dateKey: string | null; dateLabel: string | null; count: number } {
  const todayKey = toLocalDateKey(now);
  const futureCounts = new Map<string, number>();
  let earliestFuture: string | null = null;

  for (const k of allKanji) {
    const rec = progress[k.id];
    if (!rec || rec.status === 'new' || !rec.nextReviewAt) continue;
    const dateKey = toLocalDateKey(rec.nextReviewAt);
    if (dateKey > todayKey) {
      futureCounts.set(dateKey, (futureCounts.get(dateKey) ?? 0) + 1);
      if (earliestFuture === null || dateKey < earliestFuture) {
        earliestFuture = dateKey;
      }
    }
  }

  if (!earliestFuture) {
    return { dateKey: null, dateLabel: null, count: 0 };
  }

  return {
    dateKey: earliestFuture,
    dateLabel: formatReviewDateLabel(earliestFuture, now),
    count: futureCounts.get(earliestFuture) ?? 0,
  };
}

export function getNextReviewDateKey(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  now: Date = new Date()
): string | null {
  return getNextReviewSummary(allKanji, progress, now).dateKey;
}

export function formatReviewDateLabel(
  dateKey: string | null,
  now: Date = new Date()
): string | null {
  if (!dateKey) return null;
  const todayKey = toLocalDateKey(now);
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowKey = toLocalDateKey(tomorrow);

  const [y, m, d] = dateKey.split('-').map(Number);
  const formatted = new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: y !== now.getFullYear() ? 'numeric' : undefined,
  });

  if (dateKey <= todayKey) return `Today (${formatted})`;
  if (dateKey === tomorrowKey) return `Tomorrow (${formatted})`;
  return formatted;
}

export function computeReviewDayState(params: {
  allKanji: readonly KanjiEntry[];
  progress: Record<string, KanjiProgressRecord>;
  goalType: GoalType;
  dailyLimit?: number;
  dailyReviewTracker?: DailyReviewTracker | null;
  activityLogs?: Record<string, ActivityLogRecord>;
  streakDays?: number;
  now?: Date;
}): ReviewDayState {
  const {
    allKanji,
    progress,
    goalType,
    dailyLimit = DEFAULT_REVIEW_DAILY_LIMIT,
    dailyReviewTracker,
    activityLogs,
    streakDays,
    now = new Date(),
  } = params;

  const todayKey = toLocalDateKey(now);
  const baseDailyLimit = Math.max(1, dailyLimit || DEFAULT_REVIEW_DAILY_LIMIT);
  const extraLimit = getDailyExtraLimit(dailyReviewTracker, todayKey);
  const effectiveDailyLimit = baseDailyLimit + extraLimit;
  const reviewedTodayIds = getDailyReviewedIds(dailyReviewTracker, todayKey);
  const reviewedTodayCount = reviewedTodayIds.length;
  const remainingLimit = Math.max(0, effectiveDailyLimit - reviewedTodayCount);

  const startedCount = allKanji.reduce((count, k) => {
    const st = progress[k.id]?.status ?? 'new';
    return st !== 'new' ? count + 1 : count;
  }, 0);

  const allDueEntries = buildReviewQueue(
    allKanji,
    progress,
    allKanji.length || 1,
    now
  );
  const totalDueCount = allDueEntries.length;
  const dueWithinLimitEntries = allDueEntries.slice(0, remainingLimit);

  const nextNewKanji = selectNextNewKanji(allKanji, goalType, progress);
  const nextReview = getNextReviewSummary(allKanji, progress, now);

  const computedStreak =
    activityLogs !== undefined
      ? computeStreakStats(activityLogs, todayKey).streakDays
      : streakDays ?? 0;

  let status: ReviewDayStatus;
  if (startedCount === 0) {
    status = 'no-started';
  } else if (totalDueCount === 0) {
    status = 'all-caught-up';
  } else if (remainingLimit > 0) {
    status = 'reviews-available';
  } else {
    status = 'daily-goal-done';
  }

  return {
    status,
    todayKey,
    dailyLimit: baseDailyLimit,
    extraLimit,
    effectiveDailyLimit,
    reviewedTodayCount,
    remainingLimit,
    startedCount,
    totalDueCount,
    dueWithinLimitCount: dueWithinLimitEntries.length,
    dueWithinLimitEntries,
    allDueEntries,
    waitingCount: status === 'daily-goal-done' ? totalDueCount : 0,
    nextReviewDateKey: nextReview.dateKey,
    nextReviewDateLabel: nextReview.dateLabel,
    nextReviewCount: nextReview.count,
    streakDays: computedStreak,
    nextNewKanji,
  };
}

export interface RatingIntervalPreview {
  days: number;
  label: string;
}

export function previewFlashcardRatings(
  record: KanjiProgressRecord,
  now: Date = new Date()
): Record<ReviewRating, RatingIntervalPreview> {
  const card = ensureFsrsCard(record, now);
  const previews = previewReview(card, now);

  const toPreview = (daysRaw: number): RatingIntervalPreview => {
    const days = Math.max(1, Math.round(daysRaw));
    return {
      days,
      label: formatIntervalDays(days),
    };
  };

  return {
    again: toPreview(previews.again.scheduled_days),
    hard: toPreview(previews.hard.scheduled_days),
    good: toPreview(previews.good.scheduled_days),
    easy: toPreview(previews.easy.scheduled_days),
  };
}

export function scheduleFlashcardReview(
  prev: KanjiProgressRecord,
  rating: ReviewRating,
  options?: { isRetry?: boolean; now?: Date }
): KanjiProgressRecord {
  const isRetry = options?.isRetry ?? false;
  if (isRetry) {
    return prev;
  }

  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();
  const currentCard = ensureFsrsCard(prev, now);
  const nextCard = review(currentCard, rating, now);
  const nextInterval = Math.max(1, Math.round(nextCard.scheduled_days));
  const serializedCard = serializeFsrsCard(nextCard);

  if (rating === 'again') {
    return {
      ...prev,
      status: 'learning',
      correctCount: 0,
      attemptCount: prev.attemptCount + 1,
      intervalDays: nextInterval,
      nextReviewAt: addLocalDaysIso(now, nextInterval),
      lastReviewedAt: nowIso,
      fsrs: serializedCard,
    };
  }

  const nextStreak = prev.correctCount + 1;
  const nextStatus: MasteryStatus =
    prev.status === 'mastered' ||
    nextStreak >= MASTERED_STREAK_THRESHOLD ||
    (rating === 'easy' && nextInterval >= 7)
      ? 'mastered'
      : 'learning';

  return {
    ...prev,
    status: nextStatus,
    correctCount: nextStreak,
    attemptCount: prev.attemptCount + 1,
    intervalDays: nextInterval,
    nextReviewAt: addLocalDaysIso(now, nextInterval),
    lastReviewedAt: nowIso,
    fsrs: serializedCard,
  };
}

export function advanceReviewQueue(
  queue: readonly ReviewQueueItem[],
  cursor: number,
  rating: ReviewRating
): { nextQueue: ReviewQueueItem[]; nextCursor: number } {
  const current = queue[cursor];
  if (!current) {
    return { nextQueue: [...queue], nextCursor: cursor };
  }

  if (rating === 'again' && !current.isRetry) {
    const alreadyQueuedRetry = queue
      .slice(cursor + 1)
      .some((item) => item.kanjiId === current.kanjiId && item.isRetry);

    if (!alreadyQueuedRetry) {
      return {
        nextQueue: [...queue, { kanjiId: current.kanjiId, isRetry: true }],
        nextCursor: cursor + 1,
      };
    }
  }

  return {
    nextQueue: [...queue],
    nextCursor: cursor + 1,
  };
}

export function estimateReviewMinutesLabel(cardCount: number): string {
  if (cardCount <= 0) return '0 min';
  const seconds = cardCount * 20;
  if (seconds < 60) return '< 1 min';
  const mins = Math.ceil(seconds / 60);
  return `~${mins} min`;
}
