import type { KanjiProgress } from '@/domain/entities/progress';
import type { ProgressRepository } from '@/application/ports/repositories/ProgressRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export class IndexedDbProgressRepository implements ProgressRepository {
  constructor(private readonly db: DexieClient) {}

  async getAll(): Promise<Record<string, KanjiProgress>> {
    const rows = await this.db.kanjiProgress.toArray();
    const map: Record<string, KanjiProgress> = {};
    for (const row of rows) {
      map[row.character] = row;
    }
    return map;
  }

  async getByCharacter(character: string): Promise<KanjiProgress | null> {
    const row = await this.db.kanjiProgress.get(character);
    return row ?? null;
  }

  async save(record: KanjiProgress): Promise<void> {
    await this.db.kanjiProgress.put(record);
  }

  async saveMany(records: KanjiProgress[]): Promise<void> {
    if (records.length === 0) return;
    await this.db.kanjiProgress.bulkPut(records);
  }

  async delete(character: string): Promise<void> {
    await this.db.kanjiProgress.delete(character);
  }

  async deleteMany(characters: string[]): Promise<void> {
    if (characters.length === 0) return;
    await this.db.kanjiProgress.bulkDelete(characters);
  }

  async clear(): Promise<void> {
    await this.db.kanjiProgress.clear();
  }
}
