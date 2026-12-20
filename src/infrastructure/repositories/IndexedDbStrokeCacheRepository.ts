import type { StrokeCacheRecord } from '@/domain/entities/stroke';
import type { StrokeCacheRepository } from '@/domain/repositories/StrokeCacheRepository';
import type { DexieClient } from '@/infrastructure/clients/DexieClient';

export class IndexedDbStrokeCacheRepository implements StrokeCacheRepository {
  constructor(private readonly db: DexieClient) {}

  async getByCode(code: string): Promise<StrokeCacheRecord | null> {
    const row = await this.db.strokeCache.get(code);
    return row ?? null;
  }

  async save(record: StrokeCacheRecord): Promise<void> {
    await this.db.strokeCache.put(record);
  }

  async saveMany(records: StrokeCacheRecord[]): Promise<void> {
    if (records.length === 0) return;
    await this.db.strokeCache.bulkPut(records);
  }

  async delete(code: string): Promise<void> {
    await this.db.strokeCache.delete(code);
  }

  async clear(): Promise<void> {
    await this.db.strokeCache.clear();
  }
}
