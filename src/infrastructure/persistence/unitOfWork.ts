import type { UnitOfWork } from '@/application/ports/repositories/UnitOfWork';
import {
  dexieClient,
  type DexieClient,
} from '@/infrastructure/persistence/dexie/DexieClient';
import { IndexedDbComponentRepository } from '@/infrastructure/persistence/dexie/IndexedDbComponentRepository';
import { IndexedDbKanjiRepository } from '@/infrastructure/persistence/dexie/IndexedDbKanjiRepository';
import { IndexedDbProgressRepository } from '@/infrastructure/persistence/dexie/IndexedDbProgressRepository';
import { IndexedDbQuizHistoryRepository } from '@/infrastructure/persistence/dexie/IndexedDbQuizHistoryRepository';
import { IndexedDbRadicalRepository } from '@/infrastructure/persistence/dexie/IndexedDbRadicalRepository';
import { IndexedDbReviewLogRepository } from '@/infrastructure/persistence/dexie/IndexedDbReviewLogRepository';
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
    quizHistory: new IndexedDbQuizHistoryRepository(db),
    reviewLogs: new IndexedDbReviewLogRepository(db),
    strokeCache: new IndexedDbStrokeCacheRepository(db),
    user: new IndexedDbUserRepository(db),
    transaction: <T>(work: () => Promise<T>): Promise<T> =>
      db.transaction(
        'rw',
        [db.user, db.kanjiProgress, db.quizHistory, db.reviewLogs],
        work
      ),
  };
}
