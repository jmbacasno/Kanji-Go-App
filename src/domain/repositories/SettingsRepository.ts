import type { Settings } from '@/domain/entities/settings';

export interface SettingsRepository {
  get(): Promise<Settings>;
  save(settings: Settings): Promise<void>;
  clear(): Promise<void>;
}
