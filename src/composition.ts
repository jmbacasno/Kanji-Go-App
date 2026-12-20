import { BackupUseCases } from '@/application/usecases/BackupUseCases';
import { CompleteOnboardingUseCase } from '@/application/usecases/CompleteOnboardingUseCase';
import { KanjiUseCases } from '@/application/usecases/KanjiUseCases';
import { MarkKanjiProgressUseCase } from '@/application/usecases/MarkKanjiProgressUseCase';
import { QuizUseCases } from '@/application/usecases/QuizUseCases';
import { ReviewUseCases } from '@/application/usecases/ReviewUseCases';
import { ScannerUseCases } from '@/application/usecases/ScannerUseCases';
import { StudyDashboardUseCases } from '@/application/usecases/StudyDashboardUseCases';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import {
  DEFAULT_USER_SETTINGS,
  type UserSettingsRecord,
} from '@/domain/entities/settings';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import type { StrokeRepository } from '@/domain/repositories/StrokeRepository';
import { createDefaultKanjiRecord } from '@/domain/services/kanjiEngine';
import { dexieClient } from '@/infrastructure/clients/DexieClient';
import { kanjiVgCdnClient } from '@/infrastructure/clients/KanjiVgCdnClient';
import { localStorageClient } from '@/infrastructure/clients/LocalStorageClient';
import { IndexedDbActivityRepository } from '@/infrastructure/repositories/IndexedDbActivityRepository';
import { IndexedDbKanjiRepository } from '@/infrastructure/repositories/IndexedDbKanjiRepository';
import { IndexedDbProgressRepository } from '@/infrastructure/repositories/IndexedDbProgressRepository';
import { IndexedDbStrokeCacheRepository } from '@/infrastructure/repositories/IndexedDbStrokeCacheRepository';
import { KanjiVgStrokeRepository } from '@/infrastructure/repositories/KanjiVgStrokeRepository';
import { LocalStorageSettingsRepository } from '@/infrastructure/repositories/LocalStorageSettingsRepository';
import { seedDatabase } from '@/infrastructure/seeds/seedDatabase';

export interface AppServices {
  initialize: () => Promise<void>;
  defaultSettings: UserSettingsRecord;
  createDefaultProgressRecord: (kanjiId: string) => KanjiProgressRecord;
  kanjiRepository: KanjiRepository;
  progressRepository: ProgressRepository;
  activityRepository: ActivityRepository;
  settingsRepository: SettingsRepository;
  strokeRepository: StrokeRepository;
  markKanjiProgress: MarkKanjiProgressUseCase;
  reviewUseCases: ReviewUseCases;
  completeOnboarding: CompleteOnboardingUseCase;
  kanjiUseCases: KanjiUseCases;
  studyDashboardUseCases: StudyDashboardUseCases;
  scannerUseCases: ScannerUseCases;
  quizUseCases: QuizUseCases;
  backupUseCases: BackupUseCases;
}

export function createAppServices(): AppServices {
  const kanjiRepository = new IndexedDbKanjiRepository(dexieClient);
  const progressRepository = new IndexedDbProgressRepository(dexieClient);
  const activityRepository = new IndexedDbActivityRepository(dexieClient);
  const settingsRepository = new LocalStorageSettingsRepository(
    localStorageClient
  );
  const strokeCacheRepository = new IndexedDbStrokeCacheRepository(dexieClient);
  const strokeRepository = new KanjiVgStrokeRepository(
    strokeCacheRepository,
    kanjiVgCdnClient
  );

  let initPromise: Promise<void> | null = null;
  const initialize = () => {
    if (!initPromise) {
      initPromise = seedDatabase({
        kanjiRepository,
        strokeCacheRepository,
        storageClient: localStorageClient,
      }).catch((err) => {
        initPromise = null;
        throw err;
      });
    }
    return initPromise;
  };

  return {
    initialize,
    defaultSettings: DEFAULT_USER_SETTINGS,
    createDefaultProgressRecord: createDefaultKanjiRecord,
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
    reviewUseCases: new ReviewUseCases(
      kanjiRepository,
      progressRepository,
      activityRepository,
      settingsRepository
    ),
    completeOnboarding: new CompleteOnboardingUseCase(
      kanjiRepository,
      progressRepository,
      settingsRepository
    ),
    kanjiUseCases: new KanjiUseCases(
      kanjiRepository,
      progressRepository,
      settingsRepository
    ),
    studyDashboardUseCases: new StudyDashboardUseCases(
      kanjiRepository,
      progressRepository,
      activityRepository,
      settingsRepository
    ),
    scannerUseCases: new ScannerUseCases(
      kanjiRepository,
      progressRepository
    ),
    quizUseCases: new QuizUseCases(
      kanjiRepository,
      progressRepository,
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
