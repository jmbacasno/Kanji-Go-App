export type MasteryStatus = 'new' | 'learning' | 'mastered';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface FsrsCardState {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: number;
  last_review?: string;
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
  fsrs?: FsrsCardState;
}

export interface DailyReviewTracker {
  dateKey: string;
  kanjiIds: string[];
  extraLimit?: number;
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

export interface ProgressSnapshotEntry {
  kanjiId: string;
  previous: KanjiProgressRecord | null;
}
