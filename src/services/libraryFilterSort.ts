import type {
  GoalType,
  JlptLevel,
  KanjiEntry,
  KanjiProgressRecord,
  MasteryStatus,
} from '@/types/kanji';

export type LibraryLevelFilter =
  | 'all'
  | 'jlpt-n5'
  | 'jlpt-n4'
  | 'jlpt-n3'
  | 'jlpt-n2'
  | 'jlpt-n1'
  | 'grade-1'
  | 'grade-2'
  | 'grade-3'
  | 'grade-4'
  | 'grade-5'
  | 'grade-6'
  | 'secondary';

export type LibraryStatusFilter = 'all' | MasteryStatus;

export type LibrarySortOption =
  | 'learning-order'
  | 'frequency'
  | 'stroke-count'
  | 'recently-updated';

export interface LibraryLevelOption {
  value: LibraryLevelFilter;
  baseLabel: string;
  label: string;
  count: number;
  isUserGoal: boolean;
}

export interface LibraryFilterSortOptions {
  query: string;
  level: LibraryLevelFilter;
  status: LibraryStatusFilter;
  sortBy: LibrarySortOption;
  studyListOnly?: boolean;
}

const JLPT_FILTER_ORDER: { value: LibraryLevelFilter; level: JlptLevel; label: string }[] = [
  { value: 'jlpt-n5', level: 'N5', label: 'JLPT N5' },
  { value: 'jlpt-n4', level: 'N4', label: 'JLPT N4' },
  { value: 'jlpt-n3', level: 'N3', label: 'JLPT N3' },
  { value: 'jlpt-n2', level: 'N2', label: 'JLPT N2' },
  { value: 'jlpt-n1', level: 'N1', label: 'JLPT N1' },
];

const GRADE_FILTER_ORDER: {
  value: LibraryLevelFilter;
  label: string;
  matches: (grade: number) => boolean;
}[] = [
  { value: 'grade-1', label: 'Grade 1', matches: (g) => g === 1 },
  { value: 'grade-2', label: 'Grade 2', matches: (g) => g === 2 },
  { value: 'grade-3', label: 'Grade 3', matches: (g) => g === 3 },
  { value: 'grade-4', label: 'Grade 4', matches: (g) => g === 4 },
  { value: 'grade-5', label: 'Grade 5', matches: (g) => g === 5 },
  { value: 'grade-6', label: 'Grade 6', matches: (g) => g === 6 },
  { value: 'secondary', label: 'Secondary school', matches: (g) => g > 6 },
];

const KANA_DIGRAPH_ROMAJI: Record<string, string> = {
  きゃ: 'kya',
  きゅ: 'kyu',
  きょ: 'kyo',
  しゃ: 'sha',
  しゅ: 'shu',
  しょ: 'sho',
  ちゃ: 'cha',
  ちゅ: 'chu',
  ちょ: 'cho',
  にゃ: 'nya',
  にゅ: 'nyu',
  にょ: 'nyo',
  ひゃ: 'hya',
  ひゅ: 'hyu',
  ひょ: 'hyo',
  みゃ: 'mya',
  みゅ: 'myu',
  みょ: 'myo',
  りゃ: 'rya',
  りゅ: 'ryu',
  りょ: 'ryo',
  ぎゃ: 'gya',
  ぎゅ: 'gyu',
  ぎょ: 'gyo',
  じゃ: 'ja',
  じゅ: 'ju',
  じょ: 'jo',
  びゃ: 'bya',
  びゅ: 'byu',
  びょ: 'byo',
  ぴゃ: 'pya',
  ぴゅ: 'pyu',
  ぴょ: 'pyo',
};

const KANA_MONO_ROMAJI: Record<string, string> = {
  あ: 'a',
  い: 'i',
  う: 'u',
  え: 'e',
  お: 'o',
  か: 'ka',
  き: 'ki',
  く: 'ku',
  け: 'ke',
  こ: 'ko',
  さ: 'sa',
  し: 'shi',
  す: 'su',
  せ: 'se',
  そ: 'so',
  た: 'ta',
  ち: 'chi',
  つ: 'tsu',
  て: 'te',
  と: 'to',
  な: 'na',
  に: 'ni',
  ぬ: 'nu',
  ね: 'ne',
  の: 'no',
  は: 'ha',
  ひ: 'hi',
  ふ: 'fu',
  へ: 'he',
  ほ: 'ho',
  ま: 'ma',
  み: 'mi',
  む: 'mu',
  め: 'me',
  も: 'mo',
  や: 'ya',
  ゆ: 'yu',
  よ: 'yo',
  ら: 'ra',
  り: 'ri',
  る: 'ru',
  れ: 're',
  ろ: 'ro',
  わ: 'wa',
  を: 'wo',
  ん: 'n',
  が: 'ga',
  ぎ: 'gi',
  ぐ: 'gu',
  げ: 'ge',
  ご: 'go',
  ざ: 'za',
  じ: 'ji',
  ず: 'zu',
  ぜ: 'ze',
  ぞ: 'zo',
  だ: 'da',
  ぢ: 'ji',
  づ: 'zu',
  で: 'de',
  ど: 'do',
  ば: 'ba',
  び: 'bi',
  ぶ: 'bu',
  べ: 'be',
  ぼ: 'bo',
  ぱ: 'pa',
  ぴ: 'pi',
  ぷ: 'pu',
  ぺ: 'pe',
  ぽ: 'po',
  ぁ: 'a',
  ぃ: 'i',
  ぅ: 'u',
  ぇ: 'e',
  ぉ: 'o',
  ゃ: 'ya',
  ゅ: 'yu',
  ょ: 'yo',
};

export function katakanaToHiragana(input: string): string {
  let out = '';
  for (const ch of input) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCodePoint(code - 0x60);
    } else if (ch === 'ー') {
      out += '';
    } else {
      out += ch;
    }
  }
  return out;
}

export function normalizeReadingKana(reading: string): string {
  return katakanaToHiragana(reading)
    .replace(/[.\-\s]/g, '')
    .toLowerCase();
}

export function hiraganaToRomaji(input: string): string {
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
    const romaji = hiraganaToRomaji(kana);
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
  if (level.startsWith('jlpt-')) {
    const target = level.replace('jlpt-', '').toUpperCase();
    return kanji.jlptLevel === target;
  }
  if (level === 'secondary') {
    return kanji.grade > 6;
  }
  const gradeMatch = GRADE_FILTER_ORDER.find((g) => g.value === level);
  return gradeMatch ? gradeMatch.matches(kanji.grade) : true;
}

export function mapGoalToLevelFilter(goalType: GoalType): LibraryLevelFilter {
  if (goalType === 'all-joyo') return 'all';
  if (goalType === 'daily-habit' || goalType === 'reading-fluency') return 'all';
  return goalType;
}

export function getAvailableLevelOptions(
  kanjiList: readonly KanjiEntry[],
  userGoalType: GoalType
): LibraryLevelOption[] {
  const goalFilter = mapGoalToLevelFilter(userGoalType);
  const isAllGoal = userGoalType === 'all-joyo';
  const options: LibraryLevelOption[] = [
    {
      value: 'all',
      baseLabel: 'All levels',
      label: isAllGoal ? 'All levels (your goal)' : 'All levels',
      count: kanjiList.length,
      isUserGoal: isAllGoal,
    },
  ];

  for (const item of JLPT_FILTER_ORDER) {
    const count = kanjiList.filter((k) => k.jlptLevel === item.level).length;
    if (count > 0) {
      const isGoal = goalFilter === item.value;
      options.push({
        value: item.value,
        baseLabel: item.label,
        label: isGoal ? `${item.label} (your goal)` : item.label,
        count,
        isUserGoal: isGoal,
      });
    }
  }

  for (const item of GRADE_FILTER_ORDER) {
    const count = kanjiList.filter((k) => item.matches(k.grade)).length;
    if (count > 0) {
      const isGoal = goalFilter === item.value;
      options.push({
        value: item.value,
        baseLabel: item.label,
        label: isGoal ? `${item.label} (your goal)` : item.label,
        count,
        isUserGoal: isGoal,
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

function getEffectiveStatus(
  progress: Record<string, KanjiProgressRecord>,
  kanjiId: string
): MasteryStatus {
  return progress[kanjiId]?.status ?? 'new';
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

export function sortKanjiEntries(
  entries: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  sortBy: LibrarySortOption
): KanjiEntry[] {
  const indexMap = new Map<string, number>();
  entries.forEach((entry, idx) => {
    indexMap.set(entry.id, idx);
  });

  const tieBreakLearningOrder = (a: KanjiEntry, b: KanjiEntry): number => {
    const orderCmp = comparePositiveAsc(a.learningOrder, b.learningOrder);
    if (orderCmp !== 0) return orderCmp;
    return (indexMap.get(a.id) ?? 0) - (indexMap.get(b.id) ?? 0);
  };

  return [...entries].sort((a, b) => {
    if (sortBy === 'frequency') {
      const cmp = comparePositiveAsc(a.frequency, b.frequency);
      return cmp !== 0 ? cmp : tieBreakLearningOrder(a, b);
    }

    if (sortBy === 'stroke-count') {
      const cmp = comparePositiveAsc(a.strokeCount, b.strokeCount);
      return cmp !== 0 ? cmp : tieBreakLearningOrder(a, b);
    }

    if (sortBy === 'recently-updated') {
      const aTime = parseTimestamp(progress[a.id]?.lastReviewedAt);
      const bTime = parseTimestamp(progress[b.id]?.lastReviewedAt);
      if (aTime !== null && bTime !== null && aTime !== bTime) {
        return bTime - aTime;
      }
      if (aTime !== null && bTime === null) return -1;
      if (aTime === null && bTime !== null) return 1;
      return tieBreakLearningOrder(a, b);
    }

    return tieBreakLearningOrder(a, b);
  });
}

export function filterAndSortKanji(
  kanjiList: readonly KanjiEntry[],
  progress: Record<string, KanjiProgressRecord>,
  options: LibraryFilterSortOptions
): KanjiEntry[] {
  const hasSearchQuery = options.query.trim().length > 0;

  const filtered = kanjiList.filter((kanji) => {
    if (options.studyListOnly && !progress[kanji.id]?.inStudyList) {
      return false;
    }

    const status = getEffectiveStatus(progress, kanji.id);
    if (options.status !== 'all' && status !== options.status) {
      return false;
    }

    // Search looks across all levels, even when a level filter is active
    if (hasSearchQuery) {
      return matchesKanjiSearch(kanji, options.query);
    }

    return matchesLevelFilter(kanji, options.level);
  });

  return sortKanjiEntries(filtered, progress, options.sortBy);
}
