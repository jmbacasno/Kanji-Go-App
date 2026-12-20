import type { KanjiEntry } from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import {
  extractUniqueKanjiChars,
  getKanjiRecord,
} from '@/domain/services/kanjiEngine';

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
  notInStudyListIds: string[];
  knownPct: number;
  deckSize: number;
}

export class ScannerUseCases {
  constructor(
    private readonly kanjiRepo: KanjiRepository,
    private readonly progressRepo: ProgressRepository
  ) {}

  async analyzeText(inputText: string): Promise<ScannerAnalysisResult> {
    const [kanjiList, progress] = await Promise.all([
      this.kanjiRepo.getAll(),
      this.progressRepo.getAll(),
    ]);

    const byCharacter = new Map<string, KanjiEntry>();
    for (const entry of kanjiList) {
      byCharacter.set(entry.character, entry);
    }

    const uniqueChars = extractUniqueKanjiChars(inputText);
    const inLibrary: KanjiEntry[] = [];
    const outsideLibrary: string[] = [];

    for (const ch of uniqueChars) {
      const entry = byCharacter.get(ch);
      if (entry) {
        inLibrary.push(entry);
      } else {
        outsideLibrary.push(ch);
      }
    }

    const masteredEntries: KanjiEntry[] = [];
    const unknownItems: ScannerUnknownItem[] = [];
    const notInStudyListIds: string[] = [];

    for (const entry of inLibrary) {
      const rec = getKanjiRecord(progress, entry.id);
      if (rec.status === 'mastered') {
        masteredEntries.push(entry);
      } else {
        unknownItems.push({ kanji: entry, status: rec.status });
        if (!rec.inStudyList) {
          notInStudyListIds.push(entry.id);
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
      notInStudyListIds,
      knownPct,
      deckSize: kanjiList.length,
    };
  }
}
