import type { UserSettingsRecord } from '@/domain/entities/settings';

export interface SettingsRepository {
  get(): Promise<UserSettingsRecord>;
  save(settings: UserSettingsRecord): Promise<void>;
  clear(): Promise<void>;
}
