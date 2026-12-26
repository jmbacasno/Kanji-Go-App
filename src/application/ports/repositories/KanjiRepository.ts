import type { KanjiEntry } from '@/domain/entities/kanji';

export interface KanjiRepository {
  getAll(): Promise<KanjiEntry[]>;
  getByCharacter(character: string): Promise<KanjiEntry | null>;
  count(): Promise<number>;
  save(entry: KanjiEntry): Promise<void>;
  saveMany(entries: KanjiEntry[]): Promise<void>;
  delete(character: string): Promise<void>;
  deleteMany(characters: string[]): Promise<void>;
  clear(): Promise<void>;
}
