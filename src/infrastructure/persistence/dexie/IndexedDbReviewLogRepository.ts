import type { ReviewLog } from '@/domain/entities/reviewLog';
import type { ReviewLogRepository } from '@/application/ports/repositories/ReviewLogRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export class IndexedDbReviewLogRepository implements ReviewLogRepository {
  constructor(private readonly db: DexieClient) {}

  async getAll(): Promise<ReviewLog[]> {
    return this.db.reviewLogs.orderBy('reviewedAt').reverse().toArray();
  }

  async getByCharacter(character: string): Promise<ReviewLog[]> {
    const rows = await this.db.reviewLogs
      .where('character')
      .equals(character)
      .toArray();
    rows.sort((a, b) => b.reviewedAt - a.reviewedAt);
    return rows;
  }

  async add(record: Omit<ReviewLog, 'id'>): Promise<number> {
    const row: ReviewLog = {
      character: record.character,
      rating: record.rating,
      reviewedAt: record.reviewedAt,
      isRetry: record.isRetry,
      stateBefore: record.stateBefore,
      intervalBefore: record.intervalBefore,
      intervalAfter: record.intervalAfter,
      ...(record.durationMs !== undefined ? { durationMs: record.durationMs } : {}),
    };
    return this.db.reviewLogs.add(row);
  }

  async saveMany(records: readonly Omit<ReviewLog, 'id'>[]): Promise<void> {
    if (records.length === 0) return;
    const rows: ReviewLog[] = records.map((record) => ({
      character: record.character,
      rating: record.rating,
      reviewedAt: record.reviewedAt,
      isRetry: record.isRetry,
      stateBefore: record.stateBefore,
      intervalBefore: record.intervalBefore,
      intervalAfter: record.intervalAfter,
      ...(record.durationMs !== undefined ? { durationMs: record.durationMs } : {}),
    }));
    await this.db.reviewLogs.bulkAdd(rows);
  }

  async delete(id: number): Promise<void> {
    await this.db.reviewLogs.delete(id);
  }

  async clear(): Promise<void> {
    await this.db.reviewLogs.clear();
  }
}
