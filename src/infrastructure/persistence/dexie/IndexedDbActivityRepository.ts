import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { ActivityRepository } from '@/application/ports/repositories/ActivityRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export class IndexedDbActivityRepository implements ActivityRepository {
  constructor(private readonly db: DexieClient) {}

  async getAll(): Promise<Record<string, ActivityLogRecord>> {
    const rows = await this.db.activityLogs.toArray();
    const map: Record<string, ActivityLogRecord> = {};
    for (const row of rows) {
      map[row.dateKey] = row;
    }
    return map;
  }

  async getByDateKey(dateKey: string): Promise<ActivityLogRecord | null> {
    const row = await this.db.activityLogs.get(dateKey);
    return row ?? null;
  }

  async save(record: ActivityLogRecord): Promise<void> {
    await this.db.activityLogs.put(record);
  }

  async saveMany(records: ActivityLogRecord[]): Promise<void> {
    if (records.length === 0) return;
    await this.db.activityLogs.bulkPut(records);
  }

  async delete(dateKey: string): Promise<void> {
    await this.db.activityLogs.delete(dateKey);
  }

  async deleteMany(dateKeys: string[]): Promise<void> {
    if (dateKeys.length === 0) return;
    await this.db.activityLogs.bulkDelete(dateKeys);
  }

  async clear(): Promise<void> {
    await this.db.activityLogs.clear();
  }
}
