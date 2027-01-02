import { toHiragana, toRomaji } from 'wanakana';
import type { KanjiEntry } from '@/domain/entities/kanji';

function normalizeToKana(text: string): string {
  return toHiragana(text, { passRomaji: true })
    .replace(/[.\-\s]/g, '')
    .toLowerCase();
}

function normalizeRomaji(text: string): string {
  return text.toLowerCase().replace(/[.\-\s]/g, '');
}

/**
 * Matches a kanji against a user's search text by character, English meaning,
 * hiragana/katakana reading, or romaji reading.
 */
export function matchesKanjiSearch(kanji: KanjiEntry, rawQuery: string): boolean {
  const query = rawQuery.trim();
  if (!query) return true;

  if (kanji.character.includes(query)) {
    return true;
  }

  const lowerQuery = query.toLowerCase();
  if (kanji.meanings.some((meaning) => meaning.toLowerCase().includes(lowerQuery))) {
    return true;
  }

  const kanaQuery = normalizeToKana(query);
  const romajiQuery = normalizeRomaji(query);
  const readings = [...kanji.onyomi, ...kanji.kunyomi];

  for (const reading of readings) {
    const kana = normalizeToKana(reading);
    if (kana.includes(kanaQuery)) {
      return true;
    }

    const romaji = toRomaji(kana).toLowerCase();
    if (romaji.includes(romajiQuery)) {
      return true;
    }
  }

  return false;
}
