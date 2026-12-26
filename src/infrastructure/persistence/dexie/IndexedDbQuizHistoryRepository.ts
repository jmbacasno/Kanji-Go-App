import type { QuizHistoryRecord } from '@/domain/entities/quiz';
import type { QuizHistoryRepository } from '@/application/ports/repositories/QuizHistoryRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export class IndexedDbQuizHistoryRepository implements QuizHistoryRepository {
  constructor(private readonly db: DexieClient) {}

  async getAll(): Promise<QuizHistoryRecord[]> {
    return this.db.quizHistory.orderBy('answeredAt').reverse().toArray();
  }

  async getByCharacter(character: string): Promise<QuizHistoryRecord[]> {
    const rows = await this.db.quizHistory
      .where('character')
      .equals(character)
      .toArray();
    rows.sort((a, b) => b.answeredAt - a.answeredAt);
    return rows;
  }

  async saveMany(records: readonly Omit<QuizHistoryRecord, 'id'>[]): Promise<void> {
    if (records.length === 0) return;
    const rows: QuizHistoryRecord[] = records.map((r) => ({
      sessionId: r.sessionId,
      character: r.character,
      quizSource: r.quizSource,
      quizType: r.quizType,
      isCorrect: r.isCorrect,
      answeredAt: r.answeredAt,
    }));
    await this.db.quizHistory.bulkAdd(rows);
  }

  async clear(): Promise<void> {
    await this.db.quizHistory.clear();
  }
}
