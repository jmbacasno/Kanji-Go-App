import type { KanjiWord } from '@/domain/entities/kanji';

export type QuizQuestionType =
  | 'kanji-to-meaning'
  | 'meaning-to-kanji'
  | 'word-meaning'
  | 'meaning-to-word'
  | 'word-reading'
  | 'reading-to-word'
  | 'stroke-recall'
  | 'missing-component';

export type QuizMode = 'mixed' | QuizQuestionType;

export type QuizPoolFilter = 'all' | 'needs-study' | 'study-list';

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizQuestion {
  id: string;
  kanjiCharacter: string;
  type: QuizQuestionType;
  promptText: string;
  options: QuizOption[];
  correctOptionId: string;
  kanjiMeanings: string[];
  kanjiOnyomi: string[];
  kanjiKunyomi: string[];
  contextWord?: KanjiWord;
  targetGroupIndex?: number;
}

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
