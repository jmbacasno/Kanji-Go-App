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
} from '@/domain/entities/kanji';
import type { KanjiProgress } from '@/domain/entities/progress';
import { matchesKanjiSearch } from '@/domain/services/kanjiLibrary/kanjiSearch';
import { sortKanji } from '@/domain/services/kanjiLibrary/kanjiSort';
import { countBy } from '@/shared/utils/collections';

const JLPT_LEVEL_OPTIONS: readonly { value: LibraryLevelFilter; level: JlptLevel }[] = [
  { value: 'jlpt-n5', level: 'N5' },
  { value: 'jlpt-n4', level: 'N4' },
  { value: 'jlpt-n3', level: 'N3' },
  { value: 'jlpt-n2', level: 'N2' },
  { value: 'jlpt-n1', level: 'N1' },
];

function buildPartsByKanji(
  kanjiComponentsList: readonly KanjiComponentsEntry[]
): Map<string, Set<string>> {
  const partsByKanji = new Map<string, Set<string>>();
  for (const row of kanjiComponentsList) {
    partsByKanji.set(row.character, new Set(row.components));
  }
  return partsByKanji;
}

function buildLevelOptions(
  kanjiList: readonly KanjiEntry[],
  userGoal: GoalType
): LibraryLevelOption[] {
  const counts = countBy(kanjiList, (kanji) => kanji.jlptLevel);
  const options: LibraryLevelOption[] = [
    { value: 'all', count: kanjiList.length, isUserGoal: false },
  ];

  for (const { value, level } of JLPT_LEVEL_OPTIONS) {
    const count = counts.get(level) ?? 0;
    if (count > 0) {
      options.push({
        value,
        count,
        isUserGoal: userGoal === value,
      });
    }
  }

  return options;
}

function buildComponentOptions(
  componentList: readonly ComponentEntry[],
  partsByKanji: ReadonlyMap<string, ReadonlySet<string>>,
  matchingKanji: readonly KanjiEntry[]
): LibraryComponentOption[] {
  const usedInDeck = new Set<string>();
  for (const parts of partsByKanji.values()) {
    for (const part of parts) {
      usedInDeck.add(part);
    }
  }

  const matchingParts = matchingKanji.flatMap((kanji) =>
    Array.from(partsByKanji.get(kanji.character) ?? [])
  );
  const countByPart = countBy(matchingParts, (part) => part);

  return componentList
    .filter((component) => usedInDeck.has(component.component))
    .map((component) => ({
      ...component,
      count: countByPart.get(component.component) ?? 0,
    }))
    .sort((a, b) => {
      if (a.strokeCount !== b.strokeCount) return a.strokeCount - b.strokeCount;
      return a.componentNumber - b.componentNumber;
    });
}

function matchesLevel(kanji: KanjiEntry, level: LibraryLevelFilter): boolean {
  if (level === 'all') return true;
  const targetLevel = level.replace('jlpt-', '').toUpperCase();
  return kanji.jlptLevel === targetLevel;
}

export interface FilterKanjiParams {
  kanjiList: readonly KanjiEntry[];
  componentList: readonly ComponentEntry[];
  kanjiComponentsList: readonly KanjiComponentsEntry[];
  progress: Record<string, KanjiProgress>;
  goalType: GoalType;
  filters: KanjiFilterQuery;
}

/**
 * Filters, counts facet options for, and sorts the kanji library:
 * 1. Narrow by study list, mastery status, selected components, and search text.
 * 2. Compute available component counts from those matches (and JLPT counts from the full deck).
 * 3. Narrow by JLPT level when not actively searching or picking components.
 * 4. Sort and return the result.
 */
export function filterKanjiLibrary({
  kanjiList,
  componentList,
  kanjiComponentsList,
  progress,
  goalType,
  filters,
}: FilterKanjiParams): FilteredKanjiResult {
  const partsByKanji = buildPartsByKanji(kanjiComponentsList);
  const levelOptions = buildLevelOptions(kanjiList, goalType);
  const defaultLevel: LibraryLevelFilter = levelOptions.some(
    (option) => option.value === goalType
  )
    ? goalType
    : 'all';

  const activeLevel = filters.level ?? defaultLevel;
  const selectedParts = Array.from(
    new Set((filters.components ?? []).filter((part) => part.trim().length > 0))
  );
  const hasSearch = filters.query.trim().length > 0;
  const hasParts = selectedParts.length > 0;

  // Step 1: Narrow by study list, status, selected components, and search text.
  const matchingBeforeLevel = kanjiList.filter((kanji) => {
    const record = progress[kanji.character];
    const isInStudyList = Boolean(record?.isInStudyList);
    if (filters.studyList === 'in' && !isInStudyList) return false;
    if (filters.studyList === 'not-in' && isInStudyList) return false;

    const status = record?.masteryStatus ?? 'new';
    if (filters.status !== 'all' && status !== filters.status) return false;

    if (hasParts) {
      const parts = partsByKanji.get(kanji.character);
      if (!parts || !selectedParts.every((part) => parts.has(part))) {
        return false;
      }
    }

    if (hasSearch && !matchesKanjiSearch(kanji, filters.query)) {
      return false;
    }

    return true;
  });

  // Step 2: Count available components across all levels for these matches.
  const componentOptions = buildComponentOptions(
    componentList,
    partsByKanji,
    matchingBeforeLevel
  );

  // Step 3: Apply JLPT level filter unless searching or filtering by components.
  const matchingEntries =
    hasSearch || hasParts
      ? matchingBeforeLevel
      : matchingBeforeLevel.filter((kanji) => matchesLevel(kanji, activeLevel));

  // Step 4: Sort and return.
  const items = sortKanji(
    matchingEntries,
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
