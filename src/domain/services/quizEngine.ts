import type { KanjiEntry, KanjiWord } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type {
  QuizMode,
  QuizOption,
  QuizPoolFilter,
  QuizQuestion,
  QuizQuestionType,
} from '@/domain/entities/quiz';
import type { KanjiStrokeGroup } from '@/domain/entities/stroke';
import { getKanjiRecord } from '@/domain/services/kanjiEngine';
import { shuffleArray } from '@/shared/utils/collections';

export const DECK_QUIZ_TYPES: readonly QuizQuestionType[] = [
  'kanji-to-meaning',
  'meaning-to-kanji',
  'word-meaning',
  'meaning-to-word',
  'word-reading',
  'reading-to-word',
  'stroke-recall',
  'missing-component',
];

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

function createQuestionBase(
  entry: KanjiEntry,
  type: QuizQuestionType,
  index: number
) {
  return {
    id: `q-${index}-${entry.character}-${type}`,
    kanjiCharacter: entry.character,
    type,
    kanjiMeanings: entry.meanings,
    kanjiOnyomi: entry.onyomi,
    kanjiKunyomi: entry.kunyomi,
  };
}

function buildMultipleChoiceOptions(
  candidates: readonly QuizOption[],
  correctOption: QuizOption,
  distractorCount: number = 3
): QuizOption[] {
  const distractors = pickUniqueDistractors(
    candidates,
    correctOption.label,
    distractorCount
  );
  return shuffleArray([correctOption, ...distractors]);
}

function pickContextWord(
  entry: KanjiEntry,
  wordOverride?: KanjiWord
): KanjiWord {
  return (
    wordOverride ??
    entry.words[Math.floor(Math.random() * entry.words.length)] ?? {
      word: entry.character,
      reading: entry.kunyomi[0] ?? entry.onyomi[0] ?? '',
      romaji: '',
      meanings: entry.meanings.slice(0, 2),
    }
  );
}

function getAllIndexedWords(allKanji: readonly KanjiEntry[]) {
  return allKanji.flatMap((k) =>
    k.words.map((w, wIdx) => ({
      id: `opt-${k.character}-${wIdx}`,
      w,
    }))
  );
}

export function getValidComponentGroupIndices(
  groups: readonly KanjiStrokeGroup[] | undefined,
  totalStrokes: number
): number[] {
  if (!groups || groups.length < 2 || totalStrokes < 3) {
    return [];
  }

  const validIndices: number[] = [];
  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    if (
      group.strokeIndices.length >= 1 &&
      group.strokeIndices.length < totalStrokes &&
      totalStrokes - group.strokeIndices.length >= 1
    ) {
      validIndices.push(i);
    }
  }
  return validIndices;
}

function buildStrokeQuestion(
  entry: KanjiEntry,
  type: 'stroke-recall' | 'missing-component',
  index: number,
  targetGroupIndex?: number
): QuizQuestion {
  const base = createQuestionBase(entry, type, index);
  const id =
    targetGroupIndex !== undefined ? `${base.id}-g${targetGroupIndex}` : base.id;

  return {
    ...base,
    id,
    promptText: `${entry.meanings.join(' / ')} · ${formatPrimaryReading(entry)}`,
    options: [],
    correctOptionId: 'stroke-clean',
    ...(targetGroupIndex !== undefined ? { targetGroupIndex } : {}),
  };
}

function buildKanjiToMeaningQuestion(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  index: number
): QuizQuestion {
  const correctOption: QuizOption = {
    id: `opt-${entry.character}`,
    label: entry.meanings.join(' / '),
  };
  const candidates = allKanji.map((k) => ({
    id: `opt-${k.character}`,
    label: k.meanings.join(' / '),
  }));

  return {
    ...createQuestionBase(entry, 'kanji-to-meaning', index),
    promptText: entry.character,
    options: buildMultipleChoiceOptions(candidates, correctOption),
    correctOptionId: correctOption.id,
  };
}

function buildMeaningToKanjiQuestion(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  index: number
): QuizQuestion {
  const correctOption: QuizOption = {
    id: `opt-${entry.character}`,
    label: entry.character,
  };
  const candidates = allKanji.map((k) => ({
    id: `opt-${k.character}`,
    label: k.character,
  }));

  return {
    ...createQuestionBase(entry, 'meaning-to-kanji', index),
    promptText: entry.meanings.join(' / '),
    options: buildMultipleChoiceOptions(candidates, correctOption),
    correctOptionId: correctOption.id,
  };
}

function buildWordMeaningQuestion(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  index: number,
  wordOverride?: KanjiWord
): QuizQuestion {
  const chosenWord = pickContextWord(entry, wordOverride);
  const correctOption: QuizOption = {
    id: `opt-${entry.character}-correct`,
    label: chosenWord.meanings.join(' / '),
  };
  const candidates = getAllIndexedWords(allKanji)
    .map(({ id, w }) => ({
      id,
      label: w.meanings.join(' / '),
    }))
    .filter((opt) => opt.label.length > 0);

  return {
    ...createQuestionBase(entry, 'word-meaning', index),
    promptText: chosenWord.word,
    options: buildMultipleChoiceOptions(candidates, correctOption),
    correctOptionId: correctOption.id,
    contextWord: chosenWord,
  };
}

function buildWordReadingQuestion(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  index: number,
  wordOverride?: KanjiWord
): QuizQuestion {
  const chosenWord = pickContextWord(entry, wordOverride);
  const correctOption: QuizOption = {
    id: `opt-${entry.character}-correct`,
    label: chosenWord.reading,
  };
  const candidates = getAllIndexedWords(allKanji)
    .map(({ id, w }) => ({
      id,
      label: w.reading,
    }))
    .filter((opt) => opt.label.length > 0);

  return {
    ...createQuestionBase(entry, 'word-reading', index),
    promptText: chosenWord.word,
    options: buildMultipleChoiceOptions(candidates, correctOption),
    correctOptionId: correctOption.id,
    contextWord: chosenWord,
  };
}

function buildMeaningToWordQuestion(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  index: number,
  wordOverride?: KanjiWord
): QuizQuestion {
  const chosenWord = pickContextWord(entry, wordOverride);
  const promptText = chosenWord.meanings.join(' / ');
  const correctOption: QuizOption = {
    id: `opt-${entry.character}-correct`,
    label: chosenWord.word,
  };
  const candidates = getAllIndexedWords(allKanji)
    .filter(
      ({ w }) =>
        w.word.length > 0 && w.meanings.join(' / ') !== promptText
    )
    .map(({ id, w }) => ({
      id,
      label: w.word,
    }));

  return {
    ...createQuestionBase(entry, 'meaning-to-word', index),
    promptText,
    options: buildMultipleChoiceOptions(candidates, correctOption),
    correctOptionId: correctOption.id,
    contextWord: chosenWord,
  };
}

function buildReadingToWordQuestion(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  index: number,
  wordOverride?: KanjiWord
): QuizQuestion {
  const chosenWord = pickContextWord(entry, wordOverride);
  const promptText = chosenWord.reading;
  const correctOption: QuizOption = {
    id: `opt-${entry.character}-correct`,
    label: chosenWord.word,
  };
  // Exclude homophones so two options never share the exact same kana reading.
  const candidates = getAllIndexedWords(allKanji)
    .filter(({ w }) => w.word.length > 0 && w.reading !== promptText)
    .map(({ id, w }) => ({
      id,
      label: w.word,
    }));

  return {
    ...createQuestionBase(entry, 'reading-to-word', index),
    promptText,
    options: buildMultipleChoiceOptions(candidates, correctOption),
    correctOptionId: correctOption.id,
    contextWord: chosenWord,
  };
}

export function filterQuizPool(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  poolFilter: QuizPoolFilter
): KanjiEntry[] {
  if (poolFilter === 'needs-study') {
    return allKanji.filter(
      (k) => getKanjiRecord(progress, k.character).status !== 'mastered'
    );
  }
  if (poolFilter === 'study-list') {
    return allKanji.filter(
      (k) => getKanjiRecord(progress, k.character).inStudyList
    );
  }
  return [...allKanji];
}

export function buildQuestionForEntry(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  type: QuizQuestionType,
  index: number,
  wordOverride?: KanjiWord
): QuizQuestion {
  switch (type) {
    case 'stroke-recall':
    case 'missing-component':
      return buildStrokeQuestion(entry, type, index);
    case 'kanji-to-meaning':
      return buildKanjiToMeaningQuestion(entry, allKanji, index);
    case 'meaning-to-kanji':
      return buildMeaningToKanjiQuestion(entry, allKanji, index);
    case 'word-meaning':
      return buildWordMeaningQuestion(entry, allKanji, index, wordOverride);
    case 'meaning-to-word':
      return buildMeaningToWordQuestion(entry, allKanji, index, wordOverride);
    case 'word-reading':
      return buildWordReadingQuestion(entry, allKanji, index, wordOverride);
    case 'reading-to-word':
      return buildReadingToWordQuestion(entry, allKanji, index, wordOverride);
  }
}

function buildQuestionsForMode(
  selectedEntries: readonly KanjiEntry[],
  allKanji: readonly KanjiEntry[],
  mode: QuizMode
): QuizQuestion[] {
  const rotatedTypes = shuffleArray(DECK_QUIZ_TYPES);
  return selectedEntries.map((entry, index) => {
    const qType =
      mode === 'mixed' ? rotatedTypes[index % rotatedTypes.length] : mode;
    return buildQuestionForEntry(entry, allKanji, qType, index);
  });
}

export function buildDeckQuizQuestions(params: {
  allKanji: readonly KanjiEntry[];
  progress: Record<string, KanjiProgressRecord>;
  poolFilter: QuizPoolFilter;
  mode: QuizMode;
  questionCount: number;
}): QuizQuestion[] {
  if (params.allKanji.length < 4) return [];

  const pool = filterQuizPool(params.allKanji, params.progress, params.poolFilter);
  if (pool.length === 0) return [];

  const shuffledPool = shuffleArray(pool);
  const selectedEntries: KanjiEntry[] = [];
  for (let i = 0; i < params.questionCount; i += 1) {
    selectedEntries.push(shuffledPool[i % shuffledPool.length]);
  }

  return buildQuestionsForMode(selectedEntries, params.allKanji, params.mode);
}

export function buildKanjiPracticeQuestions(
  allKanji: readonly KanjiEntry[],
  character: string,
  componentGroupIndices: readonly number[] = []
): QuizQuestion[] {
  if (allKanji.length < 4) return [];

  const entry = allKanji.find((k) => k.character === character);
  if (!entry) return [];

  const word0 = entry.words[0];
  const word1 = entry.words[1] ?? entry.words[0];

  const questions: QuizQuestion[] = [
    buildQuestionForEntry(entry, allKanji, 'kanji-to-meaning', 0),
    buildQuestionForEntry(entry, allKanji, 'word-meaning', 1, word0),
    buildQuestionForEntry(entry, allKanji, 'word-reading', 2, word1),
  ];

  // Include every valid component group (no cap) in KanjiVG stroke order
  // before finishing with full-kanji recall from memory.
  for (const groupIndex of componentGroupIndices) {
    questions.push(
      buildStrokeQuestion(
        entry,
        'missing-component',
        questions.length,
        groupIndex
      )
    );
  }

  questions.push(buildStrokeQuestion(entry, 'stroke-recall', questions.length));
  return questions;
}

export function buildRetryQuizQuestions(params: {
  allKanji: readonly KanjiEntry[];
  characters: readonly string[];
  mode: QuizMode;
}): QuizQuestion[] {
  const uniqueCharacters = Array.from(new Set(params.characters));
  if (uniqueCharacters.length === 0 || params.allKanji.length < 4) return [];

  const byCharacter = new Map<string, KanjiEntry>(
    params.allKanji.map((k) => [k.character, k])
  );
  const selectedEntries = shuffleArray(
    uniqueCharacters
      .map((ch) => byCharacter.get(ch))
      .filter((entry): entry is KanjiEntry => Boolean(entry))
  );
  if (selectedEntries.length === 0) return [];

  return buildQuestionsForMode(selectedEntries, params.allKanji, params.mode);
}
