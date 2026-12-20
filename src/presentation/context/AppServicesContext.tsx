import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { BackupUseCases } from '@/application/usecases/BackupUseCases';
import type {
  CompleteOnboardingUseCase,
  OnboardingGoalCatalog,
} from '@/application/usecases/CompleteOnboardingUseCase';
import type { KanjiUseCases } from '@/application/usecases/KanjiUseCases';
import type { MarkKanjiProgressUseCase } from '@/application/usecases/MarkKanjiProgressUseCase';
import type { QuizUseCases } from '@/application/usecases/QuizUseCases';
import type {
  ScannerAnalysisResult,
  ScannerUseCases,
} from '@/application/usecases/ScannerUseCases';
import type {
  HomeOverviewResult,
  StudyDashboardUseCases,
  StudyStatsResult,
} from '@/application/usecases/StudyDashboardUseCases';
import type {
  ReviewAnswerSnapshot,
  ReviewUseCases,
} from '@/application/usecases/ReviewUseCases';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type {
  FilteredKanjiResult,
  GoalType,
  KanjiEntry,
  KanjiFilterQuery,
  LibraryLevelFilter,
  LibrarySortOption,
  LibraryStatusFilter,
} from '@/domain/entities/kanji';
import type {
  KanjiProgressRecord,
  MasteryStatus,
  ProgressSnapshotEntry,
  ReviewRating,
} from '@/domain/entities/progress';
import type {
  QuizMode,
  QuizPoolFilter,
  QuizQuestion,
} from '@/domain/entities/quiz';
import type {
  ThemePreference,
  UserSettingsRecord,
} from '@/domain/entities/settings';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import type { StrokeRepository } from '@/domain/repositories/StrokeRepository';
import type {
  ReviewDayState,
  ReviewQueueItem,
} from '@/domain/services/reviewScheduler';

export interface KanjiGoServices {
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

export interface LibraryViewState {
  query: string;
  level: LibraryLevelFilter;
  status: LibraryStatusFilter;
  sortBy: LibrarySortOption;
  studyListOnly: boolean;
  renderedCount: number;
  scrollY: number;
  levelInitialized: boolean;
}

const DEFAULT_LIBRARY_VIEW: LibraryViewState = {
  query: '',
  level: 'all',
  status: 'all',
  sortBy: 'learning-order',
  studyListOnly: false,
  renderedCount: 60,
  scrollY: 0,
  levelInitialized: false,
};

export interface AppServicesContextValue {
  hydrated: boolean;
  kanjiList: KanjiEntry[];
  settings: UserSettingsRecord;
  progress: Record<string, KanjiProgressRecord>;
  activityLogs: Record<string, ActivityLogRecord>;
  libraryView: LibraryViewState;
  setLibraryView: (partial: Partial<LibraryViewState>) => void;
  dataVersion: number;
  getProgressRecord: (kanjiId: string) => KanjiProgressRecord;
  getKanjiWithFilters: (filters: KanjiFilterQuery) => Promise<FilteredKanjiResult>;
  getHomeOverview: (now?: Date) => Promise<HomeOverviewResult>;
  getStudyStats: (
    now: Date,
    remainingInGoal: number
  ) => Promise<StudyStatsResult>;
  getOnboardingGoalCatalog: () => Promise<OnboardingGoalCatalog>;
  analyzeScannedText: (inputText: string) => Promise<ScannerAnalysisResult>;
  getStrokes: (kanji: string) => Promise<KanjiStrokeData | null>;
  completeOnboarding: (
    goalType: GoalType,
    dailyTarget: number,
    knownKanjiIds: string[]
  ) => Promise<void>;
  setStatus: (kanjiId: string, status: MasteryStatus) => Promise<void>;
  bulkSetStatus: (
    kanjiIds: string[],
    status: MasteryStatus
  ) => Promise<ProgressSnapshotEntry[]>;
  restoreProgressSnapshot: (snapshot: ProgressSnapshotEntry[]) => Promise<void>;
  getReviewDayState: (now?: Date) => Promise<ReviewDayState>;
  previewReviewRatings: (
    record: KanjiProgressRecord,
    now?: Date
  ) => Record<ReviewRating, number>;
  advanceReviewQueue: (
    queue: readonly ReviewQueueItem[],
    cursor: number,
    rating: ReviewRating
  ) => { nextQueue: ReviewQueueItem[]; nextCursor: number };
  submitReviewOutcome: (
    kanjiId: string,
    rating: ReviewRating,
    isRetry?: boolean
  ) => Promise<ReviewAnswerSnapshot>;
  restoreReviewAnswer: (snapshot: ReviewAnswerSnapshot) => Promise<void>;
  increaseTodayReviewLimit: (amount: number) => Promise<void>;
  generateDeckQuiz: (params: {
    poolFilter: QuizPoolFilter;
    mode: QuizMode;
    questionCount: number;
  }) => Promise<QuizQuestion[]>;
  generateKanjiPracticeQuiz: (kanjiId: string) => Promise<QuizQuestion[]>;
  recordQuizCompletion: (answeredCount: number) => Promise<void>;
  addManyToStudyList: (kanjiIds: string[]) => Promise<void>;
  toggleStudyList: (kanjiId: string) => Promise<void>;
  updateSettings: (
    partial: Partial<
      Pick<UserSettingsRecord, 'goalType' | 'dailyTarget' | 'theme' | 'soundEnabled'>
    >
  ) => Promise<void>;
  setDailyKanjiPick: (dateKey: string, kanjiId: string) => Promise<void>;
  markBackupExported: () => Promise<void>;
  exportBackupJson: () => string;
  importBackupJson: (
    raw: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  resetAllData: () => Promise<void>;
}

export const AppServicesContext = createContext<AppServicesContextValue | null>(
  null
);

export function AppServicesProvider({
  services,
  children,
}: {
  services: KanjiGoServices;
  children: ReactNode;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [kanjiList, setKanjiList] = useState<KanjiEntry[]>([]);
  const [settings, setSettings] = useState<UserSettingsRecord>(
    services.defaultSettings
  );
  const [progress, setProgress] = useState<Record<string, KanjiProgressRecord>>(
    {}
  );
  const [activityLogs, setActivityLogs] = useState<
    Record<string, ActivityLogRecord>
  >({});
  const [libraryView, setLibraryViewState] =
    useState<LibraryViewState>(DEFAULT_LIBRARY_VIEW);
  const [dataVersion, setDataVersion] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await services.initialize();
        const [loadedKanji, loadedProgress, loadedLogs, loadedSettings] =
          await Promise.all([
            services.kanjiRepository.getAll(),
            services.progressRepository.getAll(),
            services.activityRepository.getAll(),
            services.settingsRepository.get(),
          ]);
        if (!active) return;
        setKanjiList(loadedKanji);
        setProgress(loadedProgress);
        setActivityLogs(loadedLogs);
        setSettings(loadedSettings);
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [services]);

  const setLibraryView = useCallback((partial: Partial<LibraryViewState>) => {
    setLibraryViewState((curr) => ({ ...curr, ...partial }));
  }, []);

  const getProgressRecord = useCallback(
    (kanjiId: string): KanjiProgressRecord =>
      progress[kanjiId] ?? services.createDefaultProgressRecord(kanjiId),
    [progress, services]
  );

  const getKanjiWithFilters = useCallback(
    (filters: KanjiFilterQuery) => services.kanjiUseCases.getWithFilters(filters),
    [services]
  );

  const getHomeOverview = useCallback(
    (now: Date = new Date()) =>
      services.studyDashboardUseCases.getHomeOverview(now),
    [services]
  );

  const getStudyStats = useCallback(
    (now: Date, remainingInGoal: number) =>
      services.studyDashboardUseCases.getStudyStats(now, remainingInGoal),
    [services]
  );

  const getOnboardingGoalCatalog = useCallback(
    () => services.completeOnboarding.getGoalCatalog(),
    [services]
  );

  const analyzeScannedText = useCallback(
    (inputText: string) => services.scannerUseCases.analyzeText(inputText),
    [services]
  );

  const getStrokes = useCallback(
    (kanji: string) => services.strokeRepository.getStrokes(kanji),
    [services]
  );

  const completeOnboarding = useCallback(
    async (goalType: GoalType, dailyTarget: number, knownKanjiIds: string[]) => {
      const { updatedSettings, updatedRecords } =
        await services.completeOnboarding.execute(
          goalType,
          dailyTarget,
          knownKanjiIds
        );
      setSettings(updatedSettings);
      setProgress((curr) => {
        const next = { ...curr };
        for (const rec of updatedRecords) {
          next[rec.kanjiId] = rec;
        }
        return next;
      });
      setLibraryViewState((curr) => ({ ...curr, levelInitialized: false }));
      setDataVersion((v) => v + 1);
    },
    [services]
  );

  const setStatus = useCallback(
    async (kanjiId: string, status: MasteryStatus) => {
      const result = await services.markKanjiProgress.markStatus(kanjiId, status);
      setProgress((curr) => ({
        ...curr,
        [kanjiId]: result.updatedRecord,
      }));
      if (result.updatedActivityLog) {
        const log = result.updatedActivityLog;
        setActivityLogs((curr) => ({ ...curr, [log.dateKey]: log }));
      }
      if (result.updatedSettings) {
        setSettings(result.updatedSettings);
      }
      setDataVersion((v) => v + 1);
    },
    [services]
  );

  const bulkSetStatus = useCallback(
    async (kanjiIds: string[], status: MasteryStatus) => {
      const { updatedRecords, snapshot } =
        await services.markKanjiProgress.bulkMarkStatus(kanjiIds, status);
      if (updatedRecords.length > 0) {
        setProgress((curr) => {
          const next = { ...curr };
          for (const rec of updatedRecords) {
            next[rec.kanjiId] = rec;
          }
          return next;
        });
        setDataVersion((v) => v + 1);
      }
      return snapshot;
    },
    [services]
  );

  const restoreProgressSnapshot = useCallback(
    async (snapshot: ProgressSnapshotEntry[]) => {
      await services.markKanjiProgress.restoreSnapshot(snapshot);
      setProgress((curr) => {
        const next = { ...curr };
        for (const entry of snapshot) {
          if (entry.previous) {
            next[entry.kanjiId] = entry.previous;
          } else {
            delete next[entry.kanjiId];
          }
        }
        return next;
      });
      setDataVersion((v) => v + 1);
    },
    [services]
  );

  const getReviewDayState = useCallback(
    (now: Date = new Date()) => services.reviewUseCases.getReviewDayState(now),
    [services]
  );

  const previewReviewRatings = useCallback(
    (record: KanjiProgressRecord, now: Date = new Date()) =>
      services.reviewUseCases.previewRatings(record, now),
    [services]
  );

  const advanceReviewQueue = useCallback(
    (
      queue: readonly ReviewQueueItem[],
      cursor: number,
      rating: ReviewRating
    ) => services.reviewUseCases.advanceQueue(queue, cursor, rating),
    [services]
  );

  const submitReviewOutcome = useCallback(
    async (
      kanjiId: string,
      rating: ReviewRating,
      isRetry: boolean = false
    ) => {
      const result = await services.reviewUseCases.submitAnswer(
        kanjiId,
        rating,
        isRetry
      );
      if (result.updatedProgress) {
        const updatedProg = result.updatedProgress;
        setProgress((curr) => ({ ...curr, [kanjiId]: updatedProg }));
      }
      if (result.updatedActivityLog) {
        const log = result.updatedActivityLog;
        setActivityLogs((curr) => ({ ...curr, [log.dateKey]: log }));
      }
      if (result.updatedSettings) {
        setSettings(result.updatedSettings);
      }
      setDataVersion((v) => v + 1);
      return result.snapshot;
    },
    [services]
  );

  const restoreReviewAnswer = useCallback(
    async (snapshot: ReviewAnswerSnapshot) => {
      await services.reviewUseCases.restoreAnswer(snapshot);
      if (snapshot.wasRetry) return;
      setSettings(snapshot.previousSettings);
      setProgress((curr) => {
        const next = { ...curr };
        if (snapshot.previousProgress) {
          next[snapshot.kanjiId] = snapshot.previousProgress;
        } else {
          delete next[snapshot.kanjiId];
        }
        return next;
      });
      setActivityLogs((curr) => {
        const next = { ...curr };
        if (snapshot.previousActivityLog) {
          next[snapshot.dateKey] = snapshot.previousActivityLog;
        } else {
          delete next[snapshot.dateKey];
        }
        return next;
      });
      setDataVersion((v) => v + 1);
    },
    [services]
  );

  const increaseTodayReviewLimit = useCallback(
    async (amount: number) => {
      const updatedSettings =
        await services.reviewUseCases.increaseDailyLimit(amount);
      setSettings(updatedSettings);
      setDataVersion((v) => v + 1);
    },
    [services]
  );

  const generateDeckQuiz = useCallback(
    (params: {
      poolFilter: QuizPoolFilter;
      mode: QuizMode;
      questionCount: number;
    }) => services.quizUseCases.generateDeckQuiz(params),
    [services]
  );

  const generateKanjiPracticeQuiz = useCallback(
    (kanjiId: string) =>
      services.quizUseCases.generateKanjiPracticeQuiz(kanjiId),
    [services]
  );

  const recordQuizCompletion = useCallback(
    async (answeredCount: number) => {
      const result =
        await services.quizUseCases.recordCompletion(answeredCount);
      if (result.updatedActivityLog) {
        const log = result.updatedActivityLog;
        setActivityLogs((curr) => ({ ...curr, [log.dateKey]: log }));
      }
      if (result.updatedSettings) {
        setSettings(result.updatedSettings);
      }
      setDataVersion((v) => v + 1);
    },
    [services]
  );

  const addManyToStudyList = useCallback(
    async (kanjiIds: string[]) => {
      const updatedRecords =
        await services.markKanjiProgress.addManyToStudyList(kanjiIds);
      if (updatedRecords.length > 0) {
        setProgress((curr) => {
          const next = { ...curr };
          for (const rec of updatedRecords) {
            next[rec.kanjiId] = rec;
          }
          return next;
        });
        setDataVersion((v) => v + 1);
      }
    },
    [services]
  );

  const toggleStudyList = useCallback(
    async (kanjiId: string) => {
      const updated = await services.markKanjiProgress.toggleStudyList(kanjiId);
      setProgress((curr) => ({ ...curr, [kanjiId]: updated }));
      setDataVersion((v) => v + 1);
    },
    [services]
  );

  const updateSettings = useCallback(
    async (
      partial: Partial<
        Pick<UserSettingsRecord, 'goalType' | 'dailyTarget' | 'theme' | 'soundEnabled'>
      >
    ) => {
      const current = await services.settingsRepository.get();
      const nextSettings: UserSettingsRecord = {
        ...current,
        ...partial,
        theme: (partial.theme ?? current.theme) as ThemePreference,
      };
      await services.settingsRepository.save(nextSettings);
      setSettings(nextSettings);
      if (partial.goalType !== undefined) {
        setLibraryViewState((curr) => ({ ...curr, levelInitialized: false }));
      }
      if (partial.goalType !== undefined || partial.dailyTarget !== undefined) {
        setDataVersion((v) => v + 1);
      }
    },
    [services]
  );

  const setDailyKanjiPick = useCallback(
    async (dateKey: string, kanjiId: string) => {
      const current = await services.settingsRepository.get();
      if (
        current.dailyKanjiPick?.dateKey === dateKey &&
        current.dailyKanjiPick.kanjiId === kanjiId
      ) {
        return;
      }
      const nextSettings: UserSettingsRecord = {
        ...current,
        dailyKanjiPick: { dateKey, kanjiId },
      };
      await services.settingsRepository.save(nextSettings);
      setSettings(nextSettings);
      setDataVersion((v) => v + 1);
    },
    [services]
  );

  const markBackupExported = useCallback(async () => {
    const updated = await services.backupUseCases.markExported();
    setSettings(updated);
    setDataVersion((v) => v + 1);
  }, [services]);

  const exportBackupJson = useCallback(
    () =>
      services.backupUseCases.exportFromState(
        settings,
        progress,
        activityLogs
      ),
    [services, settings, progress, activityLogs]
  );

  const importBackupJson = useCallback(
    async (raw: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      const result = await services.backupUseCases.importBackup(raw);
      if (!result.ok) {
        return result;
      }
      setSettings(result.settings);
      setProgress(result.progress);
      setActivityLogs(result.activityLogs);
      setDataVersion((v) => v + 1);
      return { ok: true };
    },
    [services]
  );

  const resetAllData = useCallback(async () => {
    const freshSettings = await services.backupUseCases.resetAllData();
    setSettings(freshSettings);
    setProgress({});
    setActivityLogs({});
    setLibraryViewState(DEFAULT_LIBRARY_VIEW);
    setDataVersion((v) => v + 1);
  }, [services]);

  const value = useMemo<AppServicesContextValue>(
    () => ({
      hydrated,
      kanjiList,
      settings,
      progress,
      activityLogs,
      libraryView,
      setLibraryView,
      dataVersion,
      getProgressRecord,
      getKanjiWithFilters,
      getHomeOverview,
      getStudyStats,
      getOnboardingGoalCatalog,
      analyzeScannedText,
      getStrokes,
      completeOnboarding,
      setStatus,
      bulkSetStatus,
      restoreProgressSnapshot,
      getReviewDayState,
      previewReviewRatings,
      advanceReviewQueue,
      submitReviewOutcome,
      restoreReviewAnswer,
      increaseTodayReviewLimit,
      generateDeckQuiz,
      generateKanjiPracticeQuiz,
      recordQuizCompletion,
      addManyToStudyList,
      toggleStudyList,
      updateSettings,
      setDailyKanjiPick,
      markBackupExported,
      exportBackupJson,
      importBackupJson,
      resetAllData,
    }),
    [
      hydrated,
      kanjiList,
      settings,
      progress,
      activityLogs,
      libraryView,
      setLibraryView,
      dataVersion,
      getProgressRecord,
      getKanjiWithFilters,
      getHomeOverview,
      getStudyStats,
      getOnboardingGoalCatalog,
      analyzeScannedText,
      getStrokes,
      completeOnboarding,
      setStatus,
      bulkSetStatus,
      restoreProgressSnapshot,
      getReviewDayState,
      previewReviewRatings,
      advanceReviewQueue,
      submitReviewOutcome,
      restoreReviewAnswer,
      increaseTodayReviewLimit,
      generateDeckQuiz,
      generateKanjiPracticeQuiz,
      recordQuizCompletion,
      addManyToStudyList,
      toggleStudyList,
      updateSettings,
      setDailyKanjiPick,
      markBackupExported,
      exportBackupJson,
      importBackupJson,
      resetAllData,
    ]
  );

  return (
    <AppServicesContext.Provider value={value}>
      {children}
    </AppServicesContext.Provider>
  );
}
