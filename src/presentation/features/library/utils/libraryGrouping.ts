import type {
  JlptLevel,
  KanjiEntry,
  LibraryGroupBy,
} from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
import { groupBy as groupItemsBy } from '@/shared/utils/collections';

export interface KanjiLibraryGroup {
  key: string;
  label: string;
  items: KanjiEntry[];
}

export const LIBRARY_GROUP_OPTIONS: {
  value: LibraryGroupBy;
  label: string;
}[] = [
  { value: 'none', label: 'None' },
  { value: 'jlpt', label: 'JLPT level' },
  { value: 'grade', label: 'Grade' },
  { value: 'stroke', label: 'Stroke count' },
  { value: 'status', label: 'Status' },
];

export const LIBRARY_GROUP_LABELS: Record<LibraryGroupBy, string> = {
  none: 'None',
  jlpt: 'JLPT',
  grade: 'Grade',
  stroke: 'Stroke count',
  status: 'Status',
};

const JLPT_ORDER: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
const STATUS_ORDER: readonly MasteryStatus[] = ['mastered', 'learning', 'new'];

const STATUS_GROUP_LABELS: Record<MasteryStatus, string> = {
  mastered: 'Mastered',
  learning: 'Learning',
  new: 'New',
};

function getGradeGroupMeta(grade: number): {
  key: string;
  label: string;
  order: number;
} {
  if (grade >= 1 && grade <= 6) {
    return {
      key: `grade-${grade}`,
      label: `Grade ${grade}`,
      order: grade,
    };
  }
  if (grade === 8) {
    return {
      key: 'grade-secondary',
      label: 'Secondary School',
      order: 8,
    };
  }
  if (grade === 9 || grade === 10) {
    return {
      key: 'grade-name-kanji',
      label: 'Name Kanji',
      order: 9,
    };
  }
  return {
    key: 'grade-others',
    label: 'Others',
    order: 999,
  };
}

export function groupKanjiEntries(
  entries: readonly KanjiEntry[],
  groupBy: LibraryGroupBy,
  getStatus: (character: string) => MasteryStatus
): KanjiLibraryGroup[] {
  if (groupBy === 'none' || entries.length === 0) {
    return [];
  }

  if (groupBy === 'jlpt') {
    const buckets = groupItemsBy(entries, (entry) => entry.jlptLevel ?? 'unassigned');

    const groups: KanjiLibraryGroup[] = [];
    for (const level of JLPT_ORDER) {
      const items = buckets.get(level);
      if (items && items.length > 0) {
        groups.push({ key: `jlpt-${level}`, label: `JLPT ${level}`, items });
      }
    }
    const unassigned = buckets.get('unassigned');
    if (unassigned && unassigned.length > 0) {
      groups.push({
        key: 'jlpt-unassigned',
        label: 'Unassigned',
        items: unassigned,
      });
    }
    return groups;
  }

  if (groupBy === 'grade') {
    const buckets = groupItemsBy(entries, (entry) => getGradeGroupMeta(entry.grade).key);
    return Array.from(buckets.entries())
      .map(([key, items]) => ({
        key,
        meta: getGradeGroupMeta(items[0].grade),
        items,
      }))
      .sort((a, b) => a.meta.order - b.meta.order)
      .map(({ key, meta, items }) => ({
        key,
        label: meta.label,
        items,
      }));
  }

  if (groupBy === 'stroke') {
    const buckets = groupItemsBy(entries, (entry) =>
      Number.isFinite(entry.strokeCount) && entry.strokeCount > 0
        ? entry.strokeCount
        : 0
    );
    return Array.from(buckets.entries())
      .sort((a, b) => {
        if (a[0] === 0) return 1;
        if (b[0] === 0) return -1;
        return a[0] - b[0];
      })
      .map(([strokes, items]) => ({
        key: `stroke-${strokes}`,
        label:
          strokes === 0
            ? 'Unknown strokes'
            : `${strokes} ${strokes === 1 ? 'stroke' : 'strokes'}`,
        items,
      }));
  }

  const buckets = groupItemsBy(entries, (entry) => getStatus(entry.character));
  return STATUS_ORDER.map((status) => {
    const items = buckets.get(status);
    if (!items || items.length === 0) return null;
    return {
      key: `status-${status}`,
      label: STATUS_GROUP_LABELS[status],
      items,
    };
  }).filter((g): g is KanjiLibraryGroup => g !== null);
}
