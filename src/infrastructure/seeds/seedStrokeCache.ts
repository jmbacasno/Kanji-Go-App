import type {
  KanjiStrokeData,
  StrokeCacheRecord,
} from '@/domain/entities/stroke';
import type { StrokeCacheRepository } from '@/domain/repositories/StrokeCacheRepository';
import type { LocalStorageClient } from '@/infrastructure/clients/LocalStorageClient';
import {
  readSeedState,
  writeSeedState,
} from '@/infrastructure/seeds/seedState';

const STROKE_SEED_VERSION = 1;
const DEFAULT_STROKES_DATA_URL = '/data/kanjivgStrokes.json';

export async function seedStrokeCache(
  strokeCacheRepository: StrokeCacheRepository,
  storageClient: LocalStorageClient,
  dataUrl: string = DEFAULT_STROKES_DATA_URL
): Promise<void> {
  const seedState = readSeedState(storageClient);
  if (seedState.strokeVersion === STROKE_SEED_VERSION) {
    return;
  }

  try {
    const res = await fetch(dataUrl);
    if (!res.ok) return;

    const rawMap = (await res.json()) as Record<string, KanjiStrokeData>;
    const cachedAt = new Date().toISOString();
    const records: StrokeCacheRecord[] = Object.values(rawMap)
      .filter((entry) => Boolean(entry?.code) && entry.paths.length > 0)
      .map((entry) => ({
        code: entry.code,
        paths: entry.paths,
        nums: entry.nums,
        cachedAt,
      }));

    if (records.length > 0) {
      await strokeCacheRepository.saveMany(records);
    }
    writeSeedState(storageClient, { strokeVersion: STROKE_SEED_VERSION });
  } catch {
    // Fallback stroke pre-seeding is best-effort; CDN still serves strokes on demand.
  }
}
