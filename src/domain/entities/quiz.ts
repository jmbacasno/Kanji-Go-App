import type { KanjiWord } from '@/domain/entities/kanji';

export type QuizQuestionType =
  | 'kanji-to-meaning'
  | 'meaning-to-kanji'
  | 'word-meaning'
  | 'meaning-to-word'
  | 'word-reading'
  | 'reading-to-word'
  | 'stroke-recall'
  | 'guided-recall'
  | 'drag-recall'
  | 'missing-component';

export type QuizMode = 'mixed' | QuizQuestionType;

export type QuizPoolFilter =
  | 'all'
  | 'new'
  | 'learning'
  | 'mastered'
  | 'study-list';

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizQuestionBase {
  id: string;
  kanjiCharacter: string;
  promptText: string;
  kanjiMeanings: string[];
  kanjiOnyomi: string[];
  kanjiKunyomi: string[];
}

export interface KanjiChoiceQuestion extends QuizQuestionBase {
  type: 'kanji-to-meaning' | 'meaning-to-kanji';
  options: QuizOption[];
  correctOptionId: string;
}

export interface WordChoiceQuestion extends QuizQuestionBase {
  type: 'word-meaning' | 'meaning-to-word' | 'word-reading' | 'reading-to-word';
  options: QuizOption[];
  correctOptionId: string;
  contextWord: KanjiWord;
}

export interface StrokeRecallQuestion extends QuizQuestionBase {
  type: 'stroke-recall' | 'guided-recall' | 'drag-recall';
}

export interface MissingComponentQuestion extends QuizQuestionBase {
  type: 'missing-component';
  targetGroupIndex?: number;
}

export type QuizQuestion =
  | KanjiChoiceQuestion
  | WordChoiceQuestion
  | StrokeRecallQuestion
  | MissingComponentQuestion;

export type QuizSource = 'practice' | 'deck' | 'retry';

export interface QuizHistoryRecord {
  id?: number;
  sessionId: string;
  character: string;
  quizSource: QuizSource;
  quizType: QuizQuestionType;
  isCorrect: boolean;
  answeredAt: number;
}
