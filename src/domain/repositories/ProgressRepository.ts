import type { KanjiProgressRecord } from '@/domain/entities/progress';

export interface ProgressRepository {
  getAll(): Promise<Record<string, KanjiProgressRecord>>;
  getByKanjiId(kanjiId: string): Promise<KanjiProgressRecord | null>;
  save(record: KanjiProgressRecord): Promise<void>;
  saveMany(records: KanjiProgressRecord[]): Promise<void>;
  delete(kanjiId: string): Promise<void>;
  deleteMany(kanjiIds: string[]): Promise<void>;
  clear(): Promise<void>;
}
