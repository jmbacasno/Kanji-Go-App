import { toRomaji } from 'wanakana';
import type { KanjiWord } from '../../src/domain/entities/kanji.ts';

interface JmdictKanjiForm {
  common?: boolean;
  text: string;
  tags?: string[];
}

interface JmdictKanaForm {
  common?: boolean;
  text: string;
  appliesToKanji?: string[];
}

interface JmdictGloss {
  lang?: string;
  text: string;
}

interface JmdictSense {
  partOfSpeech?: string[];
  appliesToKanji?: string[];
  appliesToKana?: string[];
  misc?: string[];
  gloss?: JmdictGloss[];
}

interface JmdictEntry {
  id: string;
  kanji?: JmdictKanjiForm[];
  kana?: JmdictKanaForm[];
  sense?: JmdictSense[];
}

export interface RawJmdict {
  words?: JmdictEntry[];
}

interface IndexedMatch {
  entry: JmdictEntry;
  kanjiForm: JmdictKanjiForm;
}

export type JmdictCommonIndex = Map<string, IndexedMatch[]>;

const SKIP_KANJI_TAGS = new Set(['rK', 'oK', 'ik', 'sK', 'iK']);
const NOISY_MISC_TAGS = new Set([
  'uk', 'arch', 'obs', 'rare', 'ateji', 'proverb',
  'id', 'col', 'sl', 'derog', 'vulg', 'abbr',
]);
const CORE_POS = new Set(['n', 'v1', 'adj-i', 'adj-na', 'adv', 'vs']);
const LOW_PRIORITY_POS = new Set(['exp', 'int', 'prt']);
const LENGTH_SCORE = [0, 20, 24, 16, 8];
const PURE_KATAKANA_RE = /^[\u30a0-\u30ffー]+$/;

function isApplicable(list: string[] | undefined, value: string): boolean {
  return (
    !Array.isArray(list) ||
    list.length === 0 ||
    list.includes('*') ||
    list.includes(value)
  );
}

function pickBestKana(entry: JmdictEntry, kanjiText: string): JmdictKanaForm | null {
  const candidates = (entry.kana ?? []).filter((k) =>
    isApplicable(k.appliesToKanji, kanjiText)
  );
  if (candidates.length === 0) return entry.kana?.[0] ?? null;

  return candidates.sort((a, b) => {
    if (Boolean(a.common) !== Boolean(b.common)) return b.common ? 1 : -1;
    return (
      Number(PURE_KATAKANA_RE.test(a.text ?? '')) -
      Number(PURE_KATAKANA_RE.test(b.text ?? ''))
    );
  })[0];
}

function pickBestSense(
  entry: JmdictEntry,
  kanjiText: string,
  kanaText: string
): JmdictSense | null {
  const senses = entry.sense ?? [];
  return (
    senses.find(
      (s) =>
        isApplicable(s.appliesToKanji, kanjiText) &&
        isApplicable(s.appliesToKana, kanaText)
    ) ??
    senses[0] ??
    null
  );
}

function scoreCandidate(
  kanjiForm: JmdictKanjiForm,
  kanaForm: JmdictKanaForm,
  sense: JmdictSense
): number {
  const charLen = [...kanjiForm.text].length;
  const pos = sense.partOfSpeech ?? [];

  let score =
    charLen < LENGTH_SCORE.length ? LENGTH_SCORE[charLen] : -(charLen - 4) * 6;
  if (kanaForm.common) score += 20;
  if (kanaForm.text && !PURE_KATAKANA_RE.test(kanaForm.text)) score += 10;
  if ((kanjiForm.tags ?? []).includes('ateji')) score -= 30;
  for (const tag of sense.misc ?? []) {
    if (NOISY_MISC_TAGS.has(tag)) score -= 25;
  }

  if (pos.some((p) => CORE_POS.has(p) || p.startsWith('v5'))) score += 10;
  else if (pos.some((p) => LOW_PRIORITY_POS.has(p))) score -= 10;

  return score;
}

export function buildJmdictCommonIndex(jmdict: RawJmdict): JmdictCommonIndex {
  const byChar: JmdictCommonIndex = new Map();
  for (const entry of jmdict.words ?? []) {
    const commonForms = (entry.kanji ?? []).filter(
      (k) =>
        k.common === true &&
        k.text &&
        !(k.tags ?? []).some((tag) => SKIP_KANJI_TAGS.has(tag))
    );
    const seenChars = new Set<string>();
    for (const kanjiForm of commonForms) {
      for (const ch of kanjiForm.text) {
        if (seenChars.has(ch)) continue;
        seenChars.add(ch);
        let list = byChar.get(ch);
        if (!list) {
          list = [];
          byChar.set(ch, list);
        }
        list.push({ entry, kanjiForm });
      }
    }
  }
  return byChar;
}

export function findJmdictFallbackWords(
  character: string,
  jmdictIndex: JmdictCommonIndex,
  limit: number
): KanjiWord[] {
  const candidates: {
    score: number;
    length: number;
    id: string;
    word: string;
    reading: string;
    partOfSpeech: string[];
    meanings: string[];
  }[] = [];

  for (const { entry, kanjiForm } of jmdictIndex.get(character) ?? []) {
    const kanaForm = pickBestKana(entry, kanjiForm.text);
    const sense = pickBestSense(entry, kanjiForm.text, kanaForm?.text ?? '');
    if (!kanaForm?.text || !sense) continue;

    const meanings = (sense.gloss ?? [])
      .filter((g) => !g.lang || g.lang === 'eng')
      .map((g) => g.text)
      .filter((t) => typeof t === 'string' && t.trim() !== '')
      .slice(0, 3);
    if (meanings.length === 0) continue;

    candidates.push({
      score: scoreCandidate(kanjiForm, kanaForm, sense),
      length: [...kanjiForm.text].length,
      id: entry.id,
      word: kanjiForm.text,
      reading: kanaForm.text,
      partOfSpeech: Array.isArray(sense.partOfSpeech)
        ? sense.partOfSpeech.filter((p) => typeof p === 'string')
        : [],
      meanings,
    });
  }

  candidates.sort((a, b) => b.score - a.score || a.length - b.length);

  const results: KanjiWord[] = [];
  const seenWords = new Set<string>();
  const seenIds = new Set<string>();
  for (const item of candidates) {
    if (results.length >= limit) break;
    if (seenWords.has(item.word) || seenIds.has(item.id)) continue;
    seenWords.add(item.word);
    seenIds.add(item.id);
    results.push({
      word: item.word,
      jmdictId: Number(item.id) || null,
      jlptLevel: null,
      reading: item.reading,
      romaji: toRomaji(item.reading),
      partOfSpeech: item.partOfSpeech,
      meanings: item.meanings,
    });
  }
  return results;
}
