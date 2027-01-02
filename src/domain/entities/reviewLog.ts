import type { ReviewRating } from '@/domain/entities/progress';

/**
 * Append-only log entry recorded each time a flashcard review is submitted.
 */
export interface ReviewLog {
  id?: number;
  character: string;
  rating: ReviewRating;
  reviewedAt: number;
  isRetry: boolean;
  stateBefore: number;
  intervalBefore: number;
  intervalAfter: number;
  durationMs?: number;
}
