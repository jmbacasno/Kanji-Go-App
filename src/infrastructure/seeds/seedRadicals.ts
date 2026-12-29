import type { RadicalEntry } from '@/domain/entities/kanji';
import type { RadicalRepository } from '@/application/ports/repositories/RadicalRepository';

const DEFAULT_RADICALS_DATA_URL = '/data/radicals.json';

function hasCurrentRadicalSchema(entry: RadicalEntry | undefined): boolean {
  return Boolean(
    entry &&
      typeof entry.strokeCount === 'number' &&
      typeof entry.radicalNumber === 'number'
  );
}

export async function seedRadicals(
  radicalRepository: RadicalRepository,
  radicalsDataUrl: string = DEFAULT_RADICALS_DATA_URL
): Promise<void> {
  if ((await radicalRepository.count()) > 0) {
    const existing = await radicalRepository.getAll();
    if (hasCurrentRadicalSchema(existing[0])) {
      return;
    }
  }

  const res = await fetch(radicalsDataUrl);
  if (!res.ok) {
    throw new Error(`Failed to seed radicals dataset (${res.status})`);
  }

  const entries = (await res.json()) as RadicalEntry[];

  await radicalRepository.clear();
  await radicalRepository.saveMany(entries);
}
