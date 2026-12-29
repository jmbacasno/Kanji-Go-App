import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { GoalType, KanjiEntry } from '@/domain/entities/kanji';
import type {
  KanjiProgressRecord,
  MasteryStatus,
  ReviewRating,
} from '@/domain/entities/progress';
import { computeStreakStats } from '@/domain/services/homeStats';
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
  extraLimit: number;
  effectiveDailyLimit: number;
  reviewedTodayCount: number;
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

export function getDailyReviewedIds(
  activityLog: ActivityLogRecord | null | undefined
): string[] {
  if (!activityLog?.reviewedCharacters) {
    return [];
  }
  return Array.from(new Set(activityLog.reviewedCharacters));
}

export function getDailyExtraLimit(
  activityLog: ActivityLogRecord | null | undefined
): number {
  const raw = activityLog?.extraReviewLimit ?? 0;
  return Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
}

export function increaseDailyReviewLimit(
  activityLog: ActivityLogRecord | null | undefined,
  amount: number,
  todayKey: string = toLocalDateKey()
): ActivityLogRecord {
  const currentExtra = getDailyExtraLimit(activityLog);
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  return {
    dateKey: activityLog?.dateKey ?? todayKey,
    reviewedCount: activityLog?.reviewedCount ?? 0,
    learnedCount: activityLog?.learnedCount ?? 0,
    reviewedCharacters: getDailyReviewedIds(activityLog),
    extraReviewLimit: currentExtra + safeAmount,
    dailyKanjiPick: activityLog?.dailyKanjiPick ?? null,
  };
}

export function recordDailyReviewedKanji(
  activityLog: ActivityLogRecord | null | undefined,
  character: string,
  todayKey: string = toLocalDateKey(),
  isRetry: boolean = false
): string[] {
  void todayKey;
  const current = getDailyReviewedIds(activityLog);
  if (isRetry || current.includes(character)) {
    return current;
  }
  return [...current, character];
}

export function isReviewDue(
  record: KanjiProgressRecord | undefined,
  now: Date = new Date()
): boolean {
  if (!record || !record.inStudyList) return false;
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
    isReviewDue(progress[k.character], now)
  );

  const getStageRank = (rec: KanjiProgressRecord | undefined): number => {
    const stage = getCardStage(rec?.fsrs);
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
      const tsA = recA?.nextReviewAt ? Date.parse(recA.nextReviewAt) : 0;
      const tsB = recB?.nextReviewAt ? Date.parse(recB.nextReviewAt) : 0;
      if (tsA !== tsB) return tsA - tsB;
    } else if (rankA === 1) {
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
  progress: Record<string, KanjiProgressRecord>,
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
        progress[k.character]?.inStudyList === true &&
        (progress[k.character]?.status ?? 'new') === 'new'
    )
    .sort(compareLearningOrder);
  pushUnique(studyListNew);

  if (picked.length < safeLimit) {
    const goalNew = getCumulativeKanjiForGoal(goalType, allKanji)
      .filter(
        (k) =>
          (progress[k.character]?.status ?? 'new') === 'new' &&
          !progress[k.character]?.inStudyList
      )
      .sort(compareLearningOrder);
    pushUnique(goalNew);
  }

  return picked;
}

export function selectNextNewKanji(
  allKanji: readonly KanjiEntry[],
  goalType: GoalType,
  progress: Record<string, KanjiProgressRecord>
): KanjiEntry | null {
  return selectSuggestedNewKanji(allKanji, goalType, progress, 1)[0] ?? null;
}

export function computeReviewForecast(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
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
    if (!rec || !rec.inStudyList) continue;
    const dueKey = rec.nextReviewAt ? toLocalDateKey(rec.nextReviewAt) : todayKey;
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
  progress: Record<string, KanjiProgressRecord>,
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
    if (!rec || !rec.inStudyList) continue;
    total += 1;

    if (rec.status === 'mastered') {
      masteredCount += 1;
    } else if (rec.status === 'learning') {
      learningCount += 1;
    } else {
      unstartedCount += 1;
    }

    if (!rec.nextReviewAt) {
      dueTodayCount += 1;
    } else {
      const dueKey = toLocalDateKey(rec.nextReviewAt);
      if (dueKey < todayKey) {
        overdueCount += 1;
      } else if (dueKey === todayKey) {
        dueTodayCount += 1;
      }
    }

    if (rec.intervalDays > 0) {
      intervalSum += rec.intervalDays;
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
  progress: Record<string, KanjiProgressRecord>,
  now: Date = new Date()
): { dateKey: string | null; count: number } {
  const todayKey = toLocalDateKey(now);
  const futureCounts = new Map<string, number>();
  let earliestFuture: string | null = null;

  for (const k of allKanji) {
    const rec = progress[k.character];
    if (!rec || !rec.inStudyList || !rec.nextReviewAt) continue;
    const dateKey = toLocalDateKey(rec.nextReviewAt);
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
  progress: Record<string, KanjiProgressRecord>,
  now: Date = new Date()
): string | null {
  return getNextReviewSummary(allKanji, progress, now).dateKey;
}

export function computeReviewDayState(params: {
  allKanji: readonly KanjiEntry[];
  progress: Record<string, KanjiProgressRecord>;
  goalType: GoalType;
  dailyLimit?: number;
  activityLogs?: Record<string, ActivityLogRecord>;
  streakDays?: number;
  now?: Date;
}): ReviewDayState {
  const {
    allKanji,
    progress,
    goalType,
    dailyLimit = DEFAULT_REVIEW_DAILY_LIMIT,
    activityLogs,
    streakDays,
    now = new Date(),
  } = params;

  const todayKey = toLocalDateKey(now);
  const todayLog = activityLogs?.[todayKey];
  const baseDailyLimit = Math.max(1, dailyLimit || DEFAULT_REVIEW_DAILY_LIMIT);
  const extraLimit = getDailyExtraLimit(todayLog);
  const effectiveDailyLimit = baseDailyLimit + extraLimit;
  const reviewedTodayIds = getDailyReviewedIds(todayLog);
  const reviewedTodayCount = reviewedTodayIds.length;
  const remainingLimit = Math.max(0, effectiveDailyLimit - reviewedTodayCount);

  const startedCount = allKanji.reduce((count, k) => {
    return progress[k.character]?.inStudyList ? count + 1 : count;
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
    isShortTermState(progress[k.character]?.fsrs?.state)
  );
  const nonLearningDue = allDueEntries.filter(
    (k) => !isShortTermState(progress[k.character]?.fsrs?.state)
  );
  const dueWithinLimitEntries = [
    ...inProgressLearning,
    ...nonLearningDue.slice(0, remainingLimit),
  ];

  const dueStageCounts: ReviewStageCounts = dueWithinLimitEntries.reduce(
    (acc, entry) => {
      const stage = getCardStage(progress[entry.character]?.fsrs);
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
    activityLogs !== undefined
      ? computeStreakStats(activityLogs, todayKey).streakDays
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
    extraLimit,
    effectiveDailyLimit,
    reviewedTodayCount,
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
  record: KanjiProgressRecord,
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
  prev: KanjiProgressRecord,
  rating: ReviewRating,
  options?: { isRetry?: boolean; now?: Date }
): KanjiProgressRecord {
  void options?.isRetry;
  const now = options?.now ?? new Date();
  const nowIso = now.toISOString();
  const currentCard = ensureFsrsCard(prev, now);
  const nextCard = review(currentCard, rating, now);
  const serializedCard = serializeFsrsCard(nextCard);
  const staysInShortTerm = isShortTermState(nextCard.state);

  if (staysInShortTerm) {
    return {
      ...prev,
      status: 'learning',
      correctCount: rating === 'again' ? 0 : prev.correctCount,
      attemptCount: prev.attemptCount + 1,
      intervalDays: 0,
      nextReviewAt: nextCard.due.toISOString(),
      lastReviewedAt: nowIso,
      fsrs: serializedCard,
    };
  }

  const nextInterval = Math.max(1, Math.round(nextCard.scheduled_days));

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
