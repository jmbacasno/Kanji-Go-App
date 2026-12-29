import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiRepository } from '@/application/ports/repositories/KanjiRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export class IndexedDbKanjiRepository implements KanjiRepository {
  constructor(private readonly db: DexieClient) {}

  async getAll(): Promise<KanjiEntry[]> {
    const rows = await this.db.kanji.toArray();
    rows.sort((a, b) => {
      const freqA =
        typeof a.frequency === 'number' && a.frequency > 0
          ? a.frequency
          : Number.MAX_SAFE_INTEGER;
      const freqB =
        typeof b.frequency === 'number' && b.frequency > 0
          ? b.frequency
          : Number.MAX_SAFE_INTEGER;
      if (freqA !== freqB) return freqA - freqB;
      if (a.strokeCount !== b.strokeCount) return a.strokeCount - b.strokeCount;
      if (a.grade !== b.grade) return a.grade - b.grade;
      return a.unicode.localeCompare(b.unicode);
    });
    return rows;
  }

  async getByCharacter(character: string): Promise<KanjiEntry | null> {
    const row = await this.db.kanji.get(character);
    return row ?? null;
  }

  async count(): Promise<number> {
    return this.db.kanji.count();
  }

  async save(entry: KanjiEntry): Promise<void> {
    await this.db.kanji.put(entry);
  }

  async saveMany(entries: KanjiEntry[]): Promise<void> {
    if (entries.length === 0) return;
    await this.db.kanji.bulkPut(entries);
  }

  async delete(character: string): Promise<void> {
    await this.db.kanji.delete(character);
  }

  async deleteMany(characters: string[]): Promise<void> {
    if (characters.length === 0) return;
    await this.db.kanji.bulkDelete(characters);
  }

  async clear(): Promise<void> {
    await this.db.kanji.clear();
  }
}
