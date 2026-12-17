import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { KanjiDexieDb } from '@/infrastructure/persistence/indexeddb/KanjiDexieDb';

export class IndexedDbProgressRepository implements ProgressRepository {
  constructor(private readonly db: KanjiDexieDb) {}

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

  async deleteMany(kanjiIds: string[]): Promise<void> {
    if (kanjiIds.length === 0) return;
    await this.db.kanjiProgress.bulkDelete(kanjiIds);
  }

  async clear(): Promise<void> {
    await this.db.kanjiProgress.clear();
  }
}
