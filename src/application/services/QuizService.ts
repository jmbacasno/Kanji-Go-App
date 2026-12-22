import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { KanjiEntry, KanjiWord } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type {
  QuizMode,
  QuizOption,
  QuizPoolFilter,
  QuizQuestion,
  QuizQuestionType,
} from '@/domain/entities/quiz';
import type { UnitOfWork } from '@/domain/repositories/UnitOfWork';
import {
  computeManualStatusRecord,
  createDefaultKanjiRecord,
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
  wordOverride?: KanjiWord
): QuizQuestion {
  const base = {
    id: `q-${index}-${entry.character}-${type}`,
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
        id: `opt-${k.character}`,
        label: k.meanings.join(' / '),
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.character}`,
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
        id: `opt-${k.character}`,
        label: k.character,
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.character}`,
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
        id: `opt-${k.character}`,
        label: formatPrimaryReading(k),
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.character}`,
      label: correctLabel,
    };

    return {
      ...base,
      promptText: entry.character,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
    };
  }

  const words: KanjiWord[] = entry.words;
  const chosenWord =
    wordOverride ??
    words[Math.floor(Math.random() * words.length)] ?? {
      word: entry.character,
      reading: entry.kunyomi[0] ?? entry.onyomi[0] ?? '',
      romaji: '',
      meanings: entry.meanings.slice(0, 2),
    };

  const allWords = allKanji.flatMap((k) =>
    k.words.map((w, wIdx) => ({
      id: `opt-${k.character}-${wIdx}`,
      w,
    }))
  );

  if (type === 'word-meaning') {
    const correctLabel = chosenWord.meanings.join(' / ');
    const distractors = pickUniqueDistractors(
      allWords
        .map(({ id, w }) => ({
          id,
          label: w.meanings.join(' / '),
        }))
        .filter((opt) => opt.label.length > 0),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.character}-correct`,
      label: correctLabel,
    };

    return {
      ...base,
      promptText: chosenWord.word,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
      contextWord: chosenWord,
    };
  }

  const correctLabel = chosenWord.reading;
  const distractors = pickUniqueDistractors(
    allWords
      .map(({ id, w }) => ({
        id,
        label: w.reading,
      }))
      .filter((opt) => opt.label.length > 0),
    correctLabel,
    3
  );
  const correctOption: QuizOption = {
    id: `opt-${entry.character}-correct`,
    label: correctLabel,
  };

  return {
    ...base,
    promptText: chosenWord.word,
    options: shuffleArray([correctOption, ...distractors]),
    correctOptionId: correctOption.id,
    contextWord: chosenWord,
  };
}

export class QuizService {
  constructor(private readonly uow: UnitOfWork) {}

  async generateDeckQuiz(params: {
    poolFilter: QuizPoolFilter;
    mode: QuizMode;
    questionCount: number;
  }): Promise<QuizQuestion[]> {
    const [allKanji, progress] = await Promise.all([
      this.uow.kanji.getAll(),
      this.uow.progress.getAll(),
    ]);
    if (allKanji.length < 4) return [];

    const pool =
      params.poolFilter === 'needs-study'
        ? allKanji.filter(
            (k) => getKanjiRecord(progress, k.character).status !== 'mastered'
          )
        : params.poolFilter === 'study-list'
          ? allKanji.filter(
              (k) => getKanjiRecord(progress, k.character).inStudyList
            )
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

  async generateKanjiPracticeQuiz(character: string): Promise<QuizQuestion[]> {
    const allKanji = await this.uow.kanji.getAll();
    if (allKanji.length < 4) return [];

    const entry = allKanji.find((k) => k.character === character);
    if (!entry) return [];

    const word0 = entry.words[0];
    const word1 = entry.words[1] ?? entry.words[0];

    return [
      buildQuestionForEntry(entry, allKanji, 'kanji-to-meaning', 0),
      buildQuestionForEntry(entry, allKanji, 'kanji-to-reading', 1),
      buildQuestionForEntry(entry, allKanji, 'word-meaning', 2, word0),
      buildQuestionForEntry(entry, allKanji, 'word-reading', 3, word1),
      buildQuestionForEntry(entry, allKanji, 'stroke-recall', 4),
    ];
  }

  async generateRetryQuiz(params: {
    characters: readonly string[];
    mode: QuizMode;
  }): Promise<QuizQuestion[]> {
    const uniqueCharacters = Array.from(new Set(params.characters));
    if (uniqueCharacters.length === 0) return [];

    const allKanji = await this.uow.kanji.getAll();
    if (allKanji.length < 4) return [];

    const byCharacter = new Map<string, KanjiEntry>(
      allKanji.map((k) => [k.character, k])
    );
    const selectedEntries = shuffleArray(
      uniqueCharacters
        .map((ch) => byCharacter.get(ch))
        .filter((entry): entry is KanjiEntry => Boolean(entry))
    );
    if (selectedEntries.length === 0) return [];

    const rotatedTypes = shuffleArray(DECK_QUIZ_TYPES);
    return selectedEntries.map((entry, index) => {
      const qType =
        params.mode === 'mixed'
          ? rotatedTypes[index % rotatedTypes.length]
          : params.mode;
      return buildQuestionForEntry(entry, allKanji, qType, index);
    });
  }

  async recordCompletion(
    answeredCount: number,
    encounteredCharacters: readonly string[] = []
  ): Promise<{
    updatedActivityLog?: ActivityLogRecord;
    updatedProgressRecords: KanjiProgressRecord[];
    newlyLearnedCharacters: string[];
  }> {
    if (answeredCount <= 0 && encounteredCharacters.length === 0) {
      return { updatedProgressRecords: [], newlyLearnedCharacters: [] };
    }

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

    if (answeredCount <= 0 && newlyLearnedCharacters.length === 0) {
      return { updatedProgressRecords, newlyLearnedCharacters };
    }

    const todayKey = getLocalDateKey();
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
  }
}
