export type MasteryStatus = 'new' | 'learning' | 'mastered';

export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface FsrsCard {
  state: number;
  dueAt: string;
  lastReviewAt: string | null;
  intervalDays: number;
  stability: number;
  difficulty: number;
  reps: number;
  lapses: number;
  learningSteps: number;
}

export interface KanjiProgress {
  character: string;
  masteryStatus: MasteryStatus;
  isInStudyList: boolean;
  lastPracticedAt: string | null;
  fsrsCard?: FsrsCard;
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
  character: string;
  previous: KanjiProgress | null;
}
