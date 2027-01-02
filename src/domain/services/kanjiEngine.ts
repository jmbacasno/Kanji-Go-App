import type { KanjiEntry } from '@/domain/entities/kanji';
import type {
  BoardSummary,
  KanjiProgress,
  MasteryStatus,
  ReviewRating,
} from '@/domain/entities/progress';
import {
  addLocalDaysIso,
  isReviewDue,
  scheduleFlashcardReview,
} from '@/domain/services/reviewScheduler';
import { createFsrsStateForManualStatus } from '@/domain/services/scheduler';

export function createDefaultKanjiRecord(character: string): KanjiProgress {
  return {
    character,
    masteryStatus: 'new',
    isInStudyList: false,
    lastPracticedAt: null,
  };
}

export function getKanjiRecord(
  progress: Record<string, KanjiProgress>,
  character: string
): KanjiProgress {
  return progress[character] ?? createDefaultKanjiRecord(character);
}

export function isKanjiDue(
  record: KanjiProgress,
  now: Date = new Date()
): boolean {
  return isReviewDue(record, now);
}

export function computeBoardSummary(
  kanjiList: KanjiEntry[],
  progress: Record<string, KanjiProgress>,
  now: Date = new Date()
): BoardSummary {
  let statusNew = 0;
  let learning = 0;
  let mastered = 0;
  let dueCount = 0;
  let studyListCount = 0;

  for (const item of kanjiList) {
    const rec = getKanjiRecord(progress, item.character);
    if (rec.masteryStatus === 'mastered') mastered += 1;
    else if (rec.masteryStatus === 'learning') learning += 1;
    else statusNew += 1;

    if (isKanjiDue(rec, now)) dueCount += 1;
    if (rec.isInStudyList) studyListCount += 1;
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
  prev: KanjiProgress,
  status: MasteryStatus,
  now: Date = new Date()
): KanjiProgress {
  if (status === 'new') {
    return {
      ...prev,
      masteryStatus: 'new',
      fsrsCard: undefined,
    };
  }

  if (status === 'learning') {
    if (prev.masteryStatus === 'learning') {
      return prev;
    }
    return {
      ...prev,
      masteryStatus: 'learning',
      fsrsCard: undefined,
    };
  }

  const nextInterval = Math.max(7, prev.fsrsCard?.intervalDays ?? 0);
  const nextReviewDue = addLocalDaysIso(now, 14);
  return {
    ...prev,
    masteryStatus: 'mastered',
    fsrsCard: createFsrsStateForManualStatus(
      'mastered',
      nextInterval,
      now,
      nextReviewDue
    ),
  };
}

export function scheduleNextReview(
  prev: KanjiProgress,
  rating: ReviewRating,
  now: Date = new Date(),
  isRetry: boolean = false
): KanjiProgress {
  return scheduleFlashcardReview(prev, rating, { now, isRetry });
}

export const KANJI_CHAR_REGEX = /[\u4E00-\u9FAF\u3400-\u4DBF]/;
const KANJI_CHAR_GLOBAL_REGEX = /[\u4E00-\u9FAF\u3400-\u4DBF]/g;

export function isKanjiChar(character: string): boolean {
  return KANJI_CHAR_REGEX.test(character);
}

export function extractUniqueKanjiChars(inputText: string): string[] {
  const matches = inputText.match(KANJI_CHAR_GLOBAL_REGEX) ?? [];
  return Array.from(new Set(matches));
}
