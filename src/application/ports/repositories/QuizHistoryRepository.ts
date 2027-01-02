import type { QuizLog } from '@/domain/entities/quiz';

export interface QuizHistoryRepository {
  getAll(): Promise<QuizLog[]>;
  getByCharacter(character: string): Promise<QuizLog[]>;
  saveMany(records: readonly Omit<QuizLog, 'id'>[]): Promise<void>;
  clear(): Promise<void>;
}
