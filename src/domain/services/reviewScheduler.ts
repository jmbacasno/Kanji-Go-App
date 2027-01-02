import type { GoalType, KanjiEntry } from '@/domain/entities/kanji';
import type {
  KanjiProgress,
  MasteryStatus,
  ReviewRating,
} from '@/domain/entities/progress';
import type { QuizLog } from '@/domain/entities/quiz';
import type { ReviewLog } from '@/domain/entities/reviewLog';
import {
  computeStreakStats,
  deriveDailyActivity,
} from '@/domain/services/homeStats';
import {
  ensureFsrsCard,
  getCardStage,
  isShortTermState,
  previewReview,
  review,
  serializeFsrsCard,
} from '@/domain/services/scheduler';
import { getCumulativeKanjiForGoal } from '@/domain/services/studyGoals';
import {
  addDaysToDateKey,
  addLocalCalendarDaysIso,
  parseTimestamp,
  toLocalDateKey,
} from '@/shared/utils/date';

export const MASTERED_STREAK_THRESHOLD = 3;
export const DEFAULT_REVIEW_DAILY_LIMIT = 20;

export interface ReviewQueueItem {
  character: string;
  isRetry: boolean;
}

export type ReviewDayStatus =
  | 'no-started'
  | 'reviews-available'
  | 'daily-goal-done'
  | 'all-caught-up';

export interface ReviewForecastDay {
  dateKey: string;
  count: number;
  isToday: boolean;
}

export interface StudyListBreakdown {
  total: number;
  overdueCount: number;
  dueTodayCount: number;
  learningCount: number;
  masteredCount: number;
  unstartedCount: number;
  averageIntervalDays: number | null;
}

export interface RatingPreview {
  scheduledDays: number;
  scheduledMinutes: number;
  isShortTerm: boolean;
  nextState: number;
  dueIso: string;
}

export interface ReviewStageCounts {
  newCount: number;
  learningCount: number;
  reviewCount: number;
}

export interface ReviewDayState {
  status: ReviewDayStatus;
  todayKey: string;
  dailyLimit: number;
  reviewedTodayCount: number;
  reviewedTodayTotal: number;
  reviewedTodayDurationMs: number;
  reviewedTodayAvgDurationMs: number | null;
  remainingLimit: number;
  startedCount: number;
  totalDueCount: number;
  dueWithinLimitCount: number;
  dueWithinLimitEntries: KanjiEntry[];
  allDueEntries: KanjiEntry[];
  dueStageCounts: ReviewStageCounts;
  waitingCount: number;
  nextReviewDateKey: string | null;
  nextReviewCount: number;
  streakDays: number;
  nextNewKanji: KanjiEntry | null;
  forecast7Days: ReviewForecastDay[];
  studyListBreakdown: StudyListBreakdown;
  suggestedKanji: KanjiEntry[];
}

export function addLocalDaysIso(now: Date, days: number): string {
  return addLocalCalendarDaysIso(now, days);
}

export function isReviewDue(
  record: KanjiProgress | undefined,
  now: Date = new Date()
): boolean {
  if (!record || !record.isInStudyList) return false;
  const dueIso = record.fsrsCard?.dueAt;
  if (!dueIso) return true;
  const dueKey = toLocalDateKey(dueIso);
  const todayKey = toLocalDateKey(now);
  return dueKey <= todayKey;
}

export function buildReviewQueue(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>,
  limit: number = DEFAULT_REVIEW_DAILY_LIMIT,
  now: Date = new Date()
): KanjiEntry[] {
  const safeLimit = Math.max(0, limit);
  if (safeLimit === 0) return [];
  const todayKey = toLocalDateKey(now);

  const dueEntries = allKanji.filter((k) =>
    isReviewDue(progress[k.character], now)
  );

  const getStageRank = (rec: KanjiProgress | undefined): number => {
    const stage = getCardStage(rec?.fsrsCard);
    if (stage === 'learning' || stage === 'relearning') return 0;
    if (stage === 'review') return 1;
    return 2;
  };

  dueEntries.sort((a, b) => {
    const recA = progress[a.character];
    const recB = progress[b.character];
    const rankA = getStageRank(recA);
    const rankB = getStageRank(recB);
    if (rankA !== rankB) {
      return rankA - rankB;
    }

    if (rankA === 0) {
      const tsA = parseTimestamp(recA?.fsrsCard?.dueAt) ?? 0;
      const tsB = parseTimestamp(recB?.fsrsCard?.dueAt) ?? 0;
      if (tsA !== tsB) return tsA - tsB;
    } else if (rankA === 1) {
      const keyA = recA?.fsrsCard?.dueAt ? toLocalDateKey(recA.fsrsCard.dueAt) : todayKey;
      const keyB = recB?.fsrsCard?.dueAt ? toLocalDateKey(recB.fsrsCard.dueAt) : todayKey;
      if (keyA !== keyB) {
        return keyA.localeCompare(keyB);
      }

      const tsA = parseTimestamp(recA?.fsrsCard?.dueAt) ?? Number.MAX_SAFE_INTEGER;
      const tsB = parseTimestamp(recB?.fsrsCard?.dueAt) ?? Number.MAX_SAFE_INTEGER;
      if (tsA !== tsB) {
        return tsA - tsB;
      }
    }

    const freqA =
      typeof a.frequency === 'number' && a.frequency > 0
        ? a.frequency
        : Number.MAX_SAFE_INTEGER;
    const freqB =
      typeof b.frequency === 'number' && b.frequency > 0
        ? b.frequency
        : Number.MAX_SAFE_INTEGER;
    if (freqA !== freqB) return freqA - freqB;
    if (a.strokeCount !== b.strokeCount) return a.strokeCount - b.strokeCount;
    if (a.grade !== b.grade) return a.grade - b.grade;
    return a.unicode.localeCompare(b.unicode);
  });

  return dueEntries.slice(0, safeLimit);
}

function compareLearningOrder(a: KanjiEntry, b: KanjiEntry): number {
  const freqA =
    typeof a.frequency === 'number' && a.frequency > 0
      ? a.frequency
      : Number.MAX_SAFE_INTEGER;
  const freqB =
    typeof b.frequency === 'number' && b.frequency > 0
      ? b.frequency
      : Number.MAX_SAFE_INTEGER;
  if (freqA !== freqB) return freqA - freqB;
  if (a.strokeCount !== b.strokeCount) return a.strokeCount - b.strokeCount;
  if (a.grade !== b.grade) return a.grade - b.grade;
  return a.unicode.localeCompare(b.unicode);
}

export function selectSuggestedNewKanji(
  allKanji: readonly KanjiEntry[],
  goalType: GoalType,
  progress: Record<string, KanjiProgress>,
  limit: number = 6
): KanjiEntry[] {
  const safeLimit = Math.max(0, limit);
  if (safeLimit === 0) return [];

  const picked: KanjiEntry[] = [];
  const seen = new Set<string>();

  const pushUnique = (entries: KanjiEntry[]) => {
    for (const entry of entries) {
      if (picked.length >= safeLimit) return;
      if (!seen.has(entry.character)) {
        seen.add(entry.character);
        picked.push(entry);
      }
    }
  };

  const studyListNew = allKanji
    .filter(
      (k) =>
        progress[k.character]?.isInStudyList === true &&
        (progress[k.character]?.masteryStatus ?? 'new') === 'new'
    )
    .sort(compareLearningOrder);
  pushUnique(studyListNew);

  if (picked.length < safeLimit) {
    const goalNew = getCumulativeKanjiForGoal(goalType, allKanji)
      .filter(
        (k) =>
          (progress[k.character]?.masteryStatus ?? 'new') === 'new' &&
          !progress[k.character]?.isInStudyList
      )
      .sort(compareLearningOrder);
    pushUnique(goalNew);
  }

  return picked;
}

export function selectNextNewKanji(
  allKanji: readonly KanjiEntry[],
  goalType: GoalType,
  progress: Record<string, KanjiProgress>
): KanjiEntry | null {
  return selectSuggestedNewKanji(allKanji, goalType, progress, 1)[0] ?? null;
}

export function computeReviewForecast(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>,
  days: number = 7,
  now: Date = new Date()
): ReviewForecastDay[] {
  const safeDays = Math.max(1, Math.floor(days));
  const todayKey = toLocalDateKey(now);
  const counts = new Map<string, number>();

  for (let i = 0; i < safeDays; i += 1) {
    counts.set(addDaysToDateKey(todayKey, i), 0);
  }

  for (const entry of allKanji) {
    const rec = progress[entry.character];
    if (!rec || !rec.isInStudyList) continue;
    const dueKey = rec.fsrsCard?.dueAt ? toLocalDateKey(rec.fsrsCard.dueAt) : todayKey;
    const bucketKey = dueKey <= todayKey ? todayKey : dueKey;
    if (counts.has(bucketKey)) {
      counts.set(bucketKey, (counts.get(bucketKey) ?? 0) + 1);
    }
  }

  const forecast: ReviewForecastDay[] = [];
  for (let i = 0; i < safeDays; i += 1) {
    const dateKey = addDaysToDateKey(todayKey, i);
    forecast.push({
      dateKey,
      count: counts.get(dateKey) ?? 0,
      isToday: i === 0,
    });
  }
  return forecast;
}

export function computeStudyListBreakdown(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>,
  now: Date = new Date()
): StudyListBreakdown {
  const todayKey = toLocalDateKey(now);
  let total = 0;
  let overdueCount = 0;
  let dueTodayCount = 0;
  let learningCount = 0;
  let masteredCount = 0;
  let unstartedCount = 0;
  let intervalSum = 0;
  let intervalCount = 0;

  for (const entry of allKanji) {
    const rec = progress[entry.character];
    if (!rec || !rec.isInStudyList) continue;
    total += 1;

    if (rec.masteryStatus === 'mastered') {
      masteredCount += 1;
    } else if (rec.masteryStatus === 'learning') {
      learningCount += 1;
    } else {
      unstartedCount += 1;
    }

    const dueIso = rec.fsrsCard?.dueAt;
    if (!dueIso) {
      dueTodayCount += 1;
    } else {
      const dueKey = toLocalDateKey(dueIso);
      if (dueKey < todayKey) {
        overdueCount += 1;
      } else if (dueKey === todayKey) {
        dueTodayCount += 1;
      }
    }

    const intervalDays = rec.fsrsCard?.intervalDays ?? 0;
    if (intervalDays > 0) {
      intervalSum += intervalDays;
      intervalCount += 1;
    }
  }

  return {
    total,
    overdueCount,
    dueTodayCount,
    learningCount,
    masteredCount,
    unstartedCount,
    averageIntervalDays:
      intervalCount > 0 ? Math.round((intervalSum / intervalCount) * 10) / 10 : null,
  };
}

export function getNextReviewSummary(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>,
  now: Date = new Date()
): { dateKey: string | null; count: number } {
  const todayKey = toLocalDateKey(now);
  const futureCounts = new Map<string, number>();
  let earliestFuture: string | null = null;

  for (const k of allKanji) {
    const rec = progress[k.character];
    const dueIso = rec?.fsrsCard?.dueAt;
    if (!rec || !rec.isInStudyList || !dueIso) continue;
    const dateKey = toLocalDateKey(dueIso);
    if (dateKey > todayKey) {
      futureCounts.set(dateKey, (futureCounts.get(dateKey) ?? 0) + 1);
      if (earliestFuture === null || dateKey < earliestFuture) {
        earliestFuture = dateKey;
      }
    }
  }

  if (!earliestFuture) {
    return { dateKey: null, count: 0 };
  }

  return {
    dateKey: earliestFuture,
    count: futureCounts.get(earliestFuture) ?? 0,
  };
}

export function getNextReviewDateKey(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>,
  now: Date = new Date()
): string | null {
  return getNextReviewSummary(allKanji, progress, now).dateKey;
}

export function computeReviewDayState(params: {
  allKanji: readonly KanjiEntry[];
  progress: Record<string, KanjiProgress>;
  goalType: GoalType;
  dailyLimit?: number;
  reviewLogs?: readonly ReviewLog[];
  quizHistory?: readonly QuizLog[];
  streakDays?: number;
  now?: Date;
}): ReviewDayState {
  const {
    allKanji,
    progress,
    goalType,
    dailyLimit = DEFAULT_REVIEW_DAILY_LIMIT,
    reviewLogs,
    quizHistory,
    streakDays,
    now = new Date(),
  } = params;

  const todayKey = toLocalDateKey(now);
  const baseDailyLimit = Math.max(1, dailyLimit || DEFAULT_REVIEW_DAILY_LIMIT);
  const todayReviewLogs = (reviewLogs ?? []).filter(
    (log) => toLocalDateKey(new Date(log.reviewedAt)) === todayKey
  );
  const reviewedTodayCount = new Set(
    todayReviewLogs.filter((log) => !log.isRetry).map((log) => log.character)
  ).size;
  const reviewedTodayTotal = todayReviewLogs.length;
  const durationLogs = todayReviewLogs.filter(
    (log): log is ReviewLog & { durationMs: number } =>
      typeof log.durationMs === 'number' &&
      Number.isFinite(log.durationMs) &&
      log.durationMs >= 0
  );
  const reviewedTodayDurationMs = durationLogs.reduce(
    (sum, log) => sum + log.durationMs,
    0
  );
  const reviewedTodayAvgDurationMs =
    durationLogs.length > 0
      ? Math.round(reviewedTodayDurationMs / durationLogs.length)
      : null;
  const remainingLimit = Math.max(0, baseDailyLimit - reviewedTodayCount);

  const startedCount = allKanji.reduce((count, k) => {
    return progress[k.character]?.isInStudyList ? count + 1 : count;
  }, 0);

  const allDueEntries = buildReviewQueue(
    allKanji,
    progress,
    allKanji.length || 1,
    now
  );
  const totalDueCount = allDueEntries.length;

  // In Anki, cards currently in learning/relearning steps bypass the daily cap
  // so learners can finish graduating cards they already started.
  const inProgressLearning = allDueEntries.filter((k) =>
    isShortTermState(progress[k.character]?.fsrsCard?.state)
  );
  const nonLearningDue = allDueEntries.filter(
    (k) => !isShortTermState(progress[k.character]?.fsrsCard?.state)
  );
  const dueWithinLimitEntries = [
    ...inProgressLearning,
    ...nonLearningDue.slice(0, remainingLimit),
  ];

  const dueStageCounts: ReviewStageCounts = dueWithinLimitEntries.reduce(
    (acc, entry) => {
      const stage = getCardStage(progress[entry.character]?.fsrsCard);
      if (stage === 'learning' || stage === 'relearning') {
        acc.learningCount += 1;
      } else if (stage === 'review') {
        acc.reviewCount += 1;
      } else {
        acc.newCount += 1;
      }
      return acc;
    },
    { newCount: 0, learningCount: 0, reviewCount: 0 }
  );

  const suggestedKanji = selectSuggestedNewKanji(allKanji, goalType, progress, 6);
  const nextNewKanji = suggestedKanji[0] ?? null;
  const nextReview = getNextReviewSummary(allKanji, progress, now);
  const forecast7Days = computeReviewForecast(allKanji, progress, 7, now);
  const studyListBreakdown = computeStudyListBreakdown(allKanji, progress, now);

  const computedStreak =
    reviewLogs !== undefined || quizHistory !== undefined
      ? computeStreakStats(
          deriveDailyActivity(reviewLogs ?? [], quizHistory ?? []),
          todayKey
        ).streakDays
      : streakDays ?? 0;

  let status: ReviewDayStatus;
  if (startedCount === 0) {
    status = 'no-started';
  } else if (totalDueCount === 0) {
    status = 'all-caught-up';
  } else if (dueWithinLimitEntries.length > 0) {
    status = 'reviews-available';
  } else {
    status = 'daily-goal-done';
  }

  return {
    status,
    todayKey,
    dailyLimit: baseDailyLimit,
    reviewedTodayCount,
    reviewedTodayTotal,
    reviewedTodayDurationMs,
    reviewedTodayAvgDurationMs,
    remainingLimit,
    startedCount,
    totalDueCount,
    dueWithinLimitCount: dueWithinLimitEntries.length,
    dueWithinLimitEntries,
    allDueEntries,
    dueStageCounts,
    waitingCount: status === 'daily-goal-done' ? totalDueCount : 0,
    nextReviewDateKey: nextReview.dateKey,
    nextReviewCount: nextReview.count,
    streakDays: computedStreak,
    nextNewKanji,
    forecast7Days,
    studyListBreakdown,
    suggestedKanji,
  };
}

function toRatingPreview(
  card: ReturnType<typeof ensureFsrsCard>,
  now: Date
): RatingPreview {
  const shortTerm = isShortTermState(card.state);
  if (shortTerm) {
    const minutes = Math.max(
      1,
      Math.round((card.due.getTime() - now.getTime()) / 60_000)
    );
    return {
      scheduledDays: 0,
      scheduledMinutes: minutes,
      isShortTerm: true,
      nextState: card.state,
      dueIso: card.due.toISOString(),
    };
  }

  const days = Math.max(1, Math.round(card.scheduled_days));
  return {
    scheduledDays: days,
    scheduledMinutes: days * 1440,
    isShortTerm: false,
    nextState: card.state,
    dueIso: addLocalDaysIso(now, days),
  };
}

export function previewFlashcardRatings(
  record: KanjiProgress,
  now: Date = new Date()
): Record<ReviewRating, RatingPreview> {
  const card = ensureFsrsCard(record, now);
  const previews = previewReview(card, now);

  return {
    again: toRatingPreview(previews.again, now),
    hard: toRatingPreview(previews.hard, now),
    good: toRatingPreview(previews.good, now),
    easy: toRatingPreview(previews.easy, now),
  };
}

export function scheduleFlashcardReview(
  prev: KanjiProgress,
  rating: ReviewRating,
  options?: { isRetry?: boolean; now?: Date }
): KanjiProgress {
  void options?.isRetry;
  const now = options?.now ?? new Date();
  const currentCard = ensureFsrsCard(prev, now);
  const nextCard = review(currentCard, rating, now);
  const serializedCard = serializeFsrsCard(nextCard);
  const staysInShortTerm = isShortTermState(nextCard.state);

  if (staysInShortTerm) {
    return {
      ...prev,
      masteryStatus: 'learning',
      fsrsCard: serializedCard,
    };
  }

  const nextInterval = Math.max(1, Math.round(nextCard.scheduled_days));
  const alignedCard = {
    ...serializedCard,
    intervalDays: nextInterval,
    dueAt: addLocalDaysIso(now, nextInterval),
  };

  if (rating === 'again') {
    return {
      ...prev,
      masteryStatus: 'learning',
      fsrsCard: alignedCard,
    };
  }

  const nextStatus: MasteryStatus =
    prev.masteryStatus === 'mastered' ||
    (rating === 'easy' && nextInterval >= 7) ||
    nextInterval >= 14 ||
    (nextCard.lapses === 0 && nextCard.reps >= MASTERED_STREAK_THRESHOLD)
      ? 'mastered'
      : 'learning';

  return {
    ...prev,
    masteryStatus: nextStatus,
    fsrsCard: alignedCard,
  };
}

export function advanceReviewQueue(
  queue: readonly ReviewQueueItem[],
  cursor: number,
  _rating: ReviewRating,
  options?: { staysInSession?: boolean; scheduledMinutes?: number }
): { nextQueue: ReviewQueueItem[]; nextCursor: number } {
  const current = queue[cursor];
  if (!current) {
    return { nextQueue: [...queue], nextCursor: cursor };
  }

  const staysInSession = options?.staysInSession ?? false;

  if (staysInSession) {
    const minutes = options?.scheduledMinutes ?? 1;
    // Space re-queued learning/relearning cards similar to Anki:
    // ~1m cards return after a couple of cards; ~6-15m cards return further ahead.
    const gap = minutes <= 1 ? 3 : 6;
    const insertIndex = Math.min(queue.length, cursor + gap);
    const nextQueue = [...queue];
    nextQueue.splice(insertIndex, 0, {
      character: current.character,
      isRetry: true,
    });

    return {
      nextQueue,
      nextCursor: cursor + 1,
    };
  }

  return {
    nextQueue: [...queue],
    nextCursor: cursor + 1,
  };
}
