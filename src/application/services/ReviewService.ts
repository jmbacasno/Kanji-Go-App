import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiProgressRecord, ReviewRating } from '@/domain/entities/progress';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import {
  createDefaultKanjiRecord,
  scheduleNextReview,
} from '@/domain/services/kanjiEngine';
import {
  DEFAULT_REVIEW_DAILY_LIMIT,
  advanceReviewQueue,
  computeReviewDayState,
  increaseDailyReviewLimit,
  previewFlashcardRatings,
  recordDailyReviewedKanji,
  type RatingPreview,
  type ReviewDayState,
  type ReviewQueueItem,
} from '@/domain/services/reviewScheduler';
import {
  getCardStage,
  isShortTermState,
  type CardStage,
} from '@/domain/services/scheduler';
import { toLocalDateKey } from '@/shared/utils/date';

export { getCardStage, type CardStage };

export interface ReviewAnswerSnapshot {
  character: string;
  dateKey: string;
  wasRetry: boolean;
  previousProgress: KanjiProgressRecord | null;
  previousActivityLog: ActivityLogRecord | null;
}

export interface SubmitReviewResult {
  snapshot: ReviewAnswerSnapshot;
  updatedProgress: KanjiProgressRecord;
  updatedActivityLog: ActivityLogRecord;
  staysInSession: boolean;
  scheduledMinutes: number;
}

export class ReviewService {
  constructor(private readonly uow: UnitOfWork) {}

  async getReviewDayState(now: Date = new Date()): Promise<ReviewDayState> {
    const [allKanji, progress, activityLogs, user] = await Promise.all([
      this.uow.kanji.getAll(),
      this.uow.progress.getAll(),
      this.uow.activity.getAll(),
      this.uow.user.get(),
    ]);

    const dailyLimit = Math.max(
      1,
      user.dailyReviewTarget || DEFAULT_REVIEW_DAILY_LIMIT
    );

    return computeReviewDayState({
      allKanji,
      progress,
      goalType: user.goalType,
      dailyLimit,
      activityLogs,
      now,
    });
  }

  previewRatings(
    record: KanjiProgressRecord,
    now: Date = new Date()
  ): Record<ReviewRating, RatingPreview> {
    return previewFlashcardRatings(record, now);
  }

  advanceQueue(
    queue: readonly ReviewQueueItem[],
    cursor: number,
    rating: ReviewRating,
    options?: { staysInSession?: boolean; scheduledMinutes?: number }
  ): { nextQueue: ReviewQueueItem[]; nextCursor: number } {
    return advanceReviewQueue(queue, cursor, rating, options);
  }

  async submitAnswer(
    character: string,
    rating: ReviewRating,
    isRetry: boolean = false
  ): Promise<SubmitReviewResult> {
    return this.uow.transaction(async () => {
      const todayKey = toLocalDateKey();
      const [existingProgress, existingLog] = await Promise.all([
        this.uow.progress.getByCharacter(character),
        this.uow.activity.getByDateKey(todayKey),
      ]);

      const snapshot: ReviewAnswerSnapshot = {
        character,
        dateKey: todayKey,
        wasRetry: isRetry,
        previousProgress: existingProgress
          ? {
              ...existingProgress,
              fsrs: existingProgress.fsrs
                ? { ...existingProgress.fsrs }
                : undefined,
            }
          : null,
        previousActivityLog: existingLog
          ? {
              ...existingLog,
              reviewedCharacters: existingLog.reviewedCharacters
                ? [...existingLog.reviewedCharacters]
                : undefined,
            }
          : null,
      };

      const now = new Date();
      const prev = existingProgress ?? createDefaultKanjiRecord(character);
      const updatedProgress = scheduleNextReview(prev, rating, now, false);
      const staysInSession = isShortTermState(updatedProgress.fsrs?.state);
      const scheduledMinutes =
        staysInSession && updatedProgress.nextReviewAt
          ? Math.max(
              1,
              Math.round(
                (Date.parse(updatedProgress.nextReviewAt) - now.getTime()) /
                  60_000
              )
            )
          : updatedProgress.intervalDays * 1440;

      const prevLog = existingLog ?? {
        dateKey: todayKey,
        reviewedCount: 0,
        learnedCount: 0,
      };
      const nextReviewedCharacters = recordDailyReviewedKanji(
        prevLog,
        character,
        todayKey,
        false
      );
      const updatedActivityLog: ActivityLogRecord = {
        ...prevLog,
        reviewedCount: prevLog.reviewedCount + 1,
        reviewedCharacters: nextReviewedCharacters,
      };

      await Promise.all([
        this.uow.progress.save(updatedProgress),
        this.uow.activity.save(updatedActivityLog),
      ]);

      return {
        snapshot,
        updatedProgress,
        updatedActivityLog,
        staysInSession,
        scheduledMinutes,
      };
    });
  }

  async restoreAnswer(snapshot: ReviewAnswerSnapshot): Promise<void> {
    await this.uow.transaction(async () => {
      await Promise.all([
        snapshot.previousProgress
          ? this.uow.progress.save(snapshot.previousProgress)
          : this.uow.progress.deleteMany([snapshot.character]),
        snapshot.previousActivityLog
          ? this.uow.activity.save(snapshot.previousActivityLog)
          : this.uow.activity.delete(snapshot.dateKey),
      ]);
    });
  }

  async increaseDailyLimit(amount: number): Promise<ActivityLogRecord> {
    const safeAmount = Number.isFinite(amount)
      ? Math.max(1, Math.floor(amount))
      : 1;
    const todayKey = toLocalDateKey();
    const existingLog = await this.uow.activity.getByDateKey(todayKey);
    const updatedLog = increaseDailyReviewLimit(
      existingLog,
      safeAmount,
      todayKey
    );

    await this.uow.activity.save(updatedLog);
    return updatedLog;
  }
}
