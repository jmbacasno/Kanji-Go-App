import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ComponentEntry,
  JlptLevel,
  KanjiEntry,
  KanjiWord,
  RadicalEntry,
} from '../src/domain/entities/kanji.ts';
import { parseStringArray, readJson, toUnicodeHex, writeJson } from './lib/io.ts';
import {
  buildJmdictCommonIndex,
  findJmdictFallbackWords,
  type JmdictCommonIndex,
  type RawJmdict,
} from './lib/jmdict-fallback.ts';
import {
  buildVocabIndexes,
  findOpenJlptFallbackWords,
  type RawOpenJlptVocabRow,
  type VocabIndexes,
} from './lib/open-jlpt-vocab.ts';

interface RawOpenJlptKanjiRow {
  character: string;
  level: JlptLevel;
  grade: number;
  strokes: number;
  freq?: number | null;
  radical: string;
  radical_number: number;
  onyomi?: string | string[];
  kunyomi?: string | string[];
  nanori?: string | string[];
  meanings?: string | string[];
  words?: string | string[];
}

interface RawKradfile {
  kanji?: Record<string, string[]>;
}

interface RawRadicalRow {
  radical: string;
  radicalNumber: number;
  strokeCount: number;
  meanings?: string | string[];
  variants?: string | string[];
}

interface RawComponentRow {
  component: string;
  componentNumber: number;
  display: string;
  radicalNumber?: number | null;
  strokeCount: number;
  meanings?: string | string[];
}

type WordSource = 'curated' | 'openjlpt' | 'jmdict' | 'none';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const INPUT_DIR = path.join(__dirname, 'data');
const OUTPUT_DIR = path.resolve(__dirname, '..', 'public', 'data');

const MAX_FALLBACK_WORDS = 3;

// Standard equivalents for the 2 Joyo variants missing from jmdict-simplified-kradfile.json
const KRADFILE_VARIANT_FALLBACKS: Record<string, string> = {
  剝: '剥', // U+525D -> U+5265
  '𠮟': '叱', // U+20B9F -> U+53F1
};

function resolveWords(
  character: string,
  wordKeys: string[],
  vocabIndexes: VocabIndexes,
  jmdictIndex: JmdictCommonIndex
): { words: KanjiWord[]; source: WordSource; missingWordRefs: number } {
  const seen = new Set<string>();
  const curated: KanjiWord[] = [];
  let missingWordRefs = 0;

  for (const key of wordKeys) {
    if (seen.has(key)) continue;
    const match = vocabIndexes.byWord.get(key);
    if (match) {
      seen.add(key);
      curated.push(match);
    } else {
      missingWordRefs += 1;
    }
  }
  if (curated.length > 0) {
    return { words: curated, source: 'curated', missingWordRefs };
  }

  const openJlpt = findOpenJlptFallbackWords(
    character,
    vocabIndexes,
    MAX_FALLBACK_WORDS
  );
  if (openJlpt.length > 0) {
    return { words: openJlpt, source: 'openjlpt', missingWordRefs };
  }

  const jmdict = findJmdictFallbackWords(
    character,
    jmdictIndex,
    MAX_FALLBACK_WORDS
  );
  if (jmdict.length > 0) {
    return { words: jmdict, source: 'jmdict', missingWordRefs };
  }

  return { words: [], source: 'none', missingWordRefs };
}

function generate(): void {
  const rawKanji = readJson<RawOpenJlptKanjiRow[]>(INPUT_DIR, 'openjlpt-kanji.json');
  const vocabIndexes = buildVocabIndexes(
    readJson<RawOpenJlptVocabRow[]>(INPUT_DIR, 'openjlpt-vocab.json')
  );
  const kradMap =
    readJson<RawKradfile>(INPUT_DIR, 'jmdict-simplified-kradfile.json').kanji ?? {};
  const jmdictIndex = buildJmdictCommonIndex(
    readJson<RawJmdict>(INPUT_DIR, 'jmdict-simplified-jmdict-eng-common.json')
  );
  const rawRadicals = readJson<RawRadicalRow[]>(INPUT_DIR, 'kangxi-radicals.json');
  const rawComponents = readJson<RawComponentRow[]>(
    INPUT_DIR,
    'kradfile-components.json'
  );

  const stats = {
    normalized: 0,
    openjlpt: 0,
    jmdict: 0,
    missingComponents: 0,
    missingWordRefs: 0,
  };

  const kanjiEntries: KanjiEntry[] = rawKanji.map((item) => {
    const fallbackChar = KRADFILE_VARIANT_FALLBACKS[item.character];
    const character = fallbackChar ?? item.character;
    if (fallbackChar) stats.normalized += 1;

    const components = Array.from(new Set(kradMap[character] ?? []));
    if (components.length === 0) stats.missingComponents += 1;

    const { words, source, missingWordRefs } = resolveWords(
      character,
      parseStringArray(item.words),
      vocabIndexes,
      jmdictIndex
    );
    stats.missingWordRefs += missingWordRefs;
    if (source === 'openjlpt' || source === 'jmdict') stats[source] += 1;

    return {
      character,
      unicode: toUnicodeHex(character),
      jlptLevel: item.level,
      grade: item.grade,
      strokeCount: item.strokes,
      frequency: typeof item.freq === 'number' ? item.freq : null,
      radical: item.radical,
      radicalNumber: item.radical_number,
      components,
      onyomi: parseStringArray(item.onyomi),
      kunyomi: parseStringArray(item.kunyomi),
      nanori: parseStringArray(item.nanori),
      meanings: parseStringArray(item.meanings),
      words,
    };
  });

  const radicalEntries: RadicalEntry[] = rawRadicals.map((item) => ({
    radical: item.radical,
    radicalNumber: item.radicalNumber,
    strokeCount: item.strokeCount,
    meanings: parseStringArray(item.meanings),
    variants: parseStringArray(item.variants),
  }));

  const componentEntries: ComponentEntry[] = rawComponents.map((item) => ({
    component: item.component,
    componentNumber: item.componentNumber,
    display: item.display,
    radicalNumber:
      typeof item.radicalNumber === 'number' ? item.radicalNumber : null,
    strokeCount: item.strokeCount,
    meanings: parseStringArray(item.meanings),
  }));

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  writeJson(OUTPUT_DIR, 'kanji.json', kanjiEntries);
  writeJson(OUTPUT_DIR, 'radicals.json', radicalEntries);
  writeJson(OUTPUT_DIR, 'components.json', componentEntries);

  console.log(
    `Generated public/data JSONs:\n` +
      `  kanji.json:      ${kanjiEntries.length} kanji (${stats.normalized} normalized, ${stats.openjlpt} openjlpt fallback, ${stats.jmdict} jmdict fallback, ${stats.missingComponents} missing components, ${stats.missingWordRefs} unmatched word refs)\n` +
      `  radicals.json:   ${radicalEntries.length} radicals\n` +
      `  components.json: ${componentEntries.length} components`
  );
}

generate();
