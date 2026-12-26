import type { StrokeCacheRecord } from '@/domain/entities/stroke';

export interface StrokeCacheRepository {
  getByCharacter(character: string): Promise<StrokeCacheRecord | null>;
  save(record: StrokeCacheRecord): Promise<void>;
  saveMany(records: StrokeCacheRecord[]): Promise<void>;
  delete(character: string): Promise<void>;
  clear(): Promise<void>;
}
