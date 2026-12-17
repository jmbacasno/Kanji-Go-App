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
  isJapanese?: boolean;
}

export interface QuizQuestion {
  id: string;
  kanjiId: string;
  kanjiCharacter: string;
  type: QuizQuestionType;
  typeLabel: string;
  promptLabel: string;
  promptMain: string;
  promptIsJapanese: boolean;
  options: QuizOption[];
  correctOptionId: string;
  explanation: string;
}
