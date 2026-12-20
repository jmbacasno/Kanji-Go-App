import {
  DEFAULT_USER_SETTINGS,
  type UserSettingsRecord,
} from '@/domain/entities/settings';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import type { LocalStorageClient } from '@/infrastructure/clients/LocalStorageClient';

const SETTINGS_STORAGE_KEY = 'kanji-go-settings';

export class LocalStorageSettingsRepository implements SettingsRepository {
  constructor(private readonly client: LocalStorageClient) {}

  async get(): Promise<UserSettingsRecord> {
    const stored = this.client.getJson<Partial<UserSettingsRecord>>(
      SETTINGS_STORAGE_KEY
    );
    if (!stored) {
      return { ...DEFAULT_USER_SETTINGS };
    }

    return {
      ...DEFAULT_USER_SETTINGS,
      ...stored,
      key: 'user_settings',
    };
  }

  async save(settings: UserSettingsRecord): Promise<void> {
    const normalized: UserSettingsRecord = {
      ...DEFAULT_USER_SETTINGS,
      ...settings,
      key: 'user_settings',
    };
    this.client.setJson(SETTINGS_STORAGE_KEY, normalized);
  }

  async clear(): Promise<void> {
    this.client.remove(SETTINGS_STORAGE_KEY);
  }
}
