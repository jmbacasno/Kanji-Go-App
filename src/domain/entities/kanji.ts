export type KanjiCategory =
  | 'Numbers'
  | 'Nature'
  | 'Elements'
  | 'People & Body'
  | 'Time & Space'
  | 'Actions'
  | 'Society & Life'
  | 'Foundations';

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type StudyGoalId =
  | 'jlpt-n5'
  | 'jlpt-n4'
  | 'jlpt-n3'
  | 'jlpt-n2'
  | 'jlpt-n1'
  | 'grade-1'
  | 'grade-2'
  | 'grade-3'
  | 'grade-4'
  | 'grade-5'
  | 'grade-6'
  | 'secondary'
  | 'all-joyo';

export type GoalType = StudyGoalId | 'daily-habit' | 'reading-fluency';

export interface KanjiExample {
  word: string;
  reading: string;
  meaning: string;
}

export interface KanjiEntry {
  id: string;
  character: string;
  unicode: string;
  meanings: string[];
  onyomi: string[];
  kunyomi: string[];
  strokeCount: number;
  jlptLevel?: JlptLevel;
  grade: number;
  frequency?: number | null;
  learningOrder?: number;
  category: KanjiCategory;
  radical: string;
  mnemonic: string;
  examples: KanjiExample[];
}

export type LibraryLevelFilter =
  | 'all'
  | 'jlpt-n5'
  | 'jlpt-n4'
  | 'jlpt-n3'
  | 'jlpt-n2'
  | 'jlpt-n1'
  | 'grade-1'
  | 'grade-2'
  | 'grade-3'
  | 'grade-4'
  | 'grade-5'
  | 'grade-6'
  | 'secondary';

export type LibraryStatusFilter = 'all' | 'new' | 'learning' | 'mastered';

export type LibrarySortOption =
  | 'learning-order'
  | 'frequency'
  | 'stroke-count'
  | 'recently-updated';

export interface LibraryLevelOption {
  value: LibraryLevelFilter;
  count: number;
  isUserGoal: boolean;
}

export interface KanjiFilterQuery {
  query: string;
  level?: LibraryLevelFilter;
  status: LibraryStatusFilter;
  sortBy: LibrarySortOption;
  studyListOnly?: boolean;
}

export interface FilteredKanjiResult {
  items: KanjiEntry[];
  totalCount: number;
  levelOptions: LibraryLevelOption[];
  defaultLevel: LibraryLevelFilter;
}

