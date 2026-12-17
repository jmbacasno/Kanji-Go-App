import Dexie, { type Table } from 'dexie';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { UserSettingsRecord } from '@/domain/entities/settings';
import type { StrokeCacheRecord } from '@/domain/entities/stroke';

export class KanjiDexieDb extends Dexie {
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

export const kanjiDexieDb = new KanjiDexieDb();
