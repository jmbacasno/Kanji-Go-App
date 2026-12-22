import type { KanjiProgressRecord } from '@/domain/entities/progress';

export interface ProgressRepository {
  getAll(): Promise<Record<string, KanjiProgressRecord>>;
  getByCharacter(character: string): Promise<KanjiProgressRecord | null>;
  save(record: KanjiProgressRecord): Promise<void>;
  saveMany(records: KanjiProgressRecord[]): Promise<void>;
  delete(character: string): Promise<void>;
  deleteMany(characters: string[]): Promise<void>;
  clear(): Promise<void>;
}
