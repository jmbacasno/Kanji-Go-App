export interface ActivityLogRecord {
  dateKey: string;
  reviewedCount: number;
  learnedCount: number;
  reviewedCharacters?: string[];
  extraReviewLimit?: number;
  dailyKanjiPick?: string | null;
}
