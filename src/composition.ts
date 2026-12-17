import { BackupUseCases } from '@/application/usecases/BackupUseCases';
import { CompleteOnboardingUseCase } from '@/application/usecases/CompleteOnboardingUseCase';
import { MarkKanjiProgressUseCase } from '@/application/usecases/MarkKanjiProgressUseCase';
import { RecordQuizActivityUseCase } from '@/application/usecases/RecordQuizActivityUseCase';
import { SubmitReviewUseCase } from '@/application/usecases/SubmitReviewUseCase';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import type { StrokeRepository } from '@/domain/repositories/StrokeRepository';
import { IndexedDbActivityRepository } from '@/infrastructure/persistence/indexeddb/IndexedDbActivityRepository';
import { IndexedDbProgressRepository } from '@/infrastructure/persistence/indexeddb/IndexedDbProgressRepository';
import { kanjiDexieDb } from '@/infrastructure/persistence/indexeddb/KanjiDexieDb';
import { LocalStorageSettingsRepository } from '@/infrastructure/persistence/localstorage/LocalStorageSettingsRepository';
import { KanjiVgStrokeRepository } from '@/infrastructure/static/KanjiVgStrokeRepository';
import { StaticKanjiRepository } from '@/infrastructure/static/StaticKanjiRepository';

export interface AppServices {
  kanjiRepository: KanjiRepository;
  progressRepository: ProgressRepository;
  activityRepository: ActivityRepository;
  settingsRepository: SettingsRepository;
  strokeRepository: StrokeRepository;
  markKanjiProgress: MarkKanjiProgressUseCase;
  submitReview: SubmitReviewUseCase;
  completeOnboarding: CompleteOnboardingUseCase;
  recordQuizActivity: RecordQuizActivityUseCase;
  backupUseCases: BackupUseCases;
}

export function createAppServices(): AppServices {
  const kanjiRepository = new StaticKanjiRepository();
  const progressRepository = new IndexedDbProgressRepository(kanjiDexieDb);
  const activityRepository = new IndexedDbActivityRepository(kanjiDexieDb);
  const settingsRepository = new LocalStorageSettingsRepository();
  const strokeRepository = new KanjiVgStrokeRepository(kanjiDexieDb);

  return {
    kanjiRepository,
    progressRepository,
    activityRepository,
    settingsRepository,
    strokeRepository,
    markKanjiProgress: new MarkKanjiProgressUseCase(
      progressRepository,
      activityRepository,
      settingsRepository
    ),
    submitReview: new SubmitReviewUseCase(
      progressRepository,
      activityRepository,
      settingsRepository
    ),
    completeOnboarding: new CompleteOnboardingUseCase(
      progressRepository,
      settingsRepository
    ),
    recordQuizActivity: new RecordQuizActivityUseCase(
      activityRepository,
      settingsRepository
    ),
    backupUseCases: new BackupUseCases(
      progressRepository,
      activityRepository,
      settingsRepository
    ),
  };
}
