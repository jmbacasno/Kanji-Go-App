import {
  DEFAULT_USER_SETTINGS,
  type UserSettingsRecord,
} from '@/domain/entities/settings';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';

const SETTINGS_STORAGE_KEY = 'kanji-go-settings';
const LEGACY_ZUSTAND_KEY = 'kanji-go-onboarding';

export class LocalStorageSettingsRepository implements SettingsRepository {
  async get(): Promise<UserSettingsRecord> {
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<UserSettingsRecord>;
        return {
          ...DEFAULT_USER_SETTINGS,
          ...parsed,
          key: 'user_settings',
        };
      }

      // One-time migration from legacy Zustand persist key if present
      const legacyRaw = window.localStorage.getItem(LEGACY_ZUSTAND_KEY);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as {
          state?: { settings?: Partial<UserSettingsRecord> };
        };
        if (parsed?.state?.settings) {
          const migrated: UserSettingsRecord = {
            ...DEFAULT_USER_SETTINGS,
            ...parsed.state.settings,
            key: 'user_settings',
          };
          window.localStorage.setItem(
            SETTINGS_STORAGE_KEY,
            JSON.stringify(migrated)
          );
          return migrated;
        }
      }
    } catch {
      // Ignore malformed localStorage entries and return defaults
    }

    return { ...DEFAULT_USER_SETTINGS };
  }

  async save(settings: UserSettingsRecord): Promise<void> {
    const normalized: UserSettingsRecord = {
      ...DEFAULT_USER_SETTINGS,
      ...settings,
      key: 'user_settings',
    };
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  }

  async clear(): Promise<void> {
    window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_ZUSTAND_KEY);
  }
}
