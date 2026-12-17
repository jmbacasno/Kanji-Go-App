import type { KanjiEntry } from '@/domain/entities/kanji';

export interface KanjiRepository {
  getAll(): Promise<KanjiEntry[]>;
  getById(id: string): Promise<KanjiEntry | null>;
  getByCharacter(character: string): Promise<KanjiEntry | null>;
}
