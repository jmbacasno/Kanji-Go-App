import { DEFAULT_USER, type UserRecord } from '@/domain/entities/user';
import type { UserRepository } from '@/domain/repositories/UserRepository';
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
    dateOfBirth:
      typeof raw?.dateOfBirth === 'string' && raw.dateOfBirth.trim()
        ? raw.dateOfBirth
        : null,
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
