import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { UserSettingsRecord } from '@/domain/entities/settings';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import { computeNextStreak, getLocalDateKey } from '@/domain/services/kanjiEngine';

export class RecordQuizActivityUseCase {
  constructor(
    private readonly activityRepo: ActivityRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  async execute(answeredCount: number): Promise<{
    updatedActivityLog?: ActivityLogRecord;
    updatedSettings?: UserSettingsRecord;
  }> {
    if (answeredCount <= 0) return {};

    const todayKey = getLocalDateKey();
    const [existingLog, currentSettings] = await Promise.all([
      this.activityRepo.getByDateKey(todayKey),
      this.settingsRepo.get(),
    ]);

    const prevLog = existingLog ?? {
      dateKey: todayKey,
      reviewedCount: 0,
      learnedCount: 0,
    };
    const updatedActivityLog: ActivityLogRecord = {
      dateKey: todayKey,
      reviewedCount: prevLog.reviewedCount + answeredCount,
      learnedCount: prevLog.learnedCount,
    };

    const streakUpdate = computeNextStreak(
      currentSettings.streakDays,
      currentSettings.lastStudyDate,
      todayKey
    );

    const updatedSettings: UserSettingsRecord = {
      ...currentSettings,
      ...streakUpdate,
    };

    await Promise.all([
      this.activityRepo.save(updatedActivityLog),
      this.settingsRepo.save(updatedSettings),
    ]);

    return { updatedActivityLog, updatedSettings };
  }
}
