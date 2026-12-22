import { BackupService } from '@/application/services/BackupService';
import { KanjiService } from '@/application/services/KanjiService';
import { OnboardingService } from '@/application/services/OnboardingService';
import { ProgressService } from '@/application/services/ProgressService';
import { QuizService } from '@/application/services/QuizService';
import { ReviewService } from '@/application/services/ReviewService';
import { ScannerService } from '@/application/services/ScannerService';
import { SettingsService } from '@/application/services/SettingsService';
import { StrokeService } from '@/application/services/StrokeService';
import { StudyDashboardService } from '@/application/services/StudyDashboardService';
import { UserService } from '@/application/services/UserService';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import {
  DEFAULT_SETTINGS,
  type Settings,
} from '@/domain/entities/settings';
import { DEFAULT_USER, type UserRecord } from '@/domain/entities/user';
import { createDefaultKanjiRecord } from '@/domain/services/kanjiEngine';
import { kanjiVgCdnClient } from '@/infrastructure/external/KanjiVgCdnClient';
import { dexieClient } from '@/infrastructure/persistence/dexie/DexieClient';
import { createUnitOfWork } from '@/infrastructure/persistence/unitOfWork';
import { seedDatabase } from '@/infrastructure/seeds/seedDatabase';

export interface AppServices {
  initialize: () => Promise<void>;
  defaultUser: UserRecord;
  defaultSettings: Settings;
  createDefaultProgressRecord: (character: string) => KanjiProgressRecord;
  progressService: ProgressService;
  reviewService: ReviewService;
  onboardingService: OnboardingService;
  kanjiService: KanjiService;
  strokeService: StrokeService;
  studyDashboardService: StudyDashboardService;
  scannerService: ScannerService;
  quizService: QuizService;
  backupService: BackupService;
  userService: UserService;
  settingsService: SettingsService;
}

export function createAppServices(): AppServices {
  const unitOfWork = createUnitOfWork();

  let initPromise: Promise<void> | null = null;
  const initialize = () => {
    if (!initPromise) {
      initPromise = seedDatabase({
        kanjiRepository: unitOfWork.kanji,
        radicalRepository: unitOfWork.radicals,
        componentRepository: unitOfWork.components,
        db: dexieClient,
      }).catch((err) => {
        initPromise = null;
        throw err;
      });
    }
    return initPromise;
  };

  return {
    initialize,
    defaultUser: DEFAULT_USER,
    defaultSettings: DEFAULT_SETTINGS,
    createDefaultProgressRecord: createDefaultKanjiRecord,
    progressService: new ProgressService(unitOfWork),
    reviewService: new ReviewService(unitOfWork),
    onboardingService: new OnboardingService(unitOfWork),
    kanjiService: new KanjiService(unitOfWork),
    strokeService: new StrokeService(unitOfWork, kanjiVgCdnClient),
    studyDashboardService: new StudyDashboardService(unitOfWork),
    scannerService: new ScannerService(unitOfWork),
    quizService: new QuizService(unitOfWork),
    backupService: new BackupService(unitOfWork),
    userService: new UserService(unitOfWork),
    settingsService: new SettingsService(unitOfWork),
  };
}
