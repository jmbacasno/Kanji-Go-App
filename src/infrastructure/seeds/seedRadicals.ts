import type { RadicalEntry } from '@/domain/entities/kanji';
import type { RadicalRepository } from '@/domain/repositories/RadicalRepository';
import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';
import {
  readSeedState,
  writeSeedState,
} from '@/infrastructure/seeds/seedState';

const RADICALS_SEED_VERSION = 1;
const DEFAULT_RADICALS_DATA_URL = '/data/radicals.json';

interface RawRadicalRow {
  radical: string;
  radical_number: number;
  strokes: number;
  meanings: string[];
  variants: string[];
}

export async function seedRadicals(
  radicalRepository: RadicalRepository,
  db: DexieClient,
  radicalsDataUrl: string = DEFAULT_RADICALS_DATA_URL
): Promise<void> {
  const [existingCount, seedState] = await Promise.all([
    radicalRepository.count(),
    readSeedState(db),
  ]);

  if (existingCount > 0 && seedState.radicalsVersion === RADICALS_SEED_VERSION) {
    return;
  }

  const res = await fetch(radicalsDataUrl);
  if (!res.ok) {
    throw new Error(`Failed to seed radicals dataset (${res.status})`);
  }

  const rawRadicals = (await res.json()) as RawRadicalRow[];
  const entries: RadicalEntry[] = rawRadicals.map((item) => ({
    radical: item.radical,
    radicalNumber: item.radical_number,
    strokes: item.strokes,
    meanings: Array.isArray(item.meanings) ? item.meanings : [],
    variants: Array.isArray(item.variants) ? item.variants : [],
  }));

  await radicalRepository.clear();
  await radicalRepository.saveMany(entries);
  await writeSeedState(db, { radicalsVersion: RADICALS_SEED_VERSION });
}
