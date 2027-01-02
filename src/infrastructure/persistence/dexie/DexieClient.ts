import Dexie, { type Table } from 'dexie';
import type {
  ComponentEntry,
  KanjiComponentsEntry,
  KanjiEntry,
  RadicalEntry,
} from '@/domain/entities/kanji';
import type { KanjiProgress } from '@/domain/entities/progress';
import type { QuizLog } from '@/domain/entities/quiz';
import type { ReviewLog } from '@/domain/entities/reviewLog';
import type { StrokeCacheRecord } from '@/domain/entities/stroke';
import type { User } from '@/domain/entities/user';

export interface StoredUserRow extends User {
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
  kanjiProgress!: Table<KanjiProgress, string>;
  quizHistory!: Table<QuizLog, number>;
  reviewLogs!: Table<ReviewLog, number>;
  strokeCache!: Table<StrokeCacheRecord, string>;
  user!: Table<StoredUserRow, string>;
  meta!: Table<MetaRecord, string>;

  constructor() {
    super('KanjiGoTrackerDB');
    this.version(1).stores({
      kanji: 'character, level, grade, frequency',
      radicals: 'radical, radicalNumber, strokes',
      components: 'component, strokes',
      kanjiComponents: 'character, *components',
      kanjiProgress: 'character, masteryStatus, isInStudyList',
      quizHistory: '++id, sessionId, character, quizType, answeredAt',
      reviewLogs: '++id, character, reviewedAt, rating',
      strokeCache: 'character',
      user: 'id',
      meta: 'key',
    });
  }
}

export const dexieClient = new DexieClient();
