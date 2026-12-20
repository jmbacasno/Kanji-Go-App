import type { ActivityLogRecord } from '@/domain/entities/activity';

export interface ActivityRepository {
  getAll(): Promise<Record<string, ActivityLogRecord>>;
  getByDateKey(dateKey: string): Promise<ActivityLogRecord | null>;
  save(record: ActivityLogRecord): Promise<void>;
  saveMany(records: ActivityLogRecord[]): Promise<void>;
  delete(dateKey: string): Promise<void>;
  deleteMany(dateKeys: string[]): Promise<void>;
  clear(): Promise<void>;
}
