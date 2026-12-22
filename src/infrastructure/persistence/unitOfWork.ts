import type { UnitOfWork } from '@/domain/repositories/UnitOfWork';
import {
  dexieClient,
  type DexieClient,
} from '@/infrastructure/persistence/dexie/DexieClient';
import { IndexedDbActivityRepository } from '@/infrastructure/persistence/dexie/IndexedDbActivityRepository';
import { IndexedDbComponentRepository } from '@/infrastructure/persistence/dexie/IndexedDbComponentRepository';
import { IndexedDbKanjiRepository } from '@/infrastructure/persistence/dexie/IndexedDbKanjiRepository';
import { IndexedDbProgressRepository } from '@/infrastructure/persistence/dexie/IndexedDbProgressRepository';
import { IndexedDbRadicalRepository } from '@/infrastructure/persistence/dexie/IndexedDbRadicalRepository';
import { IndexedDbSettingsRepository } from '@/infrastructure/persistence/dexie/IndexedDbSettingsRepository';
import { IndexedDbStrokeCacheRepository } from '@/infrastructure/persistence/dexie/IndexedDbStrokeCacheRepository';
import { IndexedDbUserRepository } from '@/infrastructure/persistence/dexie/IndexedDbUserRepository';

export function createUnitOfWork(
  db: DexieClient = dexieClient
): UnitOfWork {
  return {
    kanji: new IndexedDbKanjiRepository(db),
    radicals: new IndexedDbRadicalRepository(db),
    components: new IndexedDbComponentRepository(db),
    progress: new IndexedDbProgressRepository(db),
    activity: new IndexedDbActivityRepository(db),
    strokeCache: new IndexedDbStrokeCacheRepository(db),
    user: new IndexedDbUserRepository(db),
    settings: new IndexedDbSettingsRepository(db),
  };
}
