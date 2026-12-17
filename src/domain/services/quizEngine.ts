import type { KanjiEntry, KanjiExample } from '@/domain/entities/kanji';
import type {
  QuizMode,
  QuizOption,
  QuizQuestion,
  QuizQuestionType,
} from '@/domain/entities/quiz';

const DECK_QUIZ_TYPES: readonly Exclude<QuizQuestionType, 'kanji-to-reading'>[] = [
  'kanji-to-meaning',
  'meaning-to-kanji',
  'word-meaning',
  'word-reading',
  'stroke-recall',
];

export const QUIZ_TYPE_LABELS: Record<QuizQuestionType, string> = {
  'kanji-to-meaning': 'Kanji → Meaning',
  'meaning-to-kanji': 'Meaning → Kanji',
  'kanji-to-reading': 'Kanji → Reading',
  'word-meaning': 'Word in Context (Meaning)',
  'word-reading': 'Word in Context (Reading)',
  'stroke-recall': 'Draw Kanji (Stroke Recall)',
};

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
  const explanation = `${entry.character} (${entry.meanings.join(' / ')}) · On: ${entry.onyomi.join('、') || '—'} · Kun: ${entry.kunyomi.join('、') || '—'}`;

  if (type === 'stroke-recall') {
    return {
      id: `q-${index}-${entry.id}-${type}`,
      kanjiId: entry.id,
      kanjiCharacter: entry.character,
      type,
      typeLabel: QUIZ_TYPE_LABELS[type],
      promptLabel: 'Draw the kanji matching this meaning and reading',
      promptMain: `${entry.meanings.join(' / ')} · ${formatPrimaryReading(entry)}`,
      promptIsJapanese: false,
      options: [],
      correctOptionId: 'stroke-clean',
      explanation,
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
      id: `q-${index}-${entry.id}-${type}`,
      kanjiId: entry.id,
      kanjiCharacter: entry.character,
      type,
      typeLabel: QUIZ_TYPE_LABELS[type],
      promptLabel: 'Choose the English meaning for this kanji',
      promptMain: entry.character,
      promptIsJapanese: true,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
      explanation,
    };
  }

  if (type === 'meaning-to-kanji') {
    const correctLabel = entry.character;
    const distractors = pickUniqueDistractors(
      allKanji.map((k) => ({
        id: `opt-${k.id}`,
        label: k.character,
        isJapanese: true,
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.id}`,
      label: correctLabel,
      isJapanese: true,
    };

    return {
      id: `q-${index}-${entry.id}-${type}`,
      kanjiId: entry.id,
      kanjiCharacter: entry.character,
      type,
      typeLabel: QUIZ_TYPE_LABELS[type],
      promptLabel: 'Select the kanji that matches this meaning',
      promptMain: entry.meanings.join(' / '),
      promptIsJapanese: false,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
      explanation,
    };
  }

  if (type === 'kanji-to-reading') {
    const correctLabel = formatPrimaryReading(entry);
    const distractors = pickUniqueDistractors(
      allKanji.map((k) => ({
        id: `opt-${k.id}`,
        label: formatPrimaryReading(k),
        isJapanese: true,
      })),
      correctLabel,
      3
    );
    const correctOption: QuizOption = {
      id: `opt-${entry.id}`,
      label: correctLabel,
      isJapanese: true,
    };

    return {
      id: `q-${index}-${entry.id}-${type}`,
      kanjiId: entry.id,
      kanjiCharacter: entry.character,
      type,
      typeLabel: QUIZ_TYPE_LABELS[type],
      promptLabel: "Choose the On'yomi & Kun'yomi reading for this kanji",
      promptMain: entry.character,
      promptIsJapanese: true,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
      explanation,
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
      id: `q-${index}-${entry.id}-${type}`,
      kanjiId: entry.id,
      kanjiCharacter: entry.character,
      type,
      typeLabel: QUIZ_TYPE_LABELS[type],
      promptLabel: 'Choose the meaning of this word in context',
      promptMain: chosenExample.word,
      promptIsJapanese: true,
      options: shuffleArray([correctOption, ...distractors]),
      correctOptionId: correctOption.id,
      explanation: `${chosenExample.word} (${chosenExample.reading}) — ${chosenExample.meaning}`,
    };
  }

  const correctLabel = chosenExample.reading;
  const distractors = pickUniqueDistractors(
    allExamples.map(({ id, ex }) => ({
      id,
      label: ex.reading,
      isJapanese: true,
    })),
    correctLabel,
    3
  );
  const correctOption: QuizOption = {
    id: `opt-${entry.id}-correct`,
    label: correctLabel,
    isJapanese: true,
  };

  return {
    id: `q-${index}-${entry.id}-${type}`,
    kanjiId: entry.id,
    kanjiCharacter: entry.character,
    type,
    typeLabel: QUIZ_TYPE_LABELS[type],
    promptLabel: 'Choose the reading of this word in context',
    promptMain: chosenExample.word,
    promptIsJapanese: true,
    options: shuffleArray([correctOption, ...distractors]),
    correctOptionId: correctOption.id,
    explanation: `${chosenExample.word} (${chosenExample.reading}) — ${chosenExample.meaning}`,
  };
}

export function generateQuizQuestions(
  pool: readonly KanjiEntry[],
  allKanji: readonly KanjiEntry[],
  mode: QuizMode,
  questionCount: number
): QuizQuestion[] {
  if (pool.length === 0 || allKanji.length < 4) return [];

  const shuffledPool = shuffleArray(pool);
  const selectedEntries: KanjiEntry[] = [];
  for (let i = 0; i < questionCount; i += 1) {
    selectedEntries.push(shuffledPool[i % shuffledPool.length]);
  }

  const rotatedTypes = shuffleArray(DECK_QUIZ_TYPES);

  return selectedEntries.map((entry, index) => {
    const qType =
      mode === 'mixed'
        ? rotatedTypes[index % rotatedTypes.length]
        : mode;
    return buildQuestionForEntry(entry, allKanji, qType, index);
  });
}

export function generateSingleKanjiPracticeQuestions(
  entry: KanjiEntry,
  allKanji: readonly KanjiEntry[]
): QuizQuestion[] {
  if (allKanji.length < 4) return [];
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
