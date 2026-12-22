import Dexie, { type Table } from 'dexie';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type {
  ComponentEntry,
  KanjiComponentsEntry,
  KanjiEntry,
  RadicalEntry,
} from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { Settings } from '@/domain/entities/settings';
import type { StrokeCacheRecord } from '@/domain/entities/stroke';
import type { UserRecord } from '@/domain/entities/user';

export interface StoredUserRow extends UserRecord {
  id: string;
}

export interface StoredSettingsRow extends Settings {
  id: string;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}

export const SINGLETON_ROW_ID = 'current';

export class DexieClient extends Dexie {
  kanji!: Table<KanjiEntry, string>;
  radicals!: Table<RadicalEntry, string>;
  components!: Table<ComponentEntry, string>;
  kanjiComponents!: Table<KanjiComponentsEntry, string>;
  kanjiProgress!: Table<KanjiProgressRecord, string>;
  activityLogs!: Table<ActivityLogRecord, string>;
  strokeCache!: Table<StrokeCacheRecord, string>;
  user!: Table<StoredUserRow, string>;
  settings!: Table<StoredSettingsRow, string>;
  meta!: Table<MetaRecord, string>;

  constructor() {
    super('KanjiGoTrackerDB');
    this.version(1).stores({
      kanji: 'character, level, grade, frequency',
      radicals: 'radical, radicalNumber, strokes',
      components: 'component, strokes',
      kanjiComponents: 'character, *components',
      kanjiProgress: 'character, status, nextReviewAt, inStudyList',
      activityLogs: 'dateKey',
      strokeCache: 'character',
      user: 'id',
      settings: 'id',
      meta: 'key',
    });
  }
}

export const dexieClient = new DexieClient();
