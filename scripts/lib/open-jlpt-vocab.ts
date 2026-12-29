import type { JlptLevel, KanjiWord } from '../../src/domain/entities/kanji.ts';
import { addToCharMap, parseStringArray } from './io.ts';

export interface RawOpenJlptVocabRow {
  word?: string;
  jmdict_id?: number | null;
  level: JlptLevel;
  reading?: string;
  romaji?: string;
  pos?: string | string[];
  meanings?: string | string[];
  other_forms?: string | string[];
}

export interface OtherFormMatch {
  entry: KanjiWord;
  form: string;
}

export interface VocabIndexes {
  byWord: Map<string, KanjiWord>;
  byDirectChar: Map<string, KanjiWord[]>;
  byOtherFormChar: Map<string, OtherFormMatch[]>;
}

export function buildVocabIndexes(rawVocab: RawOpenJlptVocabRow[]): VocabIndexes {
  const byWord = new Map<string, KanjiWord>();
  const byDirectChar = new Map<string, KanjiWord[]>();
  const byOtherFormChar = new Map<string, OtherFormMatch[]>();

  for (const row of rawVocab) {
    if (!row.word || byWord.has(row.word)) continue;

    const entry: KanjiWord = {
      word: row.word,
      jmdictId: typeof row.jmdict_id === 'number' ? row.jmdict_id : null,
      jlptLevel: row.level,
      reading: row.reading ?? '',
      romaji: row.romaji ?? '',
      partOfSpeech: parseStringArray(row.pos),
      meanings: parseStringArray(row.meanings),
    };

    byWord.set(row.word, entry);
    addToCharMap(byDirectChar, row.word, entry);

    const firstFormByChar = new Map<string, string>();
    for (const form of parseStringArray(row.other_forms)) {
      for (const ch of form) {
        if (!firstFormByChar.has(ch)) firstFormByChar.set(ch, form);
      }
    }
    for (const [ch, form] of firstFormByChar) {
      let list = byOtherFormChar.get(ch);
      if (!list) {
        list = [];
        byOtherFormChar.set(ch, list);
      }
      list.push({ entry, form });
    }
  }

  return { byWord, byDirectChar, byOtherFormChar };
}

export function findOpenJlptFallbackWords(
  character: string,
  { byDirectChar, byOtherFormChar }: VocabIndexes,
  limit: number
): KanjiWord[] {
  const results: KanjiWord[] = [];
  const seen = new Set<string>();

  for (const entry of byDirectChar.get(character) ?? []) {
    if (results.length >= limit) return results;
    if (seen.has(entry.word)) continue;
    seen.add(entry.word);
    results.push(entry);
  }

  for (const { entry, form } of byOtherFormChar.get(character) ?? []) {
    if (results.length >= limit) return results;
    if (seen.has(entry.word) || seen.has(form)) continue;
    seen.add(entry.word);
    seen.add(form);
    results.push({ ...entry, word: form });
  }

  return results;
}
