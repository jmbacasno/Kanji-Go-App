import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { ComponentRepository } from '@/domain/repositories/ComponentRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { RadicalRepository } from '@/domain/repositories/RadicalRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import type { StrokeCacheRepository } from '@/domain/repositories/StrokeCacheRepository';
import type { UserRepository } from '@/domain/repositories/UserRepository';

export interface UnitOfWork {
  readonly kanji: KanjiRepository;
  readonly radicals: RadicalRepository;
  readonly components: ComponentRepository;
  readonly progress: ProgressRepository;
  readonly activity: ActivityRepository;
  readonly strokeCache: StrokeCacheRepository;
  readonly user: UserRepository;
  readonly settings: SettingsRepository;
}
