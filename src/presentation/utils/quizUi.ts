import type { QuizQuestion, QuizQuestionType } from '@/domain/entities/quiz';

export const QUIZ_TYPE_LABELS: Record<QuizQuestionType, string> = {
  'kanji-to-meaning': 'Kanji → Meaning',
  'meaning-to-kanji': 'Meaning → Kanji',
  'word-meaning': 'Word → Meaning',
  'meaning-to-word': 'Meaning → Word',
  'word-reading': 'Word → Reading',
  'reading-to-word': 'Reading → Word',
  'stroke-recall': 'Draw Kanji (Stroke Recall)',
  'guided-recall': 'Draw Kanji (Guided Recall)',
  'drag-recall': 'Guided Drag',
  'missing-component': 'Draw Missing Part',
};

const QUIZ_PROMPT_LABELS: Record<QuizQuestionType, string> = {
  'kanji-to-meaning': 'Choose the English meaning for this kanji',
  'meaning-to-kanji': 'Select the kanji that matches this meaning',
  'word-meaning': 'Choose the meaning of this word in context',
  'meaning-to-word': 'Select the Japanese word that matches this meaning',
  'word-reading': 'Choose the reading of this word in context',
  'reading-to-word': 'Select the Japanese word that matches this reading',
  'stroke-recall': 'Draw the kanji matching this meaning and reading',
  'guided-recall': 'Follow the guide stroke and arrow to draw the kanji',
  'drag-recall': 'Drag the arrow along each stroke in order',
  'missing-component': 'Draw the missing component to complete this kanji',
};

export function getQuizPromptLabel(type: QuizQuestionType): string {
  return QUIZ_PROMPT_LABELS[type];
}

export function isQuizPromptJapanese(type: QuizQuestionType): boolean {
  return (
    type === 'kanji-to-meaning' ||
    type === 'word-meaning' ||
    type === 'word-reading' ||
    type === 'reading-to-word'
  );
}

export function areQuizOptionsJapanese(type: QuizQuestionType): boolean {
  return (
    type === 'meaning-to-kanji' ||
    type === 'meaning-to-word' ||
    type === 'word-reading' ||
    type === 'reading-to-word'
  );
}

export function formatQuizExplanation(question: QuizQuestion): string {
  if (
    question.type === 'word-meaning' ||
    question.type === 'meaning-to-word' ||
    question.type === 'word-reading' ||
    question.type === 'reading-to-word'
  ) {
    return `${question.contextWord.word} (${question.contextWord.reading}) — ${question.contextWord.meanings.join(' / ')}`;
  }
  return `${question.kanjiCharacter} (${question.kanjiMeanings.join(' / ')}) · On: ${question.kanjiOnyomi.join('、') || '—'} · Kun: ${question.kanjiKunyomi.join('、') || '—'}`;
}
