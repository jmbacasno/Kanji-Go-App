import type { KanjiExample } from '@/domain/entities/kanji';

export type QuizQuestionType =
  | 'kanji-to-meaning'
  | 'meaning-to-kanji'
  | 'kanji-to-reading'
  | 'word-meaning'
  | 'word-reading'
  | 'stroke-recall';

export type QuizMode =
  | 'mixed'
  | Exclude<QuizQuestionType, 'kanji-to-reading'>;

export type QuizPoolFilter = 'all' | 'needs-study' | 'study-list';

export interface QuizOption {
  id: string;
  label: string;
}

export interface QuizQuestion {
  id: string;
  kanjiId: string;
  kanjiCharacter: string;
  type: QuizQuestionType;
  promptText: string;
  options: QuizOption[];
  correctOptionId: string;
  kanjiMeanings: string[];
  kanjiOnyomi: string[];
  kanjiKunyomi: string[];
  contextExample?: KanjiExample;
}
