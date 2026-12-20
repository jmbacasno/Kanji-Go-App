import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiEntry, KanjiExample } from '@/domain/entities/kanji';
import type {
  QuizMode,
  QuizOption,
  QuizPoolFilter,
  QuizQuestion,
  QuizQuestionType,
} from '@/domain/entities/quiz';
import type { UserSettingsRecord } from '@/domain/entities/settings';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import {
  computeNextStreak,
  getKanjiRecord,
  getLocalDateKey,
} from '@/domain/services/kanjiEngine';

const DECK_QUIZ_TYPES: readonly Exclude<QuizQuestionType, 'kanji-to-reading'>[] =
  [
    'kanji-to-meaning',
    'meaning-to-kanji',
    'word-meaning',
    'word-reading',
    'stroke-recall',
  ];

function shuffleArray<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickUniqueDistractors(
  candidates: readonly QuizOption[],
  correctLabel: string,
  count: number
): QuizOption[] {
  const seen = new Set<string>([correctLabel]);
  const selected: QuizOption[] = [];

  for (const candidate of shuffleArray(candidates)) {
    if (!seen.has(candidate.label)) {
      seen.add(candidate.label);
      selected.push(candidate);
      if (selected.length >= count) break;
    }
  }
  return selected;
}

function formatPrimaryReading(entry: KanjiEntry): string {
  const on = entry.onyomi[0];
  const kun = entry.kunyomi[0];
  if (on && kun) return `${on} · ${kun}`;
  return on ?? kun ?? '';
}

function buildQuestionForEntry(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  type: QuizQuestionType,
  index: number,
  exampleOverride?: KanjiExample
): QuizQuestion {
  const base = {
    id: `q-${index}-${entry.id}-${type}`,
    kanjiId: entry.id,
    kanjiCharacter: entry.character,
    type,
    kanjiMeanings: entry.meanings,
    kanjiOnyomi: entry.onyomi,
    kanjiKunyomi: entry.kunyomi,
  };

  if (type === 'stroke-recall') {
    return {
      ...base,
      promptText: `${entry.meanings.join(' / ')} · ${formatPrimaryReading(entry)}`,
      options: [],
      correctOptionId: 'stroke-clean',
    };
  }

  if (type === 'kanji-to-meaning') {
    const correctLabel = entry.meanings.join(' / ');
    const distractors = pickUniqueDistractors(
      allKanji.map((k) => ({
        id: `opt-${k.id}`,
        label: k.meanings.join(' / '),
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.id}`,
      label: correctLabel,
    };

    return {
      ...base,
      promptText: entry.character,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
    };
  }

  if (type === 'meaning-to-kanji') {
    const correctLabel = entry.character;
    const distractors = pickUniqueDistractors(
      allKanji.map((k) => ({
        id: `opt-${k.id}`,
        label: k.character,
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.id}`,
      label: correctLabel,
    };

    return {
      ...base,
      promptText: entry.meanings.join(' / '),
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
    };
  }

  if (type === 'kanji-to-reading') {
    const correctLabel = formatPrimaryReading(entry);
    const distractors = pickUniqueDistractors(
      allKanji.map((k) => ({
        id: `opt-${k.id}`,
        label: formatPrimaryReading(k),
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.id}`,
      label: correctLabel,
    };

    return {
      ...base,
      promptText: entry.character,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
    };
  }

  const examples: KanjiExample[] = entry.examples;
  const chosenExample =
    exampleOverride ??
    examples[Math.floor(Math.random() * examples.length)] ?? {
      word: entry.character,
      reading: entry.kunyomi[0] ?? entry.onyomi[0] ?? '',
      meaning: entry.meanings[0] ?? '',
    };

  const allExamples = allKanji.flatMap((k) =>
    k.examples.map((ex, exIdx) => ({
      id: `opt-${k.id}-${exIdx}`,
      ex,
    }))
  );

  if (type === 'word-meaning') {
    const correctLabel = chosenExample.meaning;
    const distractors = pickUniqueDistractors(
      allExamples.map(({ id, ex }) => ({
        id,
        label: ex.meaning,
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.id}-correct`,
      label: correctLabel,
    };

    return {
      ...base,
      promptText: chosenExample.word,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
      contextExample: chosenExample,
    };
  }

  const correctLabel = chosenExample.reading;
  const distractors = pickUniqueDistractors(
    allExamples.map(({ id, ex }) => ({
      id,
      label: ex.reading,
    })),
    correctLabel,
    3
  );
  const correctOption: QuizOption = {
    id: `opt-${entry.id}-correct`,
    label: correctLabel,
  };

  return {
    ...base,
    promptText: chosenExample.word,
    options: shuffleArray([correctOption, ...distractors]),
    correctOptionId: correctOption.id,
    contextExample: chosenExample,
  };
}

export class QuizUseCases {
  constructor(
    private readonly kanjiRepo: KanjiRepository,
    private readonly progressRepo: ProgressRepository,
    private readonly activityRepo: ActivityRepository,
    private readonly settingsRepo: SettingsRepository
  ) {}

  async generateDeckQuiz(params: {
    poolFilter: QuizPoolFilter;
    mode: QuizMode;
    questionCount: number;
  }): Promise<QuizQuestion[]> {
    const [allKanji, progress] = await Promise.all([
      this.kanjiRepo.getAll(),
      this.progressRepo.getAll(),
    ]);
    if (allKanji.length < 4) return [];

    const pool =
      params.poolFilter === 'needs-study'
        ? allKanji.filter(
            (k) => getKanjiRecord(progress, k.id).status !== 'mastered'
          )
        : params.poolFilter === 'study-list'
          ? allKanji.filter((k) => getKanjiRecord(progress, k.id).inStudyList)
          : allKanji;

    if (pool.length === 0) return [];

    const shuffledPool = shuffleArray(pool);
    const selectedEntries: KanjiEntry[] = [];
    for (let i = 0; i < params.questionCount; i += 1) {
      selectedEntries.push(shuffledPool[i % shuffledPool.length]);
    }

    const rotatedTypes = shuffleArray(DECK_QUIZ_TYPES);

    return selectedEntries.map((entry, index) => {
      const qType =
        params.mode === 'mixed'
          ? rotatedTypes[index % rotatedTypes.length]
          : params.mode;
      return buildQuestionForEntry(entry, allKanji, qType, index);
    });
  }

  async generateKanjiPracticeQuiz(kanjiId: string): Promise<QuizQuestion[]> {
    const allKanji = await this.kanjiRepo.getAll();
    if (allKanji.length < 4) return [];

    const entry = allKanji.find((k) => k.id === kanjiId);
    if (!entry) return [];

    const ex0 = entry.examples[0];
    const ex1 = entry.examples[1] ?? entry.examples[0];

    return [
      buildQuestionForEntry(entry, allKanji, 'kanji-to-meaning', 0),
      buildQuestionForEntry(entry, allKanji, 'kanji-to-reading', 1),
      buildQuestionForEntry(entry, allKanji, 'word-meaning', 2, ex0),
      buildQuestionForEntry(entry, allKanji, 'word-reading', 3, ex1),
      buildQuestionForEntry(entry, allKanji, 'stroke-recall', 4),
    ];
  }

  async recordCompletion(answeredCount: number): Promise<{
    updatedActivityLog?: ActivityLogRecord;
    updatedSettings?: UserSettingsRecord;
  }> {
    if (answeredCount <= 0) return {};

    const todayKey = getLocalDateKey();
    const [existingLog, currentSettings] = await Promise.all([
      this.activityRepo.getByDateKey(todayKey),
      this.settingsRepo.get(),
    ]);

    const prevLog = existingLog ?? {
      dateKey: todayKey,
      reviewedCount: 0,
      learnedCount: 0,
    };
    const updatedActivityLog: ActivityLogRecord = {
      dateKey: todayKey,
      reviewedCount: prevLog.reviewedCount + answeredCount,
      learnedCount: prevLog.learnedCount,
    };

    const streakUpdate = computeNextStreak(
      currentSettings.streakDays,
      currentSettings.lastStudyDate,
      todayKey
    );

    const updatedSettings: UserSettingsRecord = {
      ...currentSettings,
      ...streakUpdate,
    };

    await Promise.all([
      this.activityRepo.save(updatedActivityLog),
      this.settingsRepo.save(updatedSettings),
    ]);

    return { updatedActivityLog, updatedSettings };
  }
}
