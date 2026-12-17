import { describe, expect, it } from 'vitest';
import {
  filterAndSortKanji,
  getAvailableLevelOptions,
  getDefaultLevelFilter,
  hiraganaToRomaji,
  matchesKanjiSearch,
  sortKanjiEntries,
} from '@/domain/services/libraryFilterSort';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';

function makeKanji(overrides: Partial<KanjiEntry> & { id: string; character: string }): KanjiEntry {
  return {
    unicode: '04e00',
    meanings: ['Test'],
    onyomi: ['テ'],
    kunyomi: ['て'],
    strokeCount: 4,
    jlptLevel: 'N5',
    grade: 1,
    frequency: 100,
    learningOrder: 1,
    category: 'Foundations',
    radical: '一',
    mnemonic: 'Test',
    examples: [],
    ...overrides,
  };
}

function makeProgress(
  kanjiId: string,
  overrides: Partial<KanjiProgressRecord> = {}
): KanjiProgressRecord {
  return {
    kanjiId,
    status: 'new',
    correctCount: 0,
    attemptCount: 0,
    intervalDays: 0,
    nextReviewAt: null,
    lastReviewedAt: null,
    inStudyList: false,
    ...overrides,
  };
}

const SAMPLE_DECK: KanjiEntry[] = [
  makeKanji({
    id: 'ichi',
    character: '一',
    meanings: ['One'],
    onyomi: ['イチ', 'イツ'],
    kunyomi: ['ひと-', 'ひと.つ'],
    strokeCount: 1,
    jlptLevel: 'N5',
    grade: 1,
    frequency: 2,
    learningOrder: 1,
  }),
  makeKanji({
    id: 'yama',
    character: '山',
    meanings: ['Mountain'],
    onyomi: ['サン'],
    kunyomi: ['やま'],
    strokeCount: 3,
    jlptLevel: 'N5',
    grade: 1,
    frequency: 131,
    learningOrder: 2,
  }),
  makeKanji({
    id: 'kokoro',
    character: '心',
    meanings: ['Heart', 'Mind'],
    onyomi: ['シン'],
    kunyomi: ['こころ'],
    strokeCount: 4,
    jlptLevel: 'N4',
    grade: 2,
    frequency: 157,
    learningOrder: 3,
  }),
  makeKanji({
    id: 'tetsu',
    character: '哲',
    meanings: ['Philosophy'],
    onyomi: ['テツ'],
    kunyomi: [],
    strokeCount: 10,
    jlptLevel: 'N1',
    grade: 7,
    frequency: null,
    learningOrder: 4,
  }),
  makeKanji({
    id: 'mystery',
    character: '謎',
    meanings: ['Riddle'],
    onyomi: ['メイ'],
    kunyomi: ['なぞ'],
    strokeCount: 0,
    jlptLevel: undefined,
    grade: 8,
    frequency: undefined,
    learningOrder: undefined,
  }),
];

describe('libraryFilterSort search', () => {
  it('converts hiragana and katakana readings to romaji accurately', () => {
    expect(hiraganaToRomaji('ひと.つ')).toBe('hitotsu');
    expect(hiraganaToRomaji('イチ')).toBe('ichi');
    expect(hiraganaToRomaji('みっ.つ')).toBe('mittsu');
    expect(hiraganaToRomaji('しゃしん')).toBe('shashin');
  });

  it('matches by kanji character, English meaning, hiragana, katakana, and romaji', () => {
    const ichi = SAMPLE_DECK[0];
    expect(matchesKanjiSearch(ichi, '一')).toBe(true);
    expect(matchesKanjiSearch(ichi, 'one')).toBe(true);
    expect(matchesKanjiSearch(ichi, 'いち')).toBe(true);
    expect(matchesKanjiSearch(ichi, 'ヒト')).toBe(true);
    expect(matchesKanjiSearch(ichi, 'hitotsu')).toBe(true);
    expect(matchesKanjiSearch(ichi, 'ichi')).toBe(true);
    expect(matchesKanjiSearch(ichi, 'mountain')).toBe(false);
  });

  it('searches across all levels even when a level filter is active', () => {
    const progress: Record<string, KanjiProgressRecord> = {};
    // Level is N5, yet searching "kokoro" finds the N4 kanji
    const results = filterAndSortKanji(SAMPLE_DECK, progress, {
      query: 'kokoro',
      level: 'jlpt-n5',
      status: 'all',
      sortBy: 'learning-order',
    });

    expect(results.map((k) => k.id)).toEqual(['kokoro']);
  });
});

describe('libraryFilterSort levels and status', () => {
  it('derives only supported level options and labels user goal', () => {
    const options = getAvailableLevelOptions(SAMPLE_DECK, 'jlpt-n4');
    const values = options.map((o) => o.value);

    expect(values).toContain('all');
    expect(values).toContain('jlpt-n5');
    expect(values).toContain('jlpt-n4');
    expect(values).toContain('jlpt-n1');
    expect(values).toContain('secondary');
    // N3, N2, and Grade 3..6 are absent from SAMPLE_DECK so they must be hidden
    expect(values).not.toContain('jlpt-n3');
    expect(values).not.toContain('jlpt-n2');
    expect(values).not.toContain('grade-3');

    const n4Opt = options.find((o) => o.value === 'jlpt-n4');
    expect(n4Opt?.isUserGoal).toBe(true);
    expect(n4Opt?.label).toBe('JLPT N4 (your goal)');

    expect(getDefaultLevelFilter('jlpt-n4', options)).toBe('jlpt-n4');
    expect(getDefaultLevelFilter('jlpt-n3', options)).toBe('all');
  });

  it('filters by level when search is empty and filters by status', () => {
    const progress: Record<string, KanjiProgressRecord> = {
      ichi: makeProgress('ichi', { status: 'mastered' }),
      yama: makeProgress('yama', { status: 'learning' }),
    };

    const n5Learning = filterAndSortKanji(SAMPLE_DECK, progress, {
      query: '',
      level: 'jlpt-n5',
      status: 'learning',
      sortBy: 'learning-order',
    });
    expect(n5Learning.map((k) => k.id)).toEqual(['yama']);

    const allMastered = filterAndSortKanji(SAMPLE_DECK, progress, {
      query: '',
      level: 'all',
      status: 'mastered',
      sortBy: 'learning-order',
    });
    expect(allMastered.map((k) => k.id)).toEqual(['ichi']);

    const allNew = filterAndSortKanji(SAMPLE_DECK, progress, {
      query: '',
      level: 'all',
      status: 'new',
      sortBy: 'learning-order',
    });
    expect(allNew.map((k) => k.id)).toEqual(['kokoro', 'tetsu', 'mystery']);
  });

  it('filters down to Study List entries when studyListOnly is true', () => {
    const progress: Record<string, KanjiProgressRecord> = {
      yama: makeProgress('yama', { inStudyList: true }),
      tetsu: makeProgress('tetsu', { inStudyList: true }),
    };

    const listOnly = filterAndSortKanji(SAMPLE_DECK, progress, {
      query: '',
      level: 'all',
      status: 'all',
      sortBy: 'learning-order',
      studyListOnly: true,
    });

    expect(listOnly.map((k) => k.id)).toEqual(['yama', 'tetsu']);
  });
});

describe('libraryFilterSort sorting (unranked last)', () => {
  it('sorts by learning order with unranked items last', () => {
    const sorted = sortKanjiEntries(
      [SAMPLE_DECK[4], SAMPLE_DECK[2], SAMPLE_DECK[0]],
      {},
      'learning-order'
    );
    expect(sorted.map((k) => k.id)).toEqual(['ichi', 'kokoro', 'mystery']);
  });

  it('sorts by frequency ascending and places unranked kanji last', () => {
    const sorted = sortKanjiEntries(
      [SAMPLE_DECK[3], SAMPLE_DECK[2], SAMPLE_DECK[0], SAMPLE_DECK[4], SAMPLE_DECK[1]],
      {},
      'frequency'
    );
    expect(sorted.map((k) => k.id)).toEqual([
      'ichi',
      'yama',
      'kokoro',
      'tetsu',
      'mystery',
    ]);
  });

  it('sorts by stroke count ascending and places unranked/zero-stroke kanji last', () => {
    const sorted = sortKanjiEntries(
      [SAMPLE_DECK[4], SAMPLE_DECK[3], SAMPLE_DECK[1], SAMPLE_DECK[0]],
      {},
      'stroke-count'
    );
    expect(sorted.map((k) => k.id)).toEqual(['ichi', 'yama', 'tetsu', 'mystery']);
  });

  it('sorts by recently updated descending and places never-updated kanji last', () => {
    const progress: Record<string, KanjiProgressRecord> = {
      yama: makeProgress('yama', {
        status: 'learning',
        lastReviewedAt: '2026-12-10T10:00:00.000Z',
      }),
      tetsu: makeProgress('tetsu', {
        status: 'mastered',
        lastReviewedAt: '2026-12-15T12:00:00.000Z',
      }),
    };

    const sorted = sortKanjiEntries(SAMPLE_DECK, progress, 'recently-updated');
    expect(sorted.map((k) => k.id)).toEqual([
      'tetsu',
      'yama',
      'ichi',
      'kokoro',
      'mystery',
    ]);
  });
});
