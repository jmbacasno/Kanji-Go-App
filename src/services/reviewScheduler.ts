import { getCumulativeKanjiForGoal } from '@/data/studyGoals';
import { computeStreakStats } from '@/services/homeStats';
import type {
  ActivityLogRecord,
  DailyReviewTracker,
  GoalType,
  KanjiEntry,
  KanjiProgressRecord,
  MasteryStatus,
} from '@/types/kanji';

export const REVIEW_INTERVAL_DAYS = [1, 3, 7, 14, 30] as const;
export const MASTERED_STREAK_THRESHOLD = 3;
export const DEFAULT_REVIEW_DAILY_LIMIT = 20;
export const EXTRA_REVIEW_BATCH_SIZE = 20;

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
  reviewedTodayCount: number;
  remainingLimit: number;
  startedCount: number;
  totalDueCount: number;
  dueWithinLimitCount: number;
  dueWithinLimitEntries: KanjiEntry[];
  waitingCount: number;
  extraBatchEntries: KanjiEntry[];
  nextReviewDateKey: string | null;
  nextReviewDateLabel: string | null;
  nextReviewCount: number;
  streakDays: number;
  nextNewKanji: KanjiEntry | null;
}

/**
 * Formats a Date (or ISO / YYYY-MM-DD string) as a local YYYY-MM-DD key.
 * Bare YYYY-MM-DD strings are interpreted in local time rather than UTC.
 */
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

/**
 * Returns unique kanji IDs reviewed today; resets automatically when local date changes.
 */
export function getDailyReviewedIds(
  tracker: DailyReviewTracker | null | undefined,
  todayKey: string = toLocalDateKey()
): string[] {
  if (!tracker || tracker.dateKey !== todayKey) {
    return [];
  }
  return Array.from(new Set(tracker.kanjiIds));
}

/**
 * Records a unique kanji ID reviewed today (resets when date changes; ignores retries).
 */
export function recordDailyReviewedKanji(
  tracker: DailyReviewTracker | null | undefined,
  kanjiId: string,
  todayKey: string = toLocalDateKey(),
  isRetry: boolean = false
): DailyReviewTracker {
  const currentIds = getDailyReviewedIds(tracker, todayKey);
  if (isRetry || currentIds.includes(kanjiId)) {
    return {
      dateKey: todayKey,
      kanjiIds: currentIds,
    };
  }
  return {
    dateKey: todayKey,
    kanjiIds: [...currentIds, kanjiId],
  };
}

/**
 * True when a started kanji (learning or mastered) is due today or earlier in local time.
 * Never offers kanji before their due date.
 */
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

/**
 * Returns started kanji due today or earlier, ordered most overdue first,
 * capped by limit (default 20).
 */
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

/**
 * Picks the next unstudied ('new') kanji: Study List first, then current cumulative goal, in learning order.
 * Returns null if none are left.
 */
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

/**
 * Finds the earliest upcoming review local date strictly after todayKey (or earliest overall fallback)
 * and how many started kanji are scheduled on that date.
 */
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

/**
 * Pure selector computing the Review Start screen & Home Due section state:
 * - 'no-started': 0 started kanji at all -> "Nothing to review yet"
 * - 'reviews-available': due kanji > 0 and daily remaining limit > 0
 * - 'daily-goal-done': due kanji > 0 and daily remaining limit === 0
 * - 'all-caught-up': started kanji > 0 and total due === 0
 */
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
  const effectiveLimit = Math.max(1, dailyLimit || DEFAULT_REVIEW_DAILY_LIMIT);
  const reviewedTodayIds = getDailyReviewedIds(dailyReviewTracker, todayKey);
  const reviewedTodayCount = reviewedTodayIds.length;
  const remainingLimit = Math.max(0, effectiveLimit - reviewedTodayCount);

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
  const extraBatchEntries = allDueEntries.slice(0, EXTRA_REVIEW_BATCH_SIZE);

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
    dailyLimit: effectiveLimit,
    reviewedTodayCount,
    remainingLimit,
    startedCount,
    totalDueCount,
    dueWithinLimitCount: dueWithinLimitEntries.length,
    dueWithinLimitEntries,
    waitingCount: status === 'daily-goal-done' ? totalDueCount : 0,
    extraBatchEntries,
    nextReviewDateKey: nextReview.dateKey,
    nextReviewDateLabel: nextReview.dateLabel,
    nextReviewCount: nextReview.count,
    streakDays: computedStreak,
    nextNewKanji,
  };
}

export function getNextIntervalDays(currentIntervalDays: number): number {
  for (const interval of REVIEW_INTERVAL_DAYS) {
    if (interval > currentIntervalDays) {
      return interval;
    }
  }
  return REVIEW_INTERVAL_DAYS[REVIEW_INTERVAL_DAYS.length - 1];
}

/**
 * Pure SRS transition for flashcard review:
 * - Intervals: 1, 3, 7, 14, 30 days.
 * - Got it: next interval, streak + 1; status is 'mastered' at streak >= 3.
 * - Forgot: 1 day, streak 0, status 'learning'.
 * - Retry pass: returns prev record unchanged (retries do not alter schedule).
 */
export function scheduleFlashcardReview(
  prev: KanjiProgressRecord,
  outcome: 'forgot' | 'got-it',
  options?: { isRetry?: boolean; now?: Date }
): KanjiProgressRecord {
  const isRetry = options?.isRetry ?? false;
  if (isRetry) {
    return prev;
  }

  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();

  if (outcome === 'forgot') {
    const nextInterval = REVIEW_INTERVAL_DAYS[0]; // 1 day
    return {
      ...prev,
      status: 'learning',
      correctCount: 0,
      attemptCount: prev.attemptCount + 1,
      intervalDays: nextInterval,
      nextReviewAt: addLocalDaysIso(now, nextInterval),
      lastReviewedAt: nowIso,
    };
  }

  const nextStreak = prev.correctCount + 1;
  const nextInterval = getNextIntervalDays(prev.intervalDays);
  const nextStatus: MasteryStatus =
    prev.status === 'mastered' || nextStreak >= MASTERED_STREAK_THRESHOLD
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
  };
}

/**
 * Updates queue when answering a card:
 * - Forgotten non-retry kanji returns once at the end as a retry item.
 * - Retries do not re-queue again.
 */
export function advanceReviewQueue(
  queue: readonly ReviewQueueItem[],
  cursor: number,
  outcome: 'forgot' | 'got-it'
): { nextQueue: ReviewQueueItem[]; nextCursor: number } {
  const current = queue[cursor];
  if (!current) {
    return { nextQueue: [...queue], nextCursor: cursor };
  }

  if (outcome === 'forgot' && !current.isRetry) {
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
