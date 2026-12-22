import type { Settings, ThemePreference } from '@/domain/entities/settings';
import type { UnitOfWork } from '@/domain/repositories/UnitOfWork';

export type UpdateSettingsInput = Partial<
  Pick<Settings, 'goalType' | 'dailyReviewTarget' | 'theme' | 'soundEnabled'>
>;

export class SettingsService {
  constructor(private readonly uow: UnitOfWork) {}

  async get(): Promise<Settings> {
    return this.uow.settings.get();
  }

  async update(partial: UpdateSettingsInput): Promise<Settings> {
    const current = await this.uow.settings.get();
    const nextSettings: Settings = {
      ...current,
      ...partial,
      theme: (partial.theme ?? current.theme) as ThemePreference,
    };
    await this.uow.settings.save(nextSettings);
    return nextSettings;
  }
}
