import { DEFAULT_SETTINGS, type Settings } from '@/domain/entities/settings';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import { normalizeGoalType } from '@/domain/services/studyGoals';
import {
  SINGLETON_ROW_ID,
  type DexieClient,
} from '@/infrastructure/persistence/dexie/DexieClient';

export function normalizeSettings(
  raw: Partial<Settings> | null | undefined
): Settings {
  return {
    goalType: normalizeGoalType(raw?.goalType ?? DEFAULT_SETTINGS.goalType),
    dailyReviewTarget:
      raw?.dailyReviewTarget ?? DEFAULT_SETTINGS.dailyReviewTarget,
    theme: raw?.theme ?? DEFAULT_SETTINGS.theme,
    soundEnabled: raw?.soundEnabled ?? DEFAULT_SETTINGS.soundEnabled,
  };
}

export class IndexedDbSettingsRepository implements SettingsRepository {
  constructor(private readonly db: DexieClient) {}

  async get(): Promise<Settings> {
    const row = await this.db.settings.get(SINGLETON_ROW_ID);
    if (!row) {
      return { ...DEFAULT_SETTINGS };
    }
    return normalizeSettings(row);
  }

  async save(settings: Settings): Promise<void> {
    await this.db.settings.put({
      id: SINGLETON_ROW_ID,
      ...normalizeSettings(settings),
    });
  }

  async clear(): Promise<void> {
    await this.db.settings.delete(SINGLETON_ROW_ID);
  }
}
