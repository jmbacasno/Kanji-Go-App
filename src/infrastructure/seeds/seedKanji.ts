import type { JlptLevel, KanjiEntry, KanjiWord } from '@/domain/entities/kanji';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';
import {
  readSeedState,
  writeSeedState,
} from '@/infrastructure/seeds/seedState';

const KANJI_SEED_VERSION = 2;
const DEFAULT_KANJI_DATA_URL = '/data/kanji.json';
const DEFAULT_WORDS_DATA_URL = '/data/words.json';

interface RawKanjiRow {
  character: string;
  level?: JlptLevel;
  strokes: number;
  grade: number;
  frequency?: number | null;
  radical: string;
  onyomi: string | string[];
  kunyomi: string | string[];
  nanori: string | string[];
  meanings: string | string[];
  words: string | string[];
}

interface RawWordRow {
  word: string;
  reading: string;
  romaji: string;
  meanings: string | string[];
}

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((item): item is string => typeof item === 'string');
      }
    } catch {
      return [];
    }
  }
  return [];
}

export async function seedKanji(
  kanjiRepository: KanjiRepository,
  db: DexieClient,
  kanjiDataUrl: string = DEFAULT_KANJI_DATA_URL,
  wordsDataUrl: string = DEFAULT_WORDS_DATA_URL
): Promise<void> {
  const [existingCount, seedState] = await Promise.all([
    kanjiRepository.count(),
    readSeedState(db),
  ]);

  if (existingCount > 0 && seedState.kanjiVersion === KANJI_SEED_VERSION) {
    return;
  }

  const [kanjiRes, wordsRes] = await Promise.all([
    fetch(kanjiDataUrl),
    fetch(wordsDataUrl),
  ]);

  if (!kanjiRes.ok) {
    throw new Error(`Failed to seed kanji dataset (${kanjiRes.status})`);
  }
  if (!wordsRes.ok) {
    throw new Error(`Failed to seed words dataset (${wordsRes.status})`);
  }

  const [rawKanji, rawWords] = await Promise.all([
    kanjiRes.json() as Promise<RawKanjiRow[]>,
    wordsRes.json() as Promise<RawWordRow[]>,
  ]);

  const wordMap = new Map<string, KanjiWord>();
  for (const row of rawWords) {
    if (!row.word || wordMap.has(row.word)) continue;
    wordMap.set(row.word, {
      word: row.word,
      reading: row.reading ?? '',
      romaji: row.romaji ?? '',
      meanings: parseStringArray(row.meanings),
    });
  }

  const entries: KanjiEntry[] = rawKanji.map((item) => {
    const seenWords = new Set<string>();
    const joinedWords: KanjiWord[] = [];
    for (const wordKey of parseStringArray(item.words)) {
      if (seenWords.has(wordKey)) continue;
      const match = wordMap.get(wordKey);
      if (match) {
        seenWords.add(wordKey);
        joinedWords.push(match);
      }
    }

    return {
      character: item.character,
      unicode: (item.character.codePointAt(0) ?? 0).toString(16).padStart(5, '0'),
      level: item.level,
      strokes: item.strokes,
      grade: item.grade,
      frequency: item.frequency ?? null,
      radical: item.radical,
      onyomi: parseStringArray(item.onyomi),
      kunyomi: parseStringArray(item.kunyomi),
      nanori: parseStringArray(item.nanori),
      meanings: parseStringArray(item.meanings),
      words: joinedWords,
    };
  });

  await kanjiRepository.clear();
  await kanjiRepository.saveMany(entries);
  await writeSeedState(db, { kanjiVersion: KANJI_SEED_VERSION });
}
