import type { RadicalEntry } from '@/domain/entities/kanji';
import type { RadicalRepository } from '@/application/ports/repositories/RadicalRepository';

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
  radicalsDataUrl: string = DEFAULT_RADICALS_DATA_URL
): Promise<void> {
  if ((await radicalRepository.count()) > 0) {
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
}
