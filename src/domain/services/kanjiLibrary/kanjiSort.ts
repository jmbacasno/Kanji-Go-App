import type {
  KanjiEntry,
  LibrarySortDirection,
  LibrarySortOption,
} from '@/domain/entities/kanji';
import type { KanjiProgress } from '@/domain/entities/progress';
import { parseTimestamp } from '@/shared/utils/date';

/**
 * Compares two optional positive numbers, always placing missing/zero values last.
 */
function compareOptionalNumber(
  aValue: number | null | undefined,
  bValue: number | null | undefined,
  direction: LibrarySortDirection
): number {
  const aValid = typeof aValue === 'number' && Number.isFinite(aValue) && aValue > 0;
  const bValid = typeof bValue === 'number' && Number.isFinite(bValue) && bValue > 0;

  if (aValid && bValid) {
    return direction === 'asc' ? aValue - bValue : bValue - aValue;
  }
  if (aValid) return -1;
  if (bValid) return 1;
  return 0;
}

/**
 * Sorts kanji entries by frequency, stroke count, or last review date.
 * Missing values always appear last; ties break by frequency, strokes, grade,
 * and original deck order.
 */
export function sortKanji(
  entries: readonly KanjiEntry[],
  progress: Record<string, KanjiProgress>,
  sortBy: LibrarySortOption,
  sortDirection?: LibrarySortDirection
): KanjiEntry[] {
  const direction: LibrarySortDirection =
    sortDirection ?? (sortBy === 'recently-updated' ? 'desc' : 'asc');

  const originalOrder = new Map<string, number>();
  entries.forEach((entry, index) => {
    originalOrder.set(entry.character, index);
  });

  const breakTie = (a: KanjiEntry, b: KanjiEntry): number => {
    return (
      compareOptionalNumber(a.frequency, b.frequency, 'asc') ||
      compareOptionalNumber(a.strokeCount, b.strokeCount, 'asc') ||
      compareOptionalNumber(a.grade, b.grade, 'asc') ||
      (originalOrder.get(a.character) ?? 0) - (originalOrder.get(b.character) ?? 0)
    );
  };

  return [...entries].sort((a, b) => {
    if (sortBy === 'frequency') {
      return compareOptionalNumber(a.frequency, b.frequency, direction) || breakTie(a, b);
    }

    if (sortBy === 'stroke-count') {
      return (
        compareOptionalNumber(a.strokeCount, b.strokeCount, direction) || breakTie(a, b)
      );
    }

    if (sortBy === 'recently-updated') {
      const aTime = parseTimestamp(progress[a.character]?.fsrsCard?.lastReviewAt);
      const bTime = parseTimestamp(progress[b.character]?.fsrsCard?.lastReviewAt);

      if (aTime !== null && bTime !== null && aTime !== bTime) {
        return direction === 'asc' ? aTime - bTime : bTime - aTime;
      }
      if (aTime !== null && bTime === null) return -1;
      if (aTime === null && bTime !== null) return 1;
    }

    return breakTie(a, b);
  });
}
