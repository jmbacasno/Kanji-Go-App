import {
  STUDY_GOAL_DEFINITIONS,
  getCumulativeKanjiForGoal,
} from '@/data/studyGoals';
import { getLocalDateKey } from '@/services/kanjiEngine';
import type {
  ActivityLogRecord,
  GoalType,
  KanjiEntry,
  KanjiProgressRecord,
  StudyGoalId,
} from '@/types/kanji';

export interface DailyKanjiPick {
  dateKey: string;
  kanjiId: string;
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
      finishDateLabel: string;
    }
  | {
      status: 'insufficient-data';
      activeDays: number;
      remaining: number;
      daysLeft: null;
      message: string;
    }
  | {
      status: 'estimated';
      activeDays: number;
      remaining: number;
      daysLeft: number;
      finishDateLabel: string;
    };

export const MIN_DAYS_FOR_ESTIMATE = 7;
export const BACKUP_REMINDER_DAYS = 14;

const NEXT_GOAL_MAP: Partial<Record<GoalType, StudyGoalId>> = {
  'jlpt-n5': 'jlpt-n4',
  'jlpt-n4': 'jlpt-n3',
  'jlpt-n3': 'jlpt-n2',
  'jlpt-n2': 'jlpt-n1',
  'jlpt-n1': 'all-joyo',
  'grade-1': 'grade-2',
  'grade-2': 'grade-3',
  'grade-3': 'grade-4',
  'grade-4': 'grade-5',
  'grade-5': 'grade-6',
  'grade-6': 'secondary',
  secondary: 'all-joyo',
};

export function isStreakDayActive(
  log: ActivityLogRecord | undefined | null
): boolean {
  if (!log) return false;
  return log.reviewedCount > 0 || log.learnedCount > 0;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

/**
 * Computes current consecutive streak and total active days from activityLogs.
 * A day counts when the user completed at least one review or studied a new kanji.
 */
export function computeStreakStats(
  activityLogs: Record<string, ActivityLogRecord>,
  todayKey: string = getLocalDateKey()
): StreakStats {
  const activeDates = Object.values(activityLogs).filter(isStreakDayActive);
  const activeDaysCount = activeDates.length;
  const studiedToday = isStreakDayActive(activityLogs[todayKey]);
  const yesterdayKey = shiftDateKey(todayKey, -1);

  let cursor: string | null = null;
  if (studiedToday) {
    cursor = todayKey;
  } else if (isStreakDayActive(activityLogs[yesterdayKey])) {
    cursor = yesterdayKey;
  }

  let streakDays = 0;
  while (cursor && isStreakDayActive(activityLogs[cursor])) {
    streakDays += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  return {
    streakDays,
    studiedToday,
    activeDaysCount,
  };
}

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function compareLearningOrder(a: KanjiEntry, b: KanjiEntry): number {
  const aOrder = a.learningOrder ?? Number.MAX_SAFE_INTEGER;
  const bOrder = b.learningOrder ?? Number.MAX_SAFE_INTEGER;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return a.strokeCount - b.strokeCount;
}

function getGoalDeck(
  goalType: GoalType,
  allKanji: readonly KanjiEntry[]
): KanjiEntry[] {
  return getCumulativeKanjiForGoal(goalType, allKanji);
}

/**
 * Picks Today's Kanji using:
 * 1) Existing pick if still matching today's dateKey (keeps the same kanji all day)
 * 2) Study List kanji first (prioritizing unstudied/non-mastered, in learning order)
 * 3) Unstudied kanji in the active goal, in learning order
 * 4) Any unstudied kanji across the deck, in learning order
 */
export function selectTodaysKanji(params: {
  allKanji: readonly KanjiEntry[];
  goalType: GoalType;
  progress: Record<string, KanjiProgressRecord>;
  dateKey: string;
  existingPick?: DailyKanjiPick | null;
}): KanjiEntry | null {
  const { allKanji, goalType, progress, dateKey, existingPick } = params;
  if (allKanji.length === 0) return null;

  if (existingPick && existingPick.dateKey === dateKey) {
    const pinned = allKanji.find((k) => k.id === existingPick.kanjiId);
    if (pinned) return pinned;
  }

  const orderedAll = [...allKanji].sort(compareLearningOrder);

  // 1. Study List (unstudied / non-mastered first, then any in Study List)
  const studyListEntries = orderedAll.filter(
    (k) => progress[k.id]?.inStudyList === true
  );
  if (studyListEntries.length > 0) {
    const nonMasteredStudy = studyListEntries.find(
      (k) => (progress[k.id]?.status ?? 'new') !== 'mastered'
    );
    return nonMasteredStudy ?? studyListEntries[0];
  }

  // 2. Unstudied ('new') kanji in user's goal, in learning order
  const goalDeck = getGoalDeck(goalType, orderedAll).sort(compareLearningOrder);
  const unstudiedInGoal = goalDeck.find(
    (k) => (progress[k.id]?.status ?? 'new') === 'new'
  );
  if (unstudiedInGoal) return unstudiedInGoal;

  // 3. Fallback: unstudied kanji anywhere in deck
  const unstudiedAnywhere = orderedAll.find(
    (k) => (progress[k.id]?.status ?? 'new') === 'new'
  );
  if (unstudiedAnywhere) return unstudiedAnywhere;

  // 4. Everything is studied/mastered — return first non-mastered in goal or first in goal
  const learningInGoal = goalDeck.find(
    (k) => progress[k.id]?.status === 'learning'
  );
  return learningInGoal ?? goalDeck[0] ?? orderedAll[0];
}

export function getNextGoalSuggestion(
  currentGoalType: GoalType,
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>
): StudyGoalId | null {
  let candidate: StudyGoalId | undefined = NEXT_GOAL_MAP[currentGoalType];

  while (candidate) {
    const deck = getCumulativeKanjiForGoal(candidate, allKanji);
    if (deck.length > 0) {
      const hasRemaining = deck.some(
        (k) => (progress[k.id]?.status ?? 'new') !== 'mastered'
      );
      if (hasRemaining) return candidate;
    }
    candidate = NEXT_GOAL_MAP[candidate];
  }

  // If current was 'all-joyo' or legacy goal, check if any other goal has remaining kanji
  for (const def of STUDY_GOAL_DEFINITIONS) {
    if (def.id === currentGoalType) continue;
    const deck = getCumulativeKanjiForGoal(def.id, allKanji);
    if (
      deck.length > 0 &&
      deck.some((k) => (progress[k.id]?.status ?? 'new') !== 'mastered')
    ) {
      return def.id;
    }
  }

  return null;
}

export function computeGoalProgress(
  goalType: GoalType,
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>
): GoalProgressStats {
  const goalDeck = getGoalDeck(goalType, allKanji);
  const total = goalDeck.length;
  let mastered = 0;

  for (const k of goalDeck) {
    if (progress[k.id]?.status === 'mastered') {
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
  activityLogs: Record<string, ActivityLogRecord>;
  dailyTarget: number;
  now?: Date;
}): FinishEstimateResult {
  const { remainingKanji, activityLogs, dailyTarget, now = new Date() } = params;
  const activeLogs = Object.values(activityLogs).filter(isStreakDayActive);
  const activeDays = activeLogs.length;

  if (remainingKanji <= 0) {
    return {
      status: 'completed',
      activeDays,
      remaining: 0,
      daysLeft: 0,
      finishDateLabel: 'Completed',
    };
  }

  if (activeDays < MIN_DAYS_FOR_ESTIMATE) {
    return {
      status: 'insufficient-data',
      activeDays,
      remaining: remainingKanji,
      daysLeft: null,
      message: 'Keep studying to see an estimate',
    };
  }

  const totalLearned = activeLogs.reduce((sum, l) => sum + l.learnedCount, 0);
  const observedPace = totalLearned > 0 ? totalLearned / activeDays : 0;
  const effectivePace = Math.max(
    1,
    observedPace > 0 ? observedPace : Math.max(1, dailyTarget)
  );

  const daysLeft = Math.ceil(remainingKanji / effectivePace);
  const targetDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + daysLeft
  );

  const finishDateLabel = targetDate.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return {
    status: 'estimated',
    activeDays,
    remaining: remainingKanji,
    daysLeft,
    finishDateLabel,
  };
}

/**
 * Shows backup reminder only if the last export (or earliest activity when never exported)
 * is strictly over 14 days old.
 */
export function shouldShowBackupReminder(params: {
  lastBackupExportAt: string | null | undefined;
  activityLogs: Record<string, ActivityLogRecord>;
  now?: Date;
}): boolean {
  const { lastBackupExportAt, activityLogs, now = new Date() } = params;
  const nowMs = now.getTime();
  const thresholdMs = BACKUP_REMINDER_DAYS * 86400000;

  if (lastBackupExportAt) {
    const exportedMs = Date.parse(lastBackupExportAt);
    if (Number.isFinite(exportedMs)) {
      return nowMs - exportedMs > thresholdMs;
    }
  }

  // If never exported yet, check if earliest active study date is over 14 days ago
  const activeDates = Object.values(activityLogs)
    .filter(isStreakDayActive)
    .map((l) => l.dateKey)
    .sort();

  if (activeDates.length === 0) return false;
  const [y, m, d] = activeDates[0].split('-').map(Number);
  const firstActiveMs = new Date(y, m - 1, d).getTime();
  return nowMs - firstActiveMs > thresholdMs;
}
