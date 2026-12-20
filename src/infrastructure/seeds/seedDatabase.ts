import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { StrokeCacheRepository } from '@/domain/repositories/StrokeCacheRepository';
import type { LocalStorageClient } from '@/infrastructure/clients/LocalStorageClient';
import { seedKanji } from '@/infrastructure/seeds/seedKanji';
import { seedStrokeCache } from '@/infrastructure/seeds/seedStrokeCache';

export async function seedDatabase(deps: {
  kanjiRepository: KanjiRepository;
  strokeCacheRepository: StrokeCacheRepository;
  storageClient: LocalStorageClient;
}): Promise<void> {
  await Promise.all([
    seedKanji(deps.kanjiRepository, deps.storageClient),
    seedStrokeCache(deps.strokeCacheRepository, deps.storageClient),
  ]);
}
