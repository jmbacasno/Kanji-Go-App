import { DEFAULT_USER, type UserRecord } from '@/domain/entities/user';
import type { UserRepository } from '@/application/ports/repositories/UserRepository';
import { normalizeGoalType } from '@/domain/services/studyGoals';
import {
  SINGLETON_ROW_ID,
  type DexieClient,
} from '@/infrastructure/persistence/dexie/DexieClient';

export function normalizeUser(
  raw: Partial<UserRecord> | null | undefined
): UserRecord {
  return {
    displayName:
      typeof raw?.displayName === 'string'
        ? raw.displayName
        : DEFAULT_USER.displayName,
    onboardingCompletedAt:
      typeof raw?.onboardingCompletedAt === 'string' &&
      raw.onboardingCompletedAt.trim()
        ? raw.onboardingCompletedAt
        : null,
    lastBackupExportAt:
      typeof raw?.lastBackupExportAt === 'string' &&
      raw.lastBackupExportAt.trim()
        ? raw.lastBackupExportAt
        : null,
    goalType: normalizeGoalType(raw?.goalType ?? DEFAULT_USER.goalType),
    dailyReviewTarget:
      typeof raw?.dailyReviewTarget === 'number' &&
      Number.isFinite(raw.dailyReviewTarget) &&
      raw.dailyReviewTarget >= 1
        ? raw.dailyReviewTarget
        : DEFAULT_USER.dailyReviewTarget,
    theme:
      raw?.theme === 'light' || raw?.theme === 'dark'
        ? raw.theme
        : DEFAULT_USER.theme,
    soundEnabled:
      typeof raw?.soundEnabled === 'boolean'
        ? raw.soundEnabled
        : DEFAULT_USER.soundEnabled,
  };
}

export class IndexedDbUserRepository implements UserRepository {
  constructor(private readonly db: DexieClient) {}

  async get(): Promise<UserRecord> {
    const row = await this.db.user.get(SINGLETON_ROW_ID);
    if (!row) {
      return { ...DEFAULT_USER };
    }
    return normalizeUser(row);
  }

  async save(user: UserRecord): Promise<void> {
    await this.db.user.put({
      id: SINGLETON_ROW_ID,
      ...normalizeUser(user),
    });
  }

  async clear(): Promise<void> {
    await this.db.user.delete(SINGLETON_ROW_ID);
  }
}
