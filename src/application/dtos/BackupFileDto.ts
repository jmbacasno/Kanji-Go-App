import type { KanjiProgress } from '@/domain/entities/progress';
import type { QuizLog } from '@/domain/entities/quiz';
import type { ReviewLog } from '@/domain/entities/reviewLog';
import type { User } from '@/domain/entities/user';

export interface KanjiBackupDto {
  version: number;
  exportedAt: string;
  user: Partial<User>;
  progress: KanjiProgress[];
  quizHistory?: Omit<QuizLog, 'id'>[];
  reviewLogs?: Omit<ReviewLog, 'id'>[];
}

export function createBackupDto(
  user: User,
  progress: Record<string, KanjiProgress>,
  quizHistory: readonly QuizLog[] = [],
  reviewLogs: readonly ReviewLog[] = [],
  exportedAt: string = new Date().toISOString()
): KanjiBackupDto {
  return {
    version: 1,
    exportedAt,
    user: {
      displayName: user.displayName,
      onboardingCompletedAt: user.onboardingCompletedAt,
      lastBackupExportAt: exportedAt,
      goalType: user.goalType,
      dailyReviewTarget: user.dailyReviewTarget,
      theme: user.theme,
      soundEnabled: user.soundEnabled,
    },
    progress: Object.values(progress),
    quizHistory: quizHistory.map((item) => ({
      sessionId: item.sessionId,
      character: item.character,
      quizSource: item.quizSource,
      quizType: item.quizType,
      isCorrect: item.isCorrect,
      answeredAt: item.answeredAt,
    })),
    reviewLogs: reviewLogs.map((item) => ({
      character: item.character,
      rating: item.rating,
      reviewedAt: item.reviewedAt,
      isRetry: item.isRetry,
      stateBefore: item.stateBefore,
      intervalBefore: item.intervalBefore,
      intervalAfter: item.intervalAfter,
      ...(item.durationMs !== undefined ? { durationMs: item.durationMs } : {}),
    })),
  };
}

const VALID_REVIEW_RATINGS = new Set(['again', 'hard', 'good', 'easy']);
const VALID_QUIZ_SOURCES = new Set(['practice', 'deck', 'retry']);
const VALID_QUIZ_TYPES = new Set([
  'kanji-to-meaning',
  'meaning-to-kanji',
  'word-meaning',
  'meaning-to-word',
  'word-reading',
  'reading-to-word',
  'stroke-recall',
  'guided-recall',
  'drag-recall',
  'missing-component',
]);

export function validateBackupDto(raw: string):
  | { valid: true; payload: KanjiBackupDto }
  | { valid: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Partial<KanjiBackupDto>;
    if (!parsed || typeof parsed !== 'object') {
      return { valid: false, error: 'Backup file must contain a JSON object.' };
    }
    if (typeof parsed.version !== 'number') {
      return { valid: false, error: 'Missing numeric backup version.' };
    }
    if (!parsed.user || typeof parsed.user !== 'object') {
      return { valid: false, error: 'Missing user object in backup.' };
    }
    if (!Array.isArray(parsed.progress)) {
      return { valid: false, error: 'Backup progress must be an array.' };
    }

    const validStatuses = new Set(['new', 'learning', 'mastered']);
    for (const item of parsed.progress) {
      if (
        !item ||
        typeof item.character !== 'string' ||
        !validStatuses.has(item.masteryStatus)
      ) {
        return { valid: false, error: 'Invalid kanji progress entry detected.' };
      }
    }

    if (parsed.quizHistory !== undefined) {
      if (!Array.isArray(parsed.quizHistory)) {
        return { valid: false, error: 'Backup quizHistory must be an array.' };
      }
      for (const item of parsed.quizHistory) {
        if (
          !item ||
          typeof item.sessionId !== 'string' ||
          typeof item.character !== 'string' ||
          !VALID_QUIZ_SOURCES.has(item.quizSource) ||
          !VALID_QUIZ_TYPES.has(item.quizType) ||
          typeof item.isCorrect !== 'boolean' ||
          typeof item.answeredAt !== 'number'
        ) {
          return {
            valid: false,
            error: 'Invalid quiz history entry detected.',
          };
        }
      }
    }

    if (parsed.reviewLogs !== undefined) {
      if (!Array.isArray(parsed.reviewLogs)) {
        return { valid: false, error: 'Backup reviewLogs must be an array.' };
      }
      for (const item of parsed.reviewLogs) {
        if (
          !item ||
          typeof item.character !== 'string' ||
          !VALID_REVIEW_RATINGS.has(item.rating) ||
          typeof item.reviewedAt !== 'number' ||
          typeof item.isRetry !== 'boolean' ||
          typeof item.stateBefore !== 'number' ||
          typeof item.intervalBefore !== 'number' ||
          typeof item.intervalAfter !== 'number' ||
          (item.durationMs !== undefined && typeof item.durationMs !== 'number')
        ) {
          return {
            valid: false,
            error: 'Invalid review log entry detected.',
          };
        }
      }
    }

    return {
      valid: true,
      payload: parsed as KanjiBackupDto,
    };
  } catch {
    return { valid: false, error: 'Invalid JSON syntax.' };
  }
}
