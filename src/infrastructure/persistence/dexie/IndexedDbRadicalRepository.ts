import type { RadicalEntry } from '@/domain/entities/kanji';
import type { RadicalRepository } from '@/application/ports/repositories/RadicalRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export class IndexedDbRadicalRepository implements RadicalRepository {
  constructor(private readonly db: DexieClient) {}

  async getAll(): Promise<RadicalEntry[]> {
    const rows = await this.db.radicals.toArray();
    rows.sort((a, b) => {
      if (a.strokeCount !== b.strokeCount) return a.strokeCount - b.strokeCount;
      return a.radicalNumber - b.radicalNumber;
    });
    return rows;
  }

  async getByRadical(radical: string): Promise<RadicalEntry | null> {
    const row = await this.db.radicals.get(radical);
    return row ?? null;
  }

  async count(): Promise<number> {
    return this.db.radicals.count();
  }

  async saveMany(entries: RadicalEntry[]): Promise<void> {
    if (entries.length === 0) return;
    await this.db.radicals.bulkPut(entries);
  }

  async clear(): Promise<void> {
    await this.db.radicals.clear();
  }
}
