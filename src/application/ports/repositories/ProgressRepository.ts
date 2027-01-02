import type { KanjiProgress } from '@/domain/entities/progress';

export interface ProgressRepository {
  getAll(): Promise<Record<string, KanjiProgress>>;
  getByCharacter(character: string): Promise<KanjiProgress | null>;
  save(record: KanjiProgress): Promise<void>;
  saveMany(records: KanjiProgress[]): Promise<void>;
  delete(character: string): Promise<void>;
  deleteMany(characters: string[]): Promise<void>;
  clear(): Promise<void>;
}
