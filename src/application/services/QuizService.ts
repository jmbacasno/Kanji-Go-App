import type { JlptLevel, KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiProgress } from '@/domain/entities/progress';
import type {
  QuizLog,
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

export class QuizService {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly strokeService: StrokeService
  ) {}

  getMissingComponentEligibleCharacters(): Promise<ReadonlySet<string>> {
    return this.strokeService.getMissingComponentEligibleCharacters();
  }

  isEligibleForMode(
    entry: KanjiEntry,
    mode: QuizMode,
    missingComponentEligibleCharacters?: ReadonlySet<string>
  ): boolean {
    return isKanjiEligibleForMode(
      entry,
      mode,
      missingComponentEligibleCharacters
    );
  }

  async generateDeckQuiz(params: {
    poolFilter: QuizPoolFilter;
    jlptLevels?: readonly JlptLevel[];
    mode: QuizMode;
    questionCount: number;
  }): Promise<QuizQuestion[]> {
    const [allKanji, progress, missingComponentEligibleCharacters] =
      await Promise.all([
        this.uow.kanji.getAll(),
        this.uow.progress.getAll(),
        this.strokeService.getMissingComponentEligibleCharacters(),
      ]);

    return buildDeckQuizQuestions({
      allKanji,
      progress,
      poolFilter: params.poolFilter,
      jlptLevels: params.jlptLevels,
      mode: params.mode,
      questionCount: params.questionCount,
      missingComponentEligibleCharacters,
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
    const [allKanji, missingComponentEligibleCharacters] = await Promise.all([
      this.uow.kanji.getAll(),
      this.strokeService.getMissingComponentEligibleCharacters(),
    ]);
    return buildRetryQuizQuestions({
      allKanji,
      characters: params.characters,
      mode: params.mode,
      missingComponentEligibleCharacters,
    });
  }

  async getAllHistory(): Promise<QuizLog[]> {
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
    historyEntries: readonly Omit<QuizLog, 'id'>[] = []
  ): Promise<{
    updatedProgressRecords: KanjiProgress[];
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
      const updatedProgressRecords: KanjiProgress[] = [];
      const newlyLearnedCharacters: string[] = [];

      if (uniqueEncountered.length > 0) {
        const now = new Date();
        const progress = await this.uow.progress.getAll();
        for (const character of uniqueEncountered) {
          const existing = progress[character];
          if ((existing?.masteryStatus ?? 'new') !== 'new') {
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

      return {
        updatedProgressRecords,
        newlyLearnedCharacters,
      };
    });
  }
}
