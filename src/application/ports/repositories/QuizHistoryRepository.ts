import type { QuizHistoryRecord } from '@/domain/entities/quiz';

export interface QuizHistoryRepository {
  getAll(): Promise<QuizHistoryRecord[]>;
  getByCharacter(character: string): Promise<QuizHistoryRecord[]>;
  saveMany(records: readonly Omit<QuizHistoryRecord, 'id'>[]): Promise<void>;
  clear(): Promise<void>;
}
