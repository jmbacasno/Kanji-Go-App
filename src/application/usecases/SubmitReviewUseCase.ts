import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiProgressRecord, ReviewRating } from '@/domain/entities/progress';
import type { UserSettingsRecord } from '@/domain/entities/settings';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import {
  computeNextStreak,
  createDefaultKanjiRecord,
  getLocalDateKey,
  scheduleNextReview,
} from '@/domain/services/kanjiEngine';
import { recordDailyReviewedKanji } from '@/domain/services/reviewScheduler';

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

export class SubmitReviewUseCase {
  constructor(
    private readonly progressRepo: ProgressRepository,
    private readonly activityRepo: ActivityRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  async execute(
    kanjiId: string,
    rating: ReviewRating,
    isRetry: boolean = false
  ): Promise<SubmitReviewResult> {
    const todayKey = getLocalDateKey();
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
      previousSettings: { ...currentSettings },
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
}
