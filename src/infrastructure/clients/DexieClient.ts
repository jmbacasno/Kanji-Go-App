import Dexie, { type Table } from 'dexie';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { StrokeCacheRecord } from '@/domain/entities/stroke';

export class DexieClient extends Dexie {
  kanji!: Table<KanjiEntry, string>;
  kanjiProgress!: Table<KanjiProgressRecord, string>;
  activityLogs!: Table<ActivityLogRecord, string>;
  strokeCache!: Table<StrokeCacheRecord, string>;

  constructor() {
    super('KanjiGoTrackerDB');
    this.version(4).stores({
      kanji: 'id, &character, learningOrder, jlptLevel, grade',
      kanjiProgress: 'kanjiId, status, nextReviewAt, inStudyList',
      activityLogs: 'dateKey',
      strokeCache: 'code',
      settings: null,
    });
  }
}

export const dexieClient = new DexieClient();
