export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type StudyGoalId =
  | 'jlpt-n5'
  | 'jlpt-n4'
  | 'jlpt-n3'
  | 'jlpt-n2'
  | 'jlpt-n1';

export type GoalType = StudyGoalId;

export interface KanjiWord {
  word: string;
  jmdictId: number | null;
  jlptLevel?: JlptLevel | null;
  reading: string;
  romaji: string;
  partOfSpeech: string[];
  meanings: string[];
}

export interface KanjiEntry {
  character: string;
  unicode: string;
  jlptLevel?: JlptLevel;
  grade: number;
  strokeCount: number;
  frequency?: number | null;
  radical: string;
  radicalNumber: number;
  components: string[];
  onyomi: string[];
  kunyomi: string[];
  nanori: string[];
  meanings: string[];
  words: KanjiWord[];
}

export type LibraryLevelFilter =
  | 'all'
  | 'jlpt-n5'
  | 'jlpt-n4'
  | 'jlpt-n3'
  | 'jlpt-n2'
  | 'jlpt-n1';

export type LibraryStatusFilter = 'all' | 'new' | 'learning' | 'mastered';

export type LibraryStudyListFilter = 'all' | 'in' | 'not-in';

export type LibrarySortOption =
  | 'frequency'
  | 'stroke-count'
  | 'recently-updated';

export type LibrarySortDirection = 'asc' | 'desc';

export type LibraryGroupBy = 'none' | 'jlpt' | 'grade' | 'stroke' | 'status';

export interface RadicalEntry {
  radical: string;
  radicalNumber: number;
  strokeCount: number;
  meanings: string[];
  variants: string[];
}

export interface ComponentEntry {
  component: string;
  componentNumber: number;
  display: string;
  radicalNumber: number | null;
  strokeCount: number;
  meanings: string[];
}

export interface KanjiComponentsEntry {
  character: string;
  components: string[];
}

export interface LibraryComponentOption extends ComponentEntry {
  count: number;
}

export interface LibraryLevelOption {
  value: LibraryLevelFilter;
  count: number;
  isUserGoal: boolean;
}

export interface KanjiFilterQuery {
  query: string;
  level?: LibraryLevelFilter;
  status: LibraryStatusFilter;
  studyList?: LibraryStudyListFilter;
  components?: string[];
  sortBy: LibrarySortOption;
  sortDirection?: LibrarySortDirection;
}

export interface FilteredKanjiResult {
  items: KanjiEntry[];
  totalCount: number;
  levelOptions: LibraryLevelOption[];
  componentOptions: LibraryComponentOption[];
  defaultLevel: LibraryLevelFilter;
}

