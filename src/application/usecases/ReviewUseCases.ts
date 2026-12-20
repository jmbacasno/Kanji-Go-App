import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiProgressRecord, ReviewRating } from '@/domain/entities/progress';
import type { UserSettingsRecord } from '@/domain/entities/settings';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import {
  computeNextStreak,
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
  toLocalDateKey,
  type ReviewDayState,
  type ReviewQueueItem,
} from '@/domain/services/reviewScheduler';

export interface ReviewAnswerSnapshot {
  kanjiId: string;
  dateKey: string;
  wasRetry: boolean;
  previousProgress: KanjiProgressRecord | null;
  previousActivityLog: ActivityLogRecord | null;
  previousSettings: UserSettingsRecord;
}

export interface SubmitReviewResult {
  snapshot: ReviewAnswerSnapshot;
  updatedProgress?: KanjiProgressRecord;
  updatedActivityLog?: ActivityLogRecord;
  updatedSettings?: UserSettingsRecord;
}

export class ReviewUseCases {
  constructor(
    private readonly kanjiRepo: KanjiRepository,
    private readonly progressRepo: ProgressRepository,
    private readonly activityRepo: ActivityRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  async getReviewDayState(now: Date = new Date()): Promise<ReviewDayState> {
    const [allKanji, progress, activityLogs, settings] = await Promise.all([
      this.kanjiRepo.getAll(),
      this.progressRepo.getAll(),
      this.activityRepo.getAll(),
      this.settingsRepo.get(),
    ]);

    const dailyLimit = Math.max(
      1,
      settings.dailyTarget || DEFAULT_REVIEW_DAILY_LIMIT
    );

    return computeReviewDayState({
      allKanji,
      progress,
      goalType: settings.goalType,
      dailyLimit,
      dailyReviewTracker: settings.dailyReviewTracker,
      activityLogs,
      now,
    });
  }

  previewRatings(
    record: KanjiProgressRecord,
    now: Date = new Date()
  ): Record<ReviewRating, number> {
    return previewFlashcardRatings(record, now);
  }

  advanceQueue(
    queue: readonly ReviewQueueItem[],
    cursor: number,
    rating: ReviewRating
  ): { nextQueue: ReviewQueueItem[]; nextCursor: number } {
    return advanceReviewQueue(queue, cursor, rating);
  }

  async submitAnswer(
    kanjiId: string,
    rating: ReviewRating,
    isRetry: boolean = false
  ): Promise<SubmitReviewResult> {
    const todayKey = toLocalDateKey();
    const [existingProgress, existingLog, currentSettings] = await Promise.all([
      this.progressRepo.getByKanjiId(kanjiId),
      this.activityRepo.getByDateKey(todayKey),
      this.settingsRepo.get(),
    ]);

    const snapshot: ReviewAnswerSnapshot = {
      kanjiId,
      dateKey: todayKey,
      wasRetry: isRetry,
      previousProgress: existingProgress
        ? {
            ...existingProgress,
            fsrs: existingProgress.fsrs ? { ...existingProgress.fsrs } : undefined,
          }
        : null,
      previousActivityLog: existingLog ? { ...existingLog } : null,
      previousSettings: {
        ...currentSettings,
        dailyReviewTracker: currentSettings.dailyReviewTracker
          ? {
              ...currentSettings.dailyReviewTracker,
              kanjiIds: [...currentSettings.dailyReviewTracker.kanjiIds],
            }
          : null,
      },
    };

    if (isRetry) {
      return { snapshot };
    }

    const prev = existingProgress ?? createDefaultKanjiRecord(kanjiId);
    const updatedProgress = scheduleNextReview(prev, rating, new Date(), false);

    const prevLog = existingLog ?? {
      dateKey: todayKey,
      reviewedCount: 0,
      learnedCount: 0,
    };
    const updatedActivityLog: ActivityLogRecord = {
      dateKey: todayKey,
      reviewedCount: prevLog.reviewedCount + 1,
      learnedCount: prevLog.learnedCount,
    };

    const streakUpdate = computeNextStreak(
      currentSettings.streakDays,
      currentSettings.lastStudyDate,
      todayKey
    );

    const nextDailyTracker = recordDailyReviewedKanji(
      currentSettings.dailyReviewTracker,
      kanjiId,
      todayKey,
      false
    );

    const updatedSettings: UserSettingsRecord = {
      ...currentSettings,
      ...streakUpdate,
      dailyReviewTracker: nextDailyTracker,
    };

    await Promise.all([
      this.progressRepo.save(updatedProgress),
      this.activityRepo.save(updatedActivityLog),
      this.settingsRepo.save(updatedSettings),
    ]);

    return {
      snapshot,
      updatedProgress,
      updatedActivityLog,
      updatedSettings,
    };
  }

  async restoreAnswer(snapshot: ReviewAnswerSnapshot): Promise<void> {
    if (snapshot.wasRetry) return;

    await Promise.all([
      snapshot.previousProgress
        ? this.progressRepo.save(snapshot.previousProgress)
        : this.progressRepo.deleteMany([snapshot.kanjiId]),
      snapshot.previousActivityLog
        ? this.activityRepo.save(snapshot.previousActivityLog)
        : this.activityRepo.delete(snapshot.dateKey),
      this.settingsRepo.save(snapshot.previousSettings),
    ]);
  }

  async increaseDailyLimit(amount: number): Promise<UserSettingsRecord> {
    const safeAmount = Number.isFinite(amount)
      ? Math.max(1, Math.floor(amount))
      : 1;
    const todayKey = toLocalDateKey();
    const currentSettings = await this.settingsRepo.get();
    const nextDailyTracker = increaseDailyReviewLimit(
      currentSettings.dailyReviewTracker,
      safeAmount,
      todayKey
    );

    const updatedSettings: UserSettingsRecord = {
      ...currentSettings,
      dailyReviewTracker: nextDailyTracker,
    };

    await this.settingsRepo.save(updatedSettings);
    return updatedSettings;
  }
}
