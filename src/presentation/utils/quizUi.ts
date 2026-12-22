import type { QuizQuestion, QuizQuestionType } from '@/domain/entities/quiz';

export const QUIZ_TYPE_LABELS: Record<QuizQuestionType, string> = {
  'kanji-to-meaning': 'Kanji → Meaning',
  'meaning-to-kanji': 'Meaning → Kanji',
  'kanji-to-reading': 'Kanji → Reading',
  'word-meaning': 'Word in Context (Meaning)',
  'word-reading': 'Word in Context (Reading)',
  'stroke-recall': 'Draw Kanji (Stroke Recall)',
};

const QUIZ_PROMPT_LABELS: Record<QuizQuestionType, string> = {
  'kanji-to-meaning': 'Choose the English meaning for this kanji',
  'meaning-to-kanji': 'Select the kanji that matches this meaning',
  'kanji-to-reading': "Choose the On'yomi & Kun'yomi reading for this kanji",
  'word-meaning': 'Choose the meaning of this word in context',
  'word-reading': 'Choose the reading of this word in context',
  'stroke-recall': 'Draw the kanji matching this meaning and reading',
};

export function getQuizPromptLabel(type: QuizQuestionType): string {
  return QUIZ_PROMPT_LABELS[type];
}

export function isQuizPromptJapanese(type: QuizQuestionType): boolean {
  return (
    type === 'kanji-to-meaning' ||
    type === 'kanji-to-reading' ||
    type === 'word-meaning' ||
    type === 'word-reading'
  );
}

export function areQuizOptionsJapanese(type: QuizQuestionType): boolean {
  return (
    type === 'meaning-to-kanji' ||
    type === 'kanji-to-reading' ||
    type === 'word-reading'
  );
}

export function formatQuizExplanation(question: QuizQuestion): string {
  if (
    (question.type === 'word-meaning' || question.type === 'word-reading') &&
    question.contextWord
  ) {
    return `${question.contextWord.word} (${question.contextWord.reading}) — ${question.contextWord.meanings.join(' / ')}`;
  }
  return `${question.kanjiCharacter} (${question.kanjiMeanings.join(' / ')}) · On: ${question.kanjiOnyomi.join('、') || '—'} · Kun: ${question.kanjiKunyomi.join('、') || '—'}`;
}
