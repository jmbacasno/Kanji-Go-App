import type { StrokeCacheRecord } from '@/domain/entities/stroke';

export interface StrokeCacheRepository {
  getByCode(code: string): Promise<StrokeCacheRecord | null>;
  save(record: StrokeCacheRecord): Promise<void>;
  saveMany(records: StrokeCacheRecord[]): Promise<void>;
  delete(code: string): Promise<void>;
  clear(): Promise<void>;
}
