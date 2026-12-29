import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiRepository } from '@/application/ports/repositories/KanjiRepository';

const DEFAULT_KANJI_DATA_URL = '/data/kanji.json';

function hasCurrentKanjiSchema(entry: KanjiEntry | undefined): boolean {
  if (!entry) return false;
  if (
    typeof entry.strokeCount !== 'number' ||
    typeof entry.radicalNumber !== 'number' ||
    !Array.isArray(entry.components) ||
    !Array.isArray(entry.words)
  ) {
    return false;
  }
  const firstWord = entry.words[0];
  if (firstWord && !('partOfSpeech' in firstWord && 'jlptLevel' in firstWord)) {
    return false;
  }
  return true;
}

const OBSOLETE_VARIANT_CHARS = new Set(['剝', '𠮟']);

function hasCurrentKanjiData(entries: KanjiEntry[]): boolean {
  if (!hasCurrentKanjiSchema(entries[0])) {
    return false;
  }
  if (entries.some((entry) => OBSOLETE_VARIANT_CHARS.has(entry.character))) {
    return false;
  }
  const jmdictSentinel = entries.find((entry) => entry.character === '翌');
  return Boolean(jmdictSentinel && jmdictSentinel.words.length > 0);
}

export async function seedKanji(
  kanjiRepository: KanjiRepository,
  kanjiDataUrl: string = DEFAULT_KANJI_DATA_URL
): Promise<void> {
  if ((await kanjiRepository.count()) > 0) {
    const existing = await kanjiRepository.getAll();
    if (hasCurrentKanjiData(existing)) {
      return;
    }
  }

  const kanjiRes = await fetch(kanjiDataUrl);
  if (!kanjiRes.ok) {
    throw new Error(`Failed to seed kanji dataset (${kanjiRes.status})`);
  }

  const entries = (await kanjiRes.json()) as KanjiEntry[];

  await kanjiRepository.clear();
  await kanjiRepository.saveMany(entries);
}
