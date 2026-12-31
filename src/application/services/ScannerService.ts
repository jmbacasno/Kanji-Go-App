import type { JlptLevel, KanjiEntry } from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import {
  extractUniqueKanjiChars,
  getKanjiRecord,
  isKanjiChar,
} from '@/domain/services/kanjiEngine';

export type ScannerTextSegment =
  | { kind: 'text'; value: string }
  | { kind: 'kanji'; value: string };

export function tokenizeScannerText(text: string): ScannerTextSegment[] {
  const segments: ScannerTextSegment[] = [];
  let buffer = '';

  for (const ch of Array.from(text)) {
    if (isKanjiChar(ch)) {
      if (buffer.length > 0) {
        segments.push({ kind: 'text', value: buffer });
        buffer = '';
      }
      segments.push({ kind: 'kanji', value: ch });
    } else {
      buffer += ch;
    }
  }
  if (buffer.length > 0) {
    segments.push({ kind: 'text', value: buffer });
  }
  return segments;
}

export type ScannerJlptKey = JlptLevel | 'none';

export interface ScannerCharInfo {
  character: string;
  inLibrary: boolean;
  jlptLevel: ScannerJlptKey;
  status: MasteryStatus | null;
  primaryMeaning?: string;
}

export interface ScannerUnknownItem {
  kanji: KanjiEntry;
  status: MasteryStatus;
}

export interface ScannerAnalysisResult {
  uniqueChars: string[];
  inLibraryCount: number;
  outsideLibrary: string[];
  masteredEntries: KanjiEntry[];
  unknownItems: ScannerUnknownItem[];
  notInStudyListCharacters: string[];
  knownPct: number;
  deckSize: number;
  jlptCounts: Record<ScannerJlptKey, number>;
  charMap: Record<string, ScannerCharInfo>;
}

export class ScannerService {
  constructor(private readonly uow: UnitOfWork) {}

  async analyzeText(inputText: string): Promise<ScannerAnalysisResult> {
    const [kanjiList, progress] = await Promise.all([
      this.uow.kanji.getAll(),
      this.uow.progress.getAll(),
    ]);

    const byCharacter = new Map<string, KanjiEntry>();
    for (const entry of kanjiList) {
      byCharacter.set(entry.character, entry);
    }

    const uniqueChars = extractUniqueKanjiChars(inputText);
    const inLibrary: KanjiEntry[] = [];
    const outsideLibrary: string[] = [];
    const jlptCounts: Record<ScannerJlptKey, number> = {
      N5: 0,
      N4: 0,
      N3: 0,
      N2: 0,
      N1: 0,
      none: 0,
    };
    const charMap: Record<string, ScannerCharInfo> = {};

    for (const ch of uniqueChars) {
      const entry = byCharacter.get(ch);
      if (entry) {
        inLibrary.push(entry);
        const rec = getKanjiRecord(progress, entry.character);
        const jlptKey: ScannerJlptKey = entry.jlptLevel ?? 'none';
        jlptCounts[jlptKey] += 1;
        charMap[ch] = {
          character: ch,
          inLibrary: true,
          jlptLevel: jlptKey,
          status: rec.status,
          primaryMeaning: entry.meanings[0],
        };
      } else {
        outsideLibrary.push(ch);
        jlptCounts.none += 1;
        charMap[ch] = {
          character: ch,
          inLibrary: false,
          jlptLevel: 'none',
          status: null,
        };
      }
    }

    const masteredEntries: KanjiEntry[] = [];
    const unknownItems: ScannerUnknownItem[] = [];
    const notInStudyListCharacters: string[] = [];

    for (const entry of inLibrary) {
      const rec = getKanjiRecord(progress, entry.character);
      if (rec.status === 'mastered') {
        masteredEntries.push(entry);
      } else {
        unknownItems.push({ kanji: entry, status: rec.status });
        if (!rec.inStudyList) {
          notInStudyListCharacters.push(entry.character);
        }
      }
    }

    const knownPct =
      uniqueChars.length > 0
        ? Math.round((masteredEntries.length / uniqueChars.length) * 100)
        : 0;

    return {
      uniqueChars,
      inLibraryCount: inLibrary.length,
      outsideLibrary,
      masteredEntries,
      unknownItems,
      notInStudyListCharacters,
      knownPct,
      deckSize: kanjiList.length,
      jlptCounts,
      charMap,
    };
  }
}
