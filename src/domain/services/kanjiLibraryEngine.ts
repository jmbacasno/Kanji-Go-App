import type {
  ComponentEntry,
  FilteredKanjiResult,
  GoalType,
  JlptLevel,
  KanjiComponentsEntry,
  KanjiEntry,
  KanjiFilterQuery,
  LibraryComponentOption,
  LibraryLevelFilter,
  LibraryLevelOption,
  LibrarySortDirection,
  LibrarySortOption,
} from '@/domain/entities/kanji';
import { toHiragana, toRomaji } from 'wanakana';
import type { KanjiProgressRecord } from '@/domain/entities/progress';

const JLPT_FILTER_ORDER: { value: LibraryLevelFilter; level: JlptLevel }[] = [
  { value: 'jlpt-n5', level: 'N5' },
  { value: 'jlpt-n4', level: 'N4' },
  { value: 'jlpt-n3', level: 'N3' },
  { value: 'jlpt-n2', level: 'N2' },
  { value: 'jlpt-n1', level: 'N1' },
];

function normalizeReadingKana(reading: string): string {
  return toHiragana(reading, { passRomaji: true })
    .replace(/[.\-\s]/g, '')
    .toLowerCase();
}

export function matchesKanjiSearch(kanji: KanjiEntry, rawQuery: string): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  if (kanji.character.includes(trimmed)) {
    return true;
  }

  const lower = trimmed.toLowerCase();
  if (kanji.meanings.some((m) => m.toLowerCase().includes(lower))) {
    return true;
  }

  const normalizedQueryKana = normalizeReadingKana(trimmed);
  const normalizedQueryRomaji = lower.replace(/[.\-\s]/g, '');

  const readings = [...kanji.onyomi, ...kanji.kunyomi];
  for (const reading of readings) {
    const kana = normalizeReadingKana(reading);
    if (kana.includes(normalizedQueryKana)) {
      return true;
    }
    const romaji = toRomaji(kana).toLowerCase();
    if (romaji.includes(normalizedQueryRomaji)) {
      return true;
    }
  }

  return false;
}

export function matchesLevelFilter(
  kanji: KanjiEntry,
  level: LibraryLevelFilter
): boolean {
  if (level === 'all') return true;
  const target = level.replace('jlpt-', '').toUpperCase();
  return kanji.jlptLevel === target;
}

function mapGoalToLevelFilter(goalType: GoalType): LibraryLevelFilter {
  return goalType;
}

export function getAvailableLevelOptions(
  kanjiList: readonly KanjiEntry[],
  userGoalType: GoalType
): LibraryLevelOption[] {
  const goalFilter = mapGoalToLevelFilter(userGoalType);
  const options: LibraryLevelOption[] = [
    {
      value: 'all',
      count: kanjiList.length,
      isUserGoal: false,
    },
  ];

  for (const item of JLPT_FILTER_ORDER) {
    const count = kanjiList.filter((k) => k.jlptLevel === item.level).length;
    if (count > 0) {
      options.push({
        value: item.value,
        count,
        isUserGoal: goalFilter === item.value,
      });
    }
  }

  return options;
}

export function getDefaultLevelFilter(
  userGoalType: GoalType,
  availableOptions: readonly LibraryLevelOption[]
): LibraryLevelFilter {
  const mapped = mapGoalToLevelFilter(userGoalType);
  const exists = availableOptions.some((o) => o.value === mapped);
  return exists ? mapped : 'all';
}

export function getAvailableComponentOptions(
  matchedKanji: readonly KanjiEntry[],
  kanjiComponentSets: ReadonlyMap<string, ReadonlySet<string>>,
  componentList: readonly ComponentEntry[],
  usedDeckParts: ReadonlySet<string>
): LibraryComponentOption[] {
  const counts = new Map<string, number>();
  for (const kanji of matchedKanji) {
    const parts = kanjiComponentSets.get(kanji.character);
    if (!parts) continue;
    for (const part of parts) {
      counts.set(part, (counts.get(part) ?? 0) + 1);
    }
  }

  return componentList
    .filter((entry) => usedDeckParts.has(entry.component))
    .map((entry) => ({
      ...entry,
      count: counts.get(entry.component) ?? 0,
    }))
    .sort((a, b) => {
      if (a.strokeCount !== b.strokeCount) return a.strokeCount - b.strokeCount;
      return a.componentNumber - b.componentNumber;
    });
}

function parseTimestamp(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function getDefaultSortDirection(
  sortBy: LibrarySortOption
): LibrarySortDirection {
  return sortBy === 'recently-updated' ? 'desc' : 'asc';
}

function comparePositive(
  aVal: number | null | undefined,
  bVal: number | null | undefined,
  direction: LibrarySortDirection
): number {
  const aValid = typeof aVal === 'number' && Number.isFinite(aVal) && aVal > 0;
  const bValid = typeof bVal === 'number' && Number.isFinite(bVal) && bVal > 0;
  if (aValid && bValid) {
    return direction === 'asc' ? aVal - bVal : bVal - aVal;
  }
  if (aValid) return -1;
  if (bValid) return 1;
  return 0;
}

export function sortKanjiEntries(
  entries: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  sortBy: LibrarySortOption,
  sortDirection?: LibrarySortDirection
): KanjiEntry[] {
  const direction = sortDirection ?? getDefaultSortDirection(sortBy);
  const indexMap = new Map<string, number>();
  entries.forEach((entry, idx) => {
    indexMap.set(entry.character, idx);
  });

  const tieBreakOrder = (a: KanjiEntry, b: KanjiEntry): number => {
    const freqCmp = comparePositive(a.frequency, b.frequency, 'asc');
    if (freqCmp !== 0) return freqCmp;
    const strokeCmp = comparePositive(a.strokeCount, b.strokeCount, 'asc');
    if (strokeCmp !== 0) return strokeCmp;
    const gradeCmp = comparePositive(a.grade, b.grade, 'asc');
    if (gradeCmp !== 0) return gradeCmp;
    return (indexMap.get(a.character) ?? 0) - (indexMap.get(b.character) ?? 0);
  };

  return [...entries].sort((a, b) => {
    if (sortBy === 'frequency') {
      const cmp = comparePositive(a.frequency, b.frequency, direction);
      return cmp !== 0 ? cmp : tieBreakOrder(a, b);
    }

    if (sortBy === 'stroke-count') {
      const cmp = comparePositive(a.strokeCount, b.strokeCount, direction);
      return cmp !== 0 ? cmp : tieBreakOrder(a, b);
    }

    if (sortBy === 'recently-updated') {
      const aTime = parseTimestamp(progress[a.character]?.lastReviewedAt);
      const bTime = parseTimestamp(progress[b.character]?.lastReviewedAt);
      if (aTime !== null && bTime !== null && aTime !== bTime) {
        return direction === 'asc' ? aTime - bTime : bTime - aTime;
      }
      if (aTime !== null && bTime === null) return -1;
      if (aTime === null && bTime !== null) return 1;
      return tieBreakOrder(a, b);
    }

    return tieBreakOrder(a, b);
  });
}

export function buildFilteredKanjiResult(params: {
  kanjiList: readonly KanjiEntry[];
  componentList: readonly ComponentEntry[];
  kanjiComponentsList: readonly KanjiComponentsEntry[];
  progress: Record<string, KanjiProgressRecord>;
  goalType: GoalType;
  filters: KanjiFilterQuery;
}): FilteredKanjiResult {
  const {
    kanjiList,
    componentList,
    kanjiComponentsList,
    progress,
    goalType,
    filters,
  } = params;

  const kanjiComponentSets = new Map<string, Set<string>>();
  const usedDeckParts = new Set<string>();
  for (const row of kanjiComponentsList) {
    const partSet = new Set(row.components);
    kanjiComponentSets.set(row.character, partSet);
    for (const part of partSet) {
      usedDeckParts.add(part);
    }
  }

  const levelOptions = getAvailableLevelOptions(kanjiList, goalType);
  const defaultLevel = getDefaultLevelFilter(goalType, levelOptions);
  const activeLevel = filters.level ?? defaultLevel;
  const activeComponents = Array.from(
    new Set((filters.components ?? []).filter((c) => c.trim().length > 0))
  );
  const hasSearchQuery = filters.query.trim().length > 0;
  const hasComponentFilter = activeComponents.length > 0;

  const crossLevelForComponents: KanjiEntry[] = [];
  const filtered = kanjiList.filter((kanji) => {
    const inStudyList = Boolean(progress[kanji.character]?.inStudyList);
    if (filters.studyList === 'in' && !inStudyList) {
      return false;
    }
    if (filters.studyList === 'not-in' && inStudyList) {
      return false;
    }

    const status = progress[kanji.character]?.status ?? 'new';
    if (filters.status !== 'all' && status !== filters.status) {
      return false;
    }

    if (hasComponentFilter) {
      const parts = kanjiComponentSets.get(kanji.character);
      if (!parts || !activeComponents.every((part) => parts.has(part))) {
        return false;
      }
    }

    if (hasSearchQuery) {
      const matches = matchesKanjiSearch(kanji, filters.query);
      if (matches) crossLevelForComponents.push(kanji);
      return matches;
    }

    crossLevelForComponents.push(kanji);

    if (hasComponentFilter) {
      return true;
    }

    return matchesLevelFilter(kanji, activeLevel);
  });

  const componentOptions = getAvailableComponentOptions(
    hasComponentFilter ? filtered : crossLevelForComponents,
    kanjiComponentSets,
    componentList,
    usedDeckParts
  );
  const items = sortKanjiEntries(
    filtered,
    progress,
    filters.sortBy,
    filters.sortDirection
  );

  return {
    items,
    totalCount: kanjiList.length,
    levelOptions,
    componentOptions,
    defaultLevel,
  };
}
