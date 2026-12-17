import joyoKanjiData from '@/data/joyoKanji.json';
import type { JlptLevel, KanjiEntry } from '@/types/kanji';

type RawJsonKanji = Omit<KanjiEntry, 'unicode'>;

export const JOYO_KANJI_LIST: KanjiEntry[] = (joyoKanjiData as RawJsonKanji[]).map(
  (item, idx) => ({
    ...item,
    learningOrder: item.learningOrder ?? idx + 1,
    unicode: (item.character.codePointAt(0) ?? 0).toString(16).padStart(5, '0'),
  })
);

export const KANJI_BY_CHARACTER: Record<string, KanjiEntry> = Object.fromEntries(
  JOYO_KANJI_LIST.map((entry) => [entry.character, entry])
);

export const JLPT_LEVELS: readonly JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
