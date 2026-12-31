import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { JlptLevel, KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type {
  QuizHistoryRecord,
  QuizMode,
  QuizPoolFilter,
  QuizQuestion,
} from '@/domain/entities/quiz';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import type { StrokeService } from '@/application/services/StrokeService';
import {
  computeManualStatusRecord,
  createDefaultKanjiRecord,
} from '@/domain/services/kanjiEngine';
import {
  buildDeckQuizQuestions,
  buildKanjiPracticeQuestions,
  buildRetryQuizQuestions,
  getValidComponentGroupIndices,
  isKanjiEligibleForMode,
} from '@/domain/services/quizEngine';
import {
  summarizeKanjiQuizHistory,
  summarizeQuizHistory,
  type KanjiQuizHistorySummary,
  type QuizHistorySummary,
} from '@/domain/services/quizHistoryEngine';
import { toLocalDateKey } from '@/shared/utils/date';

export class QuizService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly strokeService: StrokeService
  ) {}

  isEligibleForMode(entry: KanjiEntry, mode: QuizMode): boolean {
    return isKanjiEligibleForMode(entry, mode);
  }

  async generateDeckQuiz(params: {
    poolFilter: QuizPoolFilter;
    jlptLevels?: readonly JlptLevel[];
    mode: QuizMode;
    questionCount: number;
  }): Promise<QuizQuestion[]> {
    const [allKanji, progress] = await Promise.all([
      this.uow.kanji.getAll(),
      this.uow.progress.getAll(),
    ]);

    return buildDeckQuizQuestions({
      allKanji,
      progress,
      poolFilter: params.poolFilter,
      jlptLevels: params.jlptLevels,
      mode: params.mode,
      questionCount: params.questionCount,
    });
  }

  async getPracticeComponentCount(character: string): Promise<number> {
    const strokeData = await this.strokeService
      .getStrokes(character)
      .catch(() => null);
    if (!strokeData) return 0;
    return getValidComponentGroupIndices(
      strokeData.groups,
      strokeData.paths.length
    ).length;
  }

  async generateKanjiPracticeQuiz(character: string): Promise<QuizQuestion[]> {
    const [allKanji, strokeData] = await Promise.all([
      this.uow.kanji.getAll(),
      this.strokeService.getStrokes(character).catch(() => null),
    ]);
    const componentGroupIndices = strokeData
      ? getValidComponentGroupIndices(
          strokeData.groups,
          strokeData.paths.length
        )
      : [];
    return buildKanjiPracticeQuestions(
      allKanji,
      character,
      componentGroupIndices
    );
  }

  async generateRetryQuiz(params: {
    characters: readonly string[];
    mode: QuizMode;
  }): Promise<QuizQuestion[]> {
    const allKanji = await this.uow.kanji.getAll();
    return buildRetryQuizQuestions({
      allKanji,
      characters: params.characters,
      mode: params.mode,
    });
  }

  async getAllHistory(): Promise<QuizHistoryRecord[]> {
    return this.uow.quizHistory.getAll();
  }

  async getHistorySummary(): Promise<QuizHistorySummary> {
    const records = await this.uow.quizHistory.getAll();
    return summarizeQuizHistory(records);
  }

  async getCharacterHistorySummary(
    character: string
  ): Promise<KanjiQuizHistorySummary> {
    const records = await this.uow.quizHistory.getByCharacter(character);
    return summarizeKanjiQuizHistory(records);
  }

  async recordCompletion(
    answeredCount: number,
    encounteredCharacters: readonly string[] = [],
    historyEntries: readonly Omit<QuizHistoryRecord, 'id'>[] = []
  ): Promise<{
    updatedActivityLog?: ActivityLogRecord;
    updatedProgressRecords: KanjiProgressRecord[];
    newlyLearnedCharacters: string[];
  }> {
    if (
      answeredCount <= 0 &&
      encounteredCharacters.length === 0 &&
      historyEntries.length === 0
    ) {
      return { updatedProgressRecords: [], newlyLearnedCharacters: [] };
    }

    return this.uow.transaction(async () => {
      const uniqueEncountered = Array.from(new Set(encounteredCharacters));
      const updatedProgressRecords: KanjiProgressRecord[] = [];
      const newlyLearnedCharacters: string[] = [];

      if (uniqueEncountered.length > 0) {
        const now = new Date();
        const progress = await this.uow.progress.getAll();
        for (const character of uniqueEncountered) {
          const existing = progress[character];
          if ((existing?.status ?? 'new') !== 'new') {
            continue;
          }
          const base = existing ?? createDefaultKanjiRecord(character);
          updatedProgressRecords.push(
            computeManualStatusRecord(base, 'learning', now)
          );
          newlyLearnedCharacters.push(character);
        }

        if (updatedProgressRecords.length > 0) {
          await this.uow.progress.saveMany(updatedProgressRecords);
        }
      }

      if (historyEntries.length > 0) {
        await this.uow.quizHistory.saveMany(historyEntries);
      }

      if (answeredCount <= 0 && newlyLearnedCharacters.length === 0) {
        return { updatedProgressRecords, newlyLearnedCharacters };
      }

      const todayKey = toLocalDateKey();
      const prevLog = (await this.uow.activity.getByDateKey(todayKey)) ?? {
        dateKey: todayKey,
        reviewedCount: 0,
        learnedCount: 0,
      };
      const updatedActivityLog: ActivityLogRecord = {
        ...prevLog,
        reviewedCount: prevLog.reviewedCount + Math.max(0, answeredCount),
        learnedCount: prevLog.learnedCount + newlyLearnedCharacters.length,
      };

      await this.uow.activity.save(updatedActivityLog);

      return {
        updatedActivityLog,
        updatedProgressRecords,
        newlyLearnedCharacters,
      };
    });
  }
}
