import type {
  JlptLevel,
  KanjiEntry,
  LibraryGroupBy,
} from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';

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
      key: 'grade-8',
      label: 'Secondary (Grade 8)',
      order: 8,
    };
  }
  if (grade === 9) {
    return {
      key: 'grade-9',
      label: 'Name Kanji (Jinmeiyō)',
      order: 9,
    };
  }
  if (grade > 0) {
    return {
      key: `grade-${grade}`,
      label: `Grade ${grade}`,
      order: grade,
    };
  }
  return {
    key: 'grade-other',
    label: 'Other',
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
    const buckets = new Map<string, KanjiEntry[]>();
    for (const entry of entries) {
      const key = entry.jlptLevel ?? 'unassigned';
      const list = buckets.get(key);
      if (list) list.push(entry);
      else buckets.set(key, [entry]);
    }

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
    const buckets = new Map<
      string,
      { label: string; order: number; items: KanjiEntry[] }
    >();
    for (const entry of entries) {
      const meta = getGradeGroupMeta(entry.grade);
      const existing = buckets.get(meta.key);
      if (existing) {
        existing.items.push(entry);
      } else {
        buckets.set(meta.key, {
          label: meta.label,
          order: meta.order,
          items: [entry],
        });
      }
    }
    return Array.from(buckets.entries())
      .sort((a, b) => a[1].order - b[1].order)
      .map(([key, group]) => ({
        key,
        label: group.label,
        items: group.items,
      }));
  }

  if (groupBy === 'stroke') {
    const buckets = new Map<number, KanjiEntry[]>();
    for (const entry of entries) {
      const strokes = Number.isFinite(entry.strokeCount) && entry.strokeCount > 0
        ? entry.strokeCount
        : 0;
      const list = buckets.get(strokes);
      if (list) list.push(entry);
      else buckets.set(strokes, [entry]);
    }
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

  const buckets = new Map<MasteryStatus, KanjiEntry[]>();
  for (const entry of entries) {
    const status = getStatus(entry.character);
    const list = buckets.get(status);
    if (list) list.push(entry);
    else buckets.set(status, [entry]);
  }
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
