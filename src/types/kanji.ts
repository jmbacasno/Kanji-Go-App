export interface KanjiVGStroke {
  id: string;
  d: string;
  type: string;
}

export interface KanjiVGStrokeNumber {
  x: number;
  y: number;
  n: number;
}

export interface KanjiStrokeData {
  code: string;
  paths: KanjiVGStroke[];
  nums: KanjiVGStrokeNumber[];
}

export interface StrokeCacheRecord extends KanjiStrokeData {
  cachedAt: string;
}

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

export type MasteryStatus = 'new' | 'learning' | 'mastered';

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

export type ThemePreference = 'light' | 'dark';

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

export interface KanjiProgressRecord {
  kanjiId: string;
  status: MasteryStatus;
  correctCount: number;
  attemptCount: number;
  intervalDays: number;
  nextReviewAt: string | null;
  lastReviewedAt: string | null;
  inStudyList: boolean;
}

export interface ActivityLogRecord {
  dateKey: string;
  reviewedCount: number;
  learnedCount: number;
}

export interface DailyReviewTracker {
  dateKey: string;
  kanjiIds: string[];
}

export interface UserSettingsRecord {
  key: 'user_settings';
  onboardingCompleted: boolean;
  goalType: GoalType;
  dailyTarget: number;
  theme: ThemePreference;
  streakDays: number;
  lastStudyDate: string | null;
  soundEnabled?: boolean;
  lastBackupExportAt?: string | null;
  dailyKanjiPick?: { dateKey: string; kanjiId: string } | null;
  dailyReviewTracker?: DailyReviewTracker | null;
}

export interface KanjiBackupPayload {
  version: number;
  exportedAt: string;
  settings: Omit<UserSettingsRecord, 'key'>;
  progress: KanjiProgressRecord[];
  activityLogs: ActivityLogRecord[];
}

export interface BoardSummary {
  total: number;
  statusNew: number;
  learning: number;
  mastered: number;
  dueCount: number;
  studyListCount: number;
  masteryRate: number;
}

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
