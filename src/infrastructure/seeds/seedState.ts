import type { LocalStorageClient } from '@/infrastructure/clients/LocalStorageClient';

export const SEED_STATE_KEY = 'kanji-go-seed-state';

export interface SeedState {
  kanjiVersion?: number;
  strokeVersion?: number;
}

export function readSeedState(client: LocalStorageClient): SeedState {
  return client.getJson<SeedState>(SEED_STATE_KEY) ?? {};
}

export function writeSeedState(
  client: LocalStorageClient,
  patch: Partial<SeedState>
): void {
  const current = readSeedState(client);
  client.setJson<SeedState>(SEED_STATE_KEY, {
    ...current,
    ...patch,
  });
}
