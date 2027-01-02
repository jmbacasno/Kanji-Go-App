import type { GoalType, KanjiEntry, StudyGoalId } from '@/domain/entities/kanji';
import type { KanjiProgress } from '@/domain/entities/progress';
import type { QuizLog } from '@/domain/entities/quiz';
import type { ReviewLog } from '@/domain/entities/reviewLog';
import {
  STUDY_GOAL_IDS,
  getCumulativeKanjiForGoal,
} from '@/domain/services/studyGoals';
import {
  addDaysToDateKey,
  diffCalendarDays,
  parseTimestamp,
  toLocalDateKey,
} from '@/shared/utils/date';

export interface DailyActivitySummary {
  dateKey: string;
  reviewCount: number;
  quizCount: number;
  totalActivity: number;
}

export interface StreakStats {
  streakDays: number;
  studiedToday: boolean;
  activeDaysCount: number;
}

export interface GoalProgressStats {
  goalId: GoalType;
  mastered: number;
  total: number;
  percentage: number;
  isComplete: boolean;
  nextGoalId: StudyGoalId | null;
}

export type FinishEstimateResult =
  | {
      status: 'completed';
      activeDays: number;
      remaining: 0;
      daysLeft: 0;
    }
  | {
      status: 'insufficient-data';
      activeDays: number;
      remaining: number;
      daysLeft: null;
      minActiveDays: number;
    }
  | {
      status: 'estimated';
      activeDays: number;
      remaining: number;
      daysLeft: number;
      targetDateKey: string;
    };

export const MIN_DAYS_FOR_ESTIMATE = 7;
export const BACKUP_REMINDER_DAYS = 14;

const NEXT_GOAL_MAP: Partial<Record<GoalType, StudyGoalId>> = {
  'jlpt-n5': 'jlpt-n4',
  'jlpt-n4': 'jlpt-n3',
  'jlpt-n3': 'jlpt-n2',
  'jlpt-n2': 'jlpt-n1',
};

export function deriveDailyActivity(
  reviewLogs: readonly ReviewLog[],
  quizHistory: readonly QuizLog[]
): Record<string, DailyActivitySummary> {
  const byDay: Record<string, DailyActivitySummary> = {};

  const getOrCreate = (dateKey: string): DailyActivitySummary => {
    let entry = byDay[dateKey];
    if (!entry) {
      entry = {
        dateKey,
        reviewCount: 0,
        quizCount: 0,
        totalActivity: 0,
      };
      byDay[dateKey] = entry;
    }
    return entry;
  };

  for (const log of reviewLogs) {
    const entry = getOrCreate(toLocalDateKey(new Date(log.reviewedAt)));
    entry.reviewCount += 1;
    entry.totalActivity += 1;
  }

  for (const item of quizHistory) {
    const entry = getOrCreate(toLocalDateKey(new Date(item.answeredAt)));
    entry.quizCount += 1;
    entry.totalActivity += 1;
  }

  return byDay;
}

export function isStreakDayActive(
  log: DailyActivitySummary | undefined | null
): boolean {
  if (!log) return false;
  return log.reviewCount > 0 || log.quizCount > 0;
}

/**
 * Computes current consecutive streak and total active days from derived daily activity.
 * A day counts when the user completed at least one flashcard review or quiz answer.
 */
export function computeStreakStats(
  dailyActivity: Record<string, DailyActivitySummary>,
  todayKey: string = toLocalDateKey()
): StreakStats {
  const activeDates = Object.values(dailyActivity).filter(isStreakDayActive);
  const activeDaysCount = activeDates.length;
  const studiedToday = isStreakDayActive(dailyActivity[todayKey]);
  const yesterdayKey = addDaysToDateKey(todayKey, -1);

  let cursor: string | null = null;
  if (studiedToday) {
    cursor = todayKey;
  } else if (isStreakDayActive(dailyActivity[yesterdayKey])) {
    cursor = yesterdayKey;
  }

  let streakDays = 0;
  while (cursor && isStreakDayActive(dailyActivity[cursor])) {
    streakDays += 1;
    cursor = addDaysToDateKey(cursor, -1);
  }

  return {
    streakDays,
    studiedToday,
    activeDaysCount,
  };
}

function compareKanjiOrder(a: KanjiEntry, b: KanjiEntry): number {
  const aFreq =
    typeof a.frequency === 'number' && a.frequency > 0
      ? a.frequency
      : Number.MAX_SAFE_INTEGER;
  const bFreq =
    typeof b.frequency === 'number' && b.frequency > 0
      ? b.frequency
      : Number.MAX_SAFE_INTEGER;
  if (aFreq !== bFreq) return aFreq - bFreq;
  if (a.strokeCount !== b.strokeCount) return a.strokeCount - b.strokeCount;
  if (a.grade !== b.grade) return a.grade - b.grade;
  return a.unicode.localeCompare(b.unicode);
}

function getGoalDeck(
  goalType: GoalType,
  allKanji: readonly KanjiEntry[]
): KanjiEntry[] {
  return getCumulativeKanjiForGoal(goalType, allKanji);
}

/**
 * Picks Today's Kanji using:
 * 1) Study List kanji first (prioritizing unstudied/non-mastered, in learning order)
 * 2) Unstudied kanji in the active goal, in learning order
 * 3) Any unstudied kanji across the deck, in learning order
 */
export function selectTodaysKanji(params: {
  allKanji: readonly KanjiEntry[];
  goalType: GoalType;
  progress: Record<string, KanjiProgress>;
}): KanjiEntry | null {
  const { allKanji, goalType, progress } = params;
  if (allKanji.length === 0) return null;

  const orderedAll = [...allKanji].sort(compareKanjiOrder);

  const studyListEntries = orderedAll.filter(
    (k) => progress[k.character]?.isInStudyList === true
  );
  if (studyListEntries.length > 0) {
    const nonMasteredStudy = studyListEntries.find(
      (k) => (progress[k.character]?.masteryStatus ?? 'new') !== 'mastered'
    );
    return nonMasteredStudy ?? studyListEntries[0];
  }

  const goalDeck = getGoalDeck(goalType, orderedAll).sort(compareKanjiOrder);
  const unstudiedInGoal = goalDeck.find(
    (k) => (progress[k.character]?.masteryStatus ?? 'new') === 'new'
  );
  if (unstudiedInGoal) return unstudiedInGoal;

  const unstudiedAnywhere = orderedAll.find(
    (k) => (progress[k.character]?.masteryStatus ?? 'new') === 'new'
  );
  if (unstudiedAnywhere) return unstudiedAnywhere;

  const learningInGoal = goalDeck.find(
    (k) => progress[k.character]?.masteryStatus === 'learning'
  );
  return learningInGoal ?? goalDeck[0] ?? orderedAll[0];
}

export function getNextGoalSuggestion(
  currentGoalType: GoalType,
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>
): StudyGoalId | null {
  let candidate: StudyGoalId | undefined = NEXT_GOAL_MAP[currentGoalType];

  while (candidate) {
    const deck = getCumulativeKanjiForGoal(candidate, allKanji);
    if (deck.length > 0) {
      const hasRemaining = deck.some(
        (k) => (progress[k.character]?.masteryStatus ?? 'new') !== 'mastered'
      );
      if (hasRemaining) return candidate;
    }
    candidate = NEXT_GOAL_MAP[candidate];
  }

  for (const id of STUDY_GOAL_IDS) {
    if (id === currentGoalType) continue;
    const deck = getCumulativeKanjiForGoal(id, allKanji);
    if (
      deck.length > 0 &&
      deck.some(
        (k) => (progress[k.character]?.masteryStatus ?? 'new') !== 'mastered'
      )
    ) {
      return id;
    }
  }

  return null;
}

export function computeGoalProgress(
  goalType: GoalType,
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>
): GoalProgressStats {
  const goalDeck = getGoalDeck(goalType, allKanji);
  const total = goalDeck.length;
  let mastered = 0;

  for (const k of goalDeck) {
    if (progress[k.character]?.masteryStatus === 'mastered') {
      mastered += 1;
    }
  }

  const percentage = total > 0 ? Math.round((mastered / total) * 100) : 0;
  const isComplete = total > 0 && mastered === total;

  return {
    goalId: goalType,
    mastered,
    total,
    percentage,
    isComplete,
    nextGoalId: isComplete
      ? getNextGoalSuggestion(goalType, allKanji, progress)
      : null,
  };
}

/**
 * Estimates completion date only after at least 7 active study days.
 */
export function computeFinishEstimate(params: {
  remainingKanji: number;
  dailyActivity: Record<string, DailyActivitySummary>;
  dailyTarget: number;
  now?: Date;
}): FinishEstimateResult {
  const { remainingKanji, dailyActivity, dailyTarget, now = new Date() } = params;
  const activeDays = Object.values(dailyActivity).filter(isStreakDayActive).length;

  if (remainingKanji <= 0) {
    return {
      status: 'completed',
      activeDays,
      remaining: 0,
      daysLeft: 0,
    };
  }

  if (activeDays < MIN_DAYS_FOR_ESTIMATE) {
    return {
      status: 'insufficient-data',
      activeDays,
      remaining: remainingKanji,
      daysLeft: null,
      minActiveDays: MIN_DAYS_FOR_ESTIMATE,
    };
  }

  const effectivePace = Math.max(1, dailyTarget);
  const daysLeft = Math.ceil(remainingKanji / effectivePace);
  const targetDateKey = addDaysToDateKey(toLocalDateKey(now), daysLeft);

  return {
    status: 'estimated',
    activeDays,
    remaining: remainingKanji,
    daysLeft,
    targetDateKey,
  };
}

/**
 * Shows backup reminder only if the last export (or earliest activity when never exported)
 * is strictly over 14 calendar days ago.
 */
export function shouldShowBackupReminder(params: {
  lastBackupExportAt: string | null | undefined;
  dailyActivity: Record<string, DailyActivitySummary>;
  now?: Date;
}): boolean {
  const { lastBackupExportAt, dailyActivity, now = new Date() } = params;
  const todayKey = toLocalDateKey(now);

  if (lastBackupExportAt && parseTimestamp(lastBackupExportAt) !== null) {
    return (
      diffCalendarDays(toLocalDateKey(lastBackupExportAt), todayKey) >
      BACKUP_REMINDER_DAYS
    );
  }

  const activeDates = Object.values(dailyActivity)
    .filter(isStreakDayActive)
    .map((l) => l.dateKey)
    .sort();

  if (activeDates.length === 0) return false;
  return diffCalendarDays(activeDates[0], todayKey) > BACKUP_REMINDER_DAYS;
}
