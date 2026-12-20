import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { DexieClient } from '@/infrastructure/clients/DexieClient';

export class IndexedDbProgressRepository implements ProgressRepository {
  constructor(private readonly db: DexieClient) {}

  async getAll(): Promise<Record<string, KanjiProgressRecord>> {
    const rows = await this.db.kanjiProgress.toArray();
    const map: Record<string, KanjiProgressRecord> = {};
    for (const row of rows) {
      map[row.kanjiId] = row;
    }
    return map;
  }

  async getByKanjiId(kanjiId: string): Promise<KanjiProgressRecord | null> {
    const row = await this.db.kanjiProgress.get(kanjiId);
    return row ?? null;
  }

  async save(record: KanjiProgressRecord): Promise<void> {
    await this.db.kanjiProgress.put(record);
  }

  async saveMany(records: KanjiProgressRecord[]): Promise<void> {
    if (records.length === 0) return;
    await this.db.kanjiProgress.bulkPut(records);
  }

  async delete(kanjiId: string): Promise<void> {
    await this.db.kanjiProgress.delete(kanjiId);
  }

  async deleteMany(kanjiIds: string[]): Promise<void> {
    if (kanjiIds.length === 0) return;
    await this.db.kanjiProgress.bulkDelete(kanjiIds);
  }

  async clear(): Promise<void> {
    await this.db.kanjiProgress.clear();
  }
}
