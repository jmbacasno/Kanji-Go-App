import type { KanjiEntry } from '@/domain/entities/kanji';

export interface KanjiRepository {
  getAll(): Promise<KanjiEntry[]>;
  getById(id: string): Promise<KanjiEntry | null>;
  getByCharacter(character: string): Promise<KanjiEntry | null>;
  count(): Promise<number>;
  save(entry: KanjiEntry): Promise<void>;
  saveMany(entries: KanjiEntry[]): Promise<void>;
  delete(id: string): Promise<void>;
  deleteMany(ids: string[]): Promise<void>;
  clear(): Promise<void>;
}
