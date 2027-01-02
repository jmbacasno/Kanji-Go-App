import type { ReviewLog } from '@/domain/entities/reviewLog';

export interface ReviewLogRepository {
  getAll(): Promise<ReviewLog[]>;
  getByCharacter(character: string): Promise<ReviewLog[]>;
  add(record: Omit<ReviewLog, 'id'>): Promise<number>;
  saveMany(records: readonly Omit<ReviewLog, 'id'>[]): Promise<void>;
  delete(id: number): Promise<void>;
  clear(): Promise<void>;
}
