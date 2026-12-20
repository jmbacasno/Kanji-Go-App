import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { DexieClient } from '@/infrastructure/clients/DexieClient';

export class IndexedDbKanjiRepository implements KanjiRepository {
  constructor(private readonly db: DexieClient) {}

  async getAll(): Promise<KanjiEntry[]> {
    return this.db.kanji.orderBy('learningOrder').toArray();
  }

  async getById(id: string): Promise<KanjiEntry | null> {
    const row = await this.db.kanji.get(id);
    return row ?? null;
  }

  async getByCharacter(character: string): Promise<KanjiEntry | null> {
    const row = await this.db.kanji.where('character').equals(character).first();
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

  async delete(id: string): Promise<void> {
    await this.db.kanji.delete(id);
  }

  async deleteMany(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.kanji.bulkDelete(ids);
  }

  async clear(): Promise<void> {
    await this.db.kanji.clear();
  }
}
