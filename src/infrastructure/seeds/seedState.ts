import type { DexieClient } from '@/infrastructure/persistence/dexie/DexieClient';

export const SEED_STATE_KEY = 'seedState';

export interface SeedState {
  kanjiVersion?: number;
  radicalsVersion?: number;
  componentsVersion?: number;
}

export async function readSeedState(db: DexieClient): Promise<SeedState> {
  const row = await db.meta.get(SEED_STATE_KEY);
  return (row?.value as SeedState | undefined) ?? {};
}

export async function writeSeedState(
  db: DexieClient,
  patch: Partial<SeedState>
): Promise<void> {
  const current = await readSeedState(db);
  await db.meta.put({
    key: SEED_STATE_KEY,
    value: {
      ...current,
      ...patch,
    },
  });
}
