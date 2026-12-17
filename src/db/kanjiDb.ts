import Dexie, { type Table } from 'dexie';
import type {
  ActivityLogRecord,
  KanjiProgressRecord,
  StrokeCacheRecord,
  UserSettingsRecord,
} from '@/types/kanji';

class KanjiGoDatabase extends Dexie {
  kanjiProgress!: Table<KanjiProgressRecord, string>;
  activityLogs!: Table<ActivityLogRecord, string>;
  settings!: Table<UserSettingsRecord, string>;
  strokeCache!: Table<StrokeCacheRecord, string>;

  constructor() {
    super('KanjiGoTrackerDB');
    this.version(1).stores({
      kanjiProgress: 'kanjiId, status, nextReviewAt, inStudyList',
      activityLogs: 'dateKey',
      settings: 'key',
    });
    this.version(2).stores({
      kanjiProgress: 'kanjiId, status, nextReviewAt, inStudyList',
      activityLogs: 'dateKey',
      settings: 'key',
      strokeCache: 'code',
    });
  }
}

export const kanjiDb = new KanjiGoDatabase();

export const DEFAULT_USER_SETTINGS: UserSettingsRecord = {
  key: 'user_settings',
  onboardingCompleted: false,
  goalType: 'jlpt-n5',
  dailyTarget: 20,
  theme: 'light',
  streakDays: 0,
  lastStudyDate: null,
  soundEnabled: true,
  lastBackupExportAt: null,
  dailyKanjiPick: null,
  dailyReviewTracker: null,
};

export async function loadTrackerFromDb(): Promise<{
  progress: Record<string, KanjiProgressRecord>;
  activityLogs: Record<string, ActivityLogRecord>;
  settings: UserSettingsRecord | null;
}> {
  const [progressRows, activityRows, settingsRow] = await Promise.all([
    kanjiDb.kanjiProgress.toArray(),
    kanjiDb.activityLogs.toArray(),
    kanjiDb.settings.get('user_settings'),
  ]);

  const progress: Record<string, KanjiProgressRecord> = {};
  for (const row of progressRows) {
    progress[row.kanjiId] = row;
  }

  const activityLogs: Record<string, ActivityLogRecord> = {};
  for (const row of activityRows) {
    activityLogs[row.dateKey] = row;
  }

  return {
    progress,
    activityLogs,
    settings: settingsRow
      ? { ...DEFAULT_USER_SETTINGS, ...settingsRow }
      : null,
  };
}
