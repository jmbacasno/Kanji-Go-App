import type {
  ComponentEntry,
  FilteredKanjiResult,
  GoalType,
  JlptLevel,
  KanjiEntry,
  KanjiFilterQuery,
  LibraryComponentOption,
  LibraryLevelFilter,
  LibraryLevelOption,
  LibraryRadicalOption,
  LibrarySortOption,
  RadicalEntry,
} from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { UnitOfWork } from '@/domain/repositories/UnitOfWork';

const JLPT_FILTER_ORDER: { value: LibraryLevelFilter; level: JlptLevel }[] = [
  { value: 'jlpt-n5', level: 'N5' },
  { value: 'jlpt-n4', level: 'N4' },
  { value: 'jlpt-n3', level: 'N3' },
  { value: 'jlpt-n2', level: 'N2' },
  { value: 'jlpt-n1', level: 'N1' },
];

const KANA_DIGRAPH_ROMAJI: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
};

const KANA_MONO_ROMAJI: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo',
};

function katakanaToHiragana(input: string): string {
  let out = '';
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCodePoint(code - 0x60);
    } else if (ch !== 'ー') {
      out += ch;
    }
  }
  return out;
}

function normalizeReadingKana(reading: string): string {
  return katakanaToHiragana(reading)
    .replace(/[.\-\s]/g, '')
    .toLowerCase();
}

function hiraganaToRomaji(input: string): string {
  const hira = normalizeReadingKana(input);
  let out = '';
  let i = 0;

  while (i < hira.length) {
    const ch = hira[i];

    if (ch === 'っ') {
      const nextPair = hira.slice(i + 1, i + 3);
      const nextRomaji =
        KANA_DIGRAPH_ROMAJI[nextPair] ?? KANA_MONO_ROMAJI[hira[i + 1] ?? ''] ?? '';
      if (nextRomaji.length > 0 && /^[a-z]/.test(nextRomaji[0])) {
        out += nextRomaji[0] === 'c' ? 't' : nextRomaji[0];
      }
      i += 1;
      continue;
    }

    const pair = hira.slice(i, i + 2);
    if (KANA_DIGRAPH_ROMAJI[pair]) {
      out += KANA_DIGRAPH_ROMAJI[pair];
      i += 2;
      continue;
    }

    if (KANA_MONO_ROMAJI[ch]) {
      out += KANA_MONO_ROMAJI[ch];
      i += 1;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

function matchesKanjiSearch(kanji: KanjiEntry, rawQuery: string): boolean {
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
    const romaji = hiraganaToRomaji(kana);
    if (romaji.includes(normalizedQueryRomaji)) {
      return true;
    }
  }

  return false;
}

function matchesLevelFilter(
  kanji: KanjiEntry,
  level: LibraryLevelFilter
): boolean {
  if (level === 'all') return true;
  const target = level.replace('jlpt-', '').toUpperCase();
  return kanji.level === target;
}

function mapGoalToLevelFilter(goalType: GoalType): LibraryLevelFilter {
  if (goalType === 'all-jlpt') return 'all';
  return goalType;
}

function getAvailableLevelOptions(
  kanjiList: readonly KanjiEntry[],
  userGoalType: GoalType
): LibraryLevelOption[] {
  const goalFilter = mapGoalToLevelFilter(userGoalType);
  const isAllGoal = userGoalType === 'all-jlpt';
  const options: LibraryLevelOption[] = [
    {
      value: 'all',
      count: kanjiList.length,
      isUserGoal: isAllGoal,
    },
  ];

  for (const item of JLPT_FILTER_ORDER) {
    const count = kanjiList.filter((k) => k.level === item.level).length;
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

function getDefaultLevelFilter(
  userGoalType: GoalType,
  availableOptions: readonly LibraryLevelOption[]
): LibraryLevelFilter {
  const mapped = mapGoalToLevelFilter(userGoalType);
  const exists = availableOptions.some((o) => o.value === mapped);
  return exists ? mapped : 'all';
}

function getAvailableRadicalOptions(
  kanjiList: readonly KanjiEntry[],
  radicalList: readonly RadicalEntry[]
): LibraryRadicalOption[] {
  const counts = new Map<string, number>();
  for (const kanji of kanjiList) {
    counts.set(kanji.radical, (counts.get(kanji.radical) ?? 0) + 1);
  }

  const options: LibraryRadicalOption[] = [];
  for (const entry of radicalList) {
    const count = counts.get(entry.radical) ?? 0;
    if (count > 0) {
      options.push({ ...entry, count });
    }
  }

  options.sort((a, b) => {
    if (a.strokes !== b.strokes) return a.strokes - b.strokes;
    return a.radicalNumber - b.radicalNumber;
  });

  return options;
}

function getAvailableComponentOptions(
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
      if (a.strokes !== b.strokes) return a.strokes - b.strokes;
      return a.componentNumber - b.componentNumber;
    });
}

function parseTimestamp(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function comparePositiveAsc(
  aVal: number | null | undefined,
  bVal: number | null | undefined
): number {
  const aValid = typeof aVal === 'number' && Number.isFinite(aVal) && aVal > 0;
  const bValid = typeof bVal === 'number' && Number.isFinite(bVal) && bVal > 0;
  if (aValid && bValid) return aVal - bVal;
  if (aValid) return -1;
  if (bValid) return 1;
  return 0;
}

function sortKanjiEntries(
  entries: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  sortBy: LibrarySortOption
): KanjiEntry[] {
  const indexMap = new Map<string, number>();
  entries.forEach((entry, idx) => {
    indexMap.set(entry.character, idx);
  });

  const tieBreakOrder = (a: KanjiEntry, b: KanjiEntry): number => {
    const freqCmp = comparePositiveAsc(a.frequency, b.frequency);
    if (freqCmp !== 0) return freqCmp;
    const strokeCmp = comparePositiveAsc(a.strokes, b.strokes);
    if (strokeCmp !== 0) return strokeCmp;
    const gradeCmp = comparePositiveAsc(a.grade, b.grade);
    if (gradeCmp !== 0) return gradeCmp;
    return (indexMap.get(a.character) ?? 0) - (indexMap.get(b.character) ?? 0);
  };

  return [...entries].sort((a, b) => {
    if (sortBy === 'stroke-count') {
      const cmp = comparePositiveAsc(a.strokes, b.strokes);
      return cmp !== 0 ? cmp : tieBreakOrder(a, b);
    }

    if (sortBy === 'recently-updated') {
      const aTime = parseTimestamp(progress[a.character]?.lastReviewedAt);
      const bTime = parseTimestamp(progress[b.character]?.lastReviewedAt);
      if (aTime !== null && bTime !== null && aTime !== bTime) {
        return bTime - aTime;
      }
      if (aTime !== null && bTime === null) return -1;
      if (aTime === null && bTime !== null) return 1;
      return tieBreakOrder(a, b);
    }

    return tieBreakOrder(a, b);
  });
}

export class KanjiService {
  constructor(private readonly uow: UnitOfWork) {}

  async getAll(): Promise<KanjiEntry[]> {
    return this.uow.kanji.getAll();
  }

  async getComponentsForKanji(character: string): Promise<ComponentEntry[]> {
    const [entry, componentList] = await Promise.all([
      this.uow.components.getByCharacter(character),
      this.uow.components.getAllComponents(),
    ]);
    if (!entry || entry.components.length === 0) return [];
    const byKey = new Map(componentList.map((c) => [c.component, c]));
    return entry.components
      .map((key) => byKey.get(key))
      .filter((item): item is ComponentEntry => Boolean(item));
  }

  async getWithFilters(filters: KanjiFilterQuery): Promise<FilteredKanjiResult> {
    const [
      kanjiList,
      radicalList,
      componentList,
      kanjiComponentsList,
      progress,
      settings,
    ] = await Promise.all([
      this.uow.kanji.getAll(),
      this.uow.radicals.getAll(),
      this.uow.components.getAllComponents(),
      this.uow.components.getAllKanjiComponents(),
      this.uow.progress.getAll(),
      this.uow.settings.get(),
    ]);

    const kanjiComponentSets = new Map<string, Set<string>>();
    const usedDeckParts = new Set<string>();
    for (const row of kanjiComponentsList) {
      const partSet = new Set(row.components);
      kanjiComponentSets.set(row.character, partSet);
      for (const part of partSet) {
        usedDeckParts.add(part);
      }
    }

    const levelOptions = getAvailableLevelOptions(kanjiList, settings.goalType);
    const radicalOptions = getAvailableRadicalOptions(kanjiList, radicalList);
    const defaultLevel = getDefaultLevelFilter(settings.goalType, levelOptions);
    const activeLevel = filters.level ?? defaultLevel;
    const activeRadical = filters.radical?.trim() || null;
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

      if (activeRadical && kanji.radical !== activeRadical) {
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

      if (activeRadical || hasComponentFilter) {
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
    const items = sortKanjiEntries(filtered, progress, filters.sortBy);

    return {
      items,
      totalCount: kanjiList.length,
      levelOptions,
      radicalOptions,
      componentOptions,
      defaultLevel,
    };
  }
}
