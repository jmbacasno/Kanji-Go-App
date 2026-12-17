import {
  createBackupDto,
  validateBackupDto,
} from '@/application/dtos/BackupFileDto';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import {
  DEFAULT_USER_SETTINGS,
  type UserSettingsRecord,
} from '@/domain/entities/settings';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';

export class BackupUseCases {
  constructor(
    private readonly progressRepo: ProgressRepository,
    private readonly activityRepo: ActivityRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  exportFromState(
    settings: UserSettingsRecord,
    progress: Record<string, KanjiProgressRecord>,
    activityLogs: Record<string, ActivityLogRecord>
  ): string {
    return JSON.stringify(
      createBackupDto(settings, progress, activityLogs),
      null,
      2
    );
  }

  async markExported(): Promise<UserSettingsRecord> {
    const current = await this.settingsRepo.get();
    const updated: UserSettingsRecord = {
      ...current,
      lastBackupExportAt: new Date().toISOString(),
    };
    await this.settingsRepo.save(updated);
    return updated;
  }

  async importBackup(raw: string): Promise<
    | {
        ok: true;
        settings: UserSettingsRecord;
        progress: Record<string, KanjiProgressRecord>;
        activityLogs: Record<string, ActivityLogRecord>;
      }
    | { ok: false; error: string }
  > {
    const validation = validateBackupDto(raw);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const { payload } = validation;
    const nextSettings: UserSettingsRecord = {
      ...DEFAULT_USER_SETTINGS,
      ...payload.settings,
      onboardingCompleted: true,
      key: 'user_settings',
    };

    const nextProgress: Record<string, KanjiProgressRecord> = {};
    for (const item of payload.progress) {
      nextProgress[item.kanjiId] = item;
    }

    const nextLogs: Record<string, ActivityLogRecord> = {};
    for (const log of payload.activityLogs) {
      nextLogs[log.dateKey] = log;
    }

    await Promise.all([
      this.progressRepo.clear(),
      this.activityRepo.clear(),
    ]);

    await Promise.all([
      this.settingsRepo.save(nextSettings),
      payload.progress.length > 0
        ? this.progressRepo.saveMany(payload.progress)
        : Promise.resolve(),
      payload.activityLogs.length > 0
        ? this.activityRepo.saveMany(payload.activityLogs)
        : Promise.resolve(),
    ]);

    return {
      ok: true,
      settings: nextSettings,
      progress: nextProgress,
      activityLogs: nextLogs,
    };
  }

  async resetAllData(): Promise<UserSettingsRecord> {
    await Promise.all([
      this.settingsRepo.clear(),
      this.progressRepo.clear(),
      this.activityRepo.clear(),
    ]);
    return { ...DEFAULT_USER_SETTINGS };
  }
}
