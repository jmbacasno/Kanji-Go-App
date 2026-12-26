import type { StrokeCacheRecord } from '@/domain/entities/stroke';
import type { StrokeCacheRepository } from '@/application/ports/repositories/StrokeCacheRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export class IndexedDbStrokeCacheRepository implements StrokeCacheRepository {
  constructor(private readonly db: DexieClient) {}

  async getByCharacter(character: string): Promise<StrokeCacheRecord | null> {
    const row = await this.db.strokeCache.get(character);
    return row ?? null;
  }

  async save(record: StrokeCacheRecord): Promise<void> {
    await this.db.strokeCache.put(record);
  }

  async saveMany(records: StrokeCacheRecord[]): Promise<void> {
    if (records.length === 0) return;
    await this.db.strokeCache.bulkPut(records);
  }

  async delete(character: string): Promise<void> {
    await this.db.strokeCache.delete(character);
  }

  async clear(): Promise<void> {
    await this.db.strokeCache.clear();
  }
}
