import type { KanjiEntry } from '@/domain/entities/kanji';
import type {
  BoardSummary,
  KanjiProgressRecord,
  MasteryStatus,
  ReviewRating,
} from '@/domain/entities/progress';
import {
  addLocalDaysIso,
  isReviewDue,
  scheduleFlashcardReview,
  toLocalDateKey,
} from '@/domain/services/reviewScheduler';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';

export function getLocalDateKey(date: Date = new Date()): string {
  return toLocalDateKey(date);
}

export function createDefaultKanjiRecord(kanjiId: string): KanjiProgressRecord {
  return {
    kanjiId,
    status: 'new',
    correctCount: 0,
    attemptCount: 0,
    intervalDays: 0,
    nextReviewAt: null,
    lastReviewedAt: null,
    inStudyList: false,
  };
}

export function getKanjiRecord(
  progress: Record<string, KanjiProgressRecord>,
  kanjiId: string
): KanjiProgressRecord {
  return progress[kanjiId] ?? createDefaultKanjiRecord(kanjiId);
}

export function isKanjiDue(
  record: KanjiProgressRecord,
  now: Date = new Date()
): boolean {
  return isReviewDue(record, now);
}

export function computeBoardSummary(
  kanjiList: KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  now: Date = new Date()
): BoardSummary {
  let statusNew = 0;
  let learning = 0;
  let mastered = 0;
  let dueCount = 0;
  let studyListCount = 0;

  for (const item of kanjiList) {
    const rec = getKanjiRecord(progress, item.id);
    if (rec.status === 'mastered') mastered += 1;
    else if (rec.status === 'learning') learning += 1;
    else statusNew += 1;

    if (isKanjiDue(rec, now)) dueCount += 1;
    if (rec.inStudyList) studyListCount += 1;
  }

  const total = kanjiList.length;
  const masteryRate = total > 0 ? Math.round((mastered / total) * 100) : 0;

  return {
    total,
    statusNew,
    learning,
    mastered,
    dueCount,
    studyListCount,
    masteryRate,
  };
}

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function computeNextStreak(
  streakDays: number,
  lastStudyDate: string | null,
  todayKey: string = getLocalDateKey()
): { streakDays: number; lastStudyDate: string } {
  if (lastStudyDate === todayKey) {
    return {
      streakDays: Math.max(1, streakDays),
      lastStudyDate: todayKey,
    };
  }
  const yesterdayKey = getPreviousDateKey(todayKey);
  return {
    streakDays: lastStudyDate === yesterdayKey ? streakDays + 1 : 1,
    lastStudyDate: todayKey,
  };
}

export function spreadReviewDays(
  index: number,
  total: number,
  minDays: number,
  maxDays: number
): number {
  if (total <= 1) {
    return Math.round((minDays + maxDays) / 2);
  }
  return Math.round(minDays + (index / (total - 1)) * (maxDays - minDays));
}

export function computeManualStatusRecord(
  prev: KanjiProgressRecord,
  status: MasteryStatus,
  now: Date = new Date()
): KanjiProgressRecord {
  const nowIso = now.toISOString();

  if (status === 'new') {
    return {
      ...prev,
      status: 'new',
      correctCount: 0,
      intervalDays: 0,
      nextReviewAt: null,
      lastReviewedAt: null,
      fsrs: undefined,
    };
  }

  if (status === 'learning') {
    if (prev.status === 'learning' && prev.nextReviewAt) {
      return prev;
    }
    return {
      ...prev,
      status: 'learning',
      correctCount: 0,
      intervalDays: 0,
      nextReviewAt: addLocalDaysIso(now, 0),
      lastReviewedAt: nowIso,
      fsrs: undefined,
    };
  }

  const nextInterval = Math.max(7, prev.intervalDays);
  const nextReview = addLocalDaysIso(now, 14);
  return {
    ...prev,
    status: 'mastered',
    correctCount: prev.correctCount,
    intervalDays: nextInterval,
    nextReviewAt: nextReview,
    lastReviewedAt: nowIso,
    fsrs: createFsrsStateForManualStatus(
      'mastered',
      nextInterval,
      now,
      nextReview
    ),
  };
}

export function scheduleNextReview(
  prev: KanjiProgressRecord,
  rating: ReviewRating,
  now: Date = new Date(),
  isRetry: boolean = false
): KanjiProgressRecord {
  return scheduleFlashcardReview(prev, rating, { now, isRetry });
}

export function extractUniqueKanjiChars(inputText: string): string[] {
  const matches = inputText.match(/[\u4E00-\u9FAF\u3400-\u4DBF]/g) ?? [];
  return Array.from(new Set(matches));
}
