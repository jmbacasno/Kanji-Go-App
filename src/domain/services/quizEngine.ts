import type {
  JlptLevel,
  KanjiEntry,
  KanjiWord,
} from '@/domain/entities/kanji';
import type { KanjiProgress } from '@/domain/entities/progress';
import type {
  KanjiChoiceQuestion,
  MissingComponentQuestion,
  QuizMode,
  QuizOption,
  QuizPoolFilter,
  QuizQuestion,
  QuizQuestionType,
  StrokeRecallQuestion,
  WordChoiceQuestion,
} from '@/domain/entities/quiz';
import type { KanjiStrokeGroup } from '@/domain/entities/stroke';
import { getKanjiRecord } from '@/domain/services/kanjiEngine';
import { indexBy, shuffleArray } from '@/shared/utils/collections';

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

const WORD_QUESTION_TYPES = new Set<QuizQuestionType>([
  'word-meaning',
  'meaning-to-word',
  'word-reading',
  'reading-to-word',
]);

export function isKanjiEligibleForQuestionType(
  entry: KanjiEntry,
  type: QuizQuestionType,
  missingComponentEligibleCharacters?: ReadonlySet<string>
): boolean {
  if (WORD_QUESTION_TYPES.has(type)) {
    return entry.words.length >= 1;
  }
  if (type === 'missing-component') {
    return missingComponentEligibleCharacters?.has(entry.character) ?? false;
  }
  return true;
}

export function isKanjiEligibleForMode(
  entry: KanjiEntry,
  mode: QuizMode,
  missingComponentEligibleCharacters?: ReadonlySet<string>
): boolean {
  if (mode === 'mixed') return true;
  return isKanjiEligibleForQuestionType(
    entry,
    mode,
    missingComponentEligibleCharacters
  );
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

function createQuestionBase<T extends QuizQuestionType>(
  entry: KanjiEntry,
  type: T,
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

function buildStrokeRecallQuestion(
  entry: KanjiEntry,
  index: number
): StrokeRecallQuestion {
  return {
    ...createQuestionBase(entry, 'stroke-recall', index),
    promptText: `${entry.meanings.join(' / ')} · ${formatPrimaryReading(entry)}`,
  };
}

function buildGuidedRecallQuestion(
  entry: KanjiEntry,
  index: number
): StrokeRecallQuestion {
  return {
    ...createQuestionBase(entry, 'guided-recall', index),
    promptText: `${entry.meanings.join(' / ')} · ${formatPrimaryReading(entry)}`,
  };
}

function buildDragRecallQuestion(
  entry: KanjiEntry,
  index: number
): StrokeRecallQuestion {
  return {
    ...createQuestionBase(entry, 'drag-recall', index),
    promptText: `Trace ${entry.character} (${entry.strokeCount} ${entry.strokeCount === 1 ? 'stroke' : 'strokes'})`,
  };
}

function buildMissingComponentQuestion(
  entry: KanjiEntry,
  index: number,
  targetGroupIndex?: number
): MissingComponentQuestion {
  const base = createQuestionBase(entry, 'missing-component', index);
  const id =
    targetGroupIndex !== undefined ? `${base.id}-g${targetGroupIndex}` : base.id;

  return {
    ...base,
    id,
    promptText: `${entry.meanings.join(' / ')} · ${formatPrimaryReading(entry)}`,
    ...(targetGroupIndex !== undefined ? { targetGroupIndex } : {}),
  };
}

function buildKanjiToMeaningQuestion(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[],
  index: number
): KanjiChoiceQuestion {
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
): KanjiChoiceQuestion {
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
): WordChoiceQuestion {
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
): WordChoiceQuestion {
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
): WordChoiceQuestion {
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
): WordChoiceQuestion {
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
  progress: Record<string, KanjiProgress>,
  poolFilter: QuizPoolFilter,
  jlptLevels?: readonly JlptLevel[]
): KanjiEntry[] {
  const levelFiltered =
    jlptLevels && jlptLevels.length > 0
      ? allKanji.filter(
          (k) => Boolean(k.jlptLevel) && jlptLevels.includes(k.jlptLevel!)
        )
      : allKanji;

  if (poolFilter === 'study-list') {
    return levelFiltered.filter(
      (k) => getKanjiRecord(progress, k.character).isInStudyList
    );
  }
  if (
    poolFilter === 'new' ||
    poolFilter === 'learning' ||
    poolFilter === 'mastered'
  ) {
    return levelFiltered.filter(
      (k) => getKanjiRecord(progress, k.character).masteryStatus === poolFilter
    );
  }
  return [...levelFiltered];
}

export function filterEligibleQuizPool(
  allKanji: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>,
  poolFilter: QuizPoolFilter,
  mode: QuizMode,
  jlptLevels?: readonly JlptLevel[],
  missingComponentEligibleCharacters?: ReadonlySet<string>
): KanjiEntry[] {
  return filterQuizPool(allKanji, progress, poolFilter, jlptLevels).filter(
    (entry) =>
      isKanjiEligibleForMode(entry, mode, missingComponentEligibleCharacters)
  );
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
      return buildStrokeRecallQuestion(entry, index);
    case 'guided-recall':
      return buildGuidedRecallQuestion(entry, index);
    case 'drag-recall':
      return buildDragRecallQuestion(entry, index);
    case 'missing-component':
      return buildMissingComponentQuestion(entry, index);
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

function pickQuestionTypeForEntry(
  entry: KanjiEntry,
  rotatedTypes: readonly QuizQuestionType[],
  index: number,
  mode: QuizMode,
  missingComponentEligibleCharacters?: ReadonlySet<string>
): QuizQuestionType {
  if (mode !== 'mixed') return mode;
  for (let offset = 0; offset < rotatedTypes.length; offset += 1) {
    const candidate = rotatedTypes[(index + offset) % rotatedTypes.length];
    if (
      isKanjiEligibleForQuestionType(
        entry,
        candidate,
        missingComponentEligibleCharacters
      )
    ) {
      return candidate;
    }
  }
  return 'kanji-to-meaning';
}

function buildQuestionsForMode(
  selectedEntries: readonly KanjiEntry[],
  allKanji: readonly KanjiEntry[],
  mode: QuizMode,
  missingComponentEligibleCharacters?: ReadonlySet<string>
): QuizQuestion[] {
  const rotatedTypes = shuffleArray(DECK_QUIZ_TYPES);
  return selectedEntries.map((entry, index) => {
    const qType = pickQuestionTypeForEntry(
      entry,
      rotatedTypes,
      index,
      mode,
      missingComponentEligibleCharacters
    );
    return buildQuestionForEntry(entry, allKanji, qType, index);
  });
}

export function buildDeckQuizQuestions(params: {
  allKanji: readonly KanjiEntry[];
  progress: Record<string, KanjiProgress>;
  poolFilter: QuizPoolFilter;
  jlptLevels?: readonly JlptLevel[];
  mode: QuizMode;
  questionCount: number;
  missingComponentEligibleCharacters?: ReadonlySet<string>;
}): QuizQuestion[] {
  if (params.allKanji.length < 4 || params.questionCount <= 0) return [];

  const pool = filterEligibleQuizPool(
    params.allKanji,
    params.progress,
    params.poolFilter,
    params.mode,
    params.jlptLevels,
    params.missingComponentEligibleCharacters
  );
  if (pool.length === 0) return [];

  const selectedEntries = shuffleArray(pool).slice(0, params.questionCount);
  return buildQuestionsForMode(
    selectedEntries,
    params.allKanji,
    params.mode,
    params.missingComponentEligibleCharacters
  );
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
    buildDragRecallQuestion(entry, 3),
  ];

  // Include every valid component group (no cap) in KanjiVG stroke order
  // before finishing with full-kanji recall from memory.
  for (const groupIndex of componentGroupIndices) {
    questions.push(
      buildMissingComponentQuestion(entry, questions.length, groupIndex)
    );
  }

  questions.push(buildGuidedRecallQuestion(entry, questions.length));
  questions.push(buildStrokeRecallQuestion(entry, questions.length));
  return questions;
}

export function buildRetryQuizQuestions(params: {
  allKanji: readonly KanjiEntry[];
  characters: readonly string[];
  mode: QuizMode;
  missingComponentEligibleCharacters?: ReadonlySet<string>;
}): QuizQuestion[] {
  const uniqueCharacters = Array.from(new Set(params.characters));
  if (uniqueCharacters.length === 0 || params.allKanji.length < 4) return [];

  const byCharacter = indexBy(params.allKanji, (k) => k.character);
  const selectedEntries = shuffleArray(
    uniqueCharacters
      .map((ch) => byCharacter.get(ch))
      .filter(
        (entry): entry is KanjiEntry =>
          entry !== undefined &&
          isKanjiEligibleForMode(
            entry,
            params.mode,
            params.missingComponentEligibleCharacters
          )
      )
  );
  if (selectedEntries.length === 0) return [];

  return buildQuestionsForMode(
    selectedEntries,
    params.allKanji,
    params.mode,
    params.missingComponentEligibleCharacters
  );
}
