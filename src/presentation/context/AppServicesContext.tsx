import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { BackupUseCases } from '@/application/usecases/BackupUseCases';
import type { CompleteOnboardingUseCase } from '@/application/usecases/CompleteOnboardingUseCase';
import type { MarkKanjiProgressUseCase } from '@/application/usecases/MarkKanjiProgressUseCase';
import type { RecordQuizActivityUseCase } from '@/application/usecases/RecordQuizActivityUseCase';
import type {
  ReviewAnswerSnapshot,
  SubmitReviewUseCase,
} from '@/application/usecases/SubmitReviewUseCase';
import type { ActivityLogRecord } from '@/domain/entities/activity';
import type { GoalType, KanjiEntry } from '@/domain/entities/kanji';
import type {
  KanjiProgressRecord,
  MasteryStatus,
  ProgressSnapshotEntry,
  ReviewRating,
} from '@/domain/entities/progress';
import {
  DEFAULT_USER_SETTINGS,
  type ThemePreference,
  type UserSettingsRecord,
} from '@/domain/entities/settings';
import type { KanjiStrokeData } from '@/domain/entities/stroke';
import type { ActivityRepository } from '@/domain/repositories/ActivityRepository';
import type { KanjiRepository } from '@/domain/repositories/KanjiRepository';
import type { ProgressRepository } from '@/domain/repositories/ProgressRepository';
import type { SettingsRepository } from '@/domain/repositories/SettingsRepository';
import type { StrokeRepository } from '@/domain/repositories/StrokeRepository';
import type {
  LibraryLevelFilter,
  LibrarySortOption,
  LibraryStatusFilter,
} from '@/domain/services/libraryFilterSort';

export interface KanjiGoServices {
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
  kanjiByCharacter: Record<string, KanjiEntry>;
  settings: UserSettingsRecord;
  progress: Record<string, KanjiProgressRecord>;
  activityLogs: Record<string, ActivityLogRecord>;
  libraryView: LibraryViewState;
  setLibraryView: (partial: Partial<LibraryViewState>) => void;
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
  submitReviewOutcome: (
    kanjiId: string,
    rating: ReviewRating,
    isRetry?: boolean
  ) => Promise<ReviewAnswerSnapshot>;
  restoreReviewAnswer: (snapshot: ReviewAnswerSnapshot) => Promise<void>;
  increaseTodayReviewLimit: (amount: number) => Promise<void>;
  recordQuizCompletion: (answeredCount: number) => Promise<void>;
  recordKanjiPractice: () => Promise<void>;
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
    DEFAULT_USER_SETTINGS
  );
  const [progress, setProgress] = useState<Record<string, KanjiProgressRecord>>(
    {}
  );
  const [activityLogs, setActivityLogs] = useState<
    Record<string, ActivityLogRecord>
  >({});
  const [libraryView, setLibraryViewState] =
    useState<LibraryViewState>(DEFAULT_LIBRARY_VIEW);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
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

  const kanjiByCharacter = useMemo(
    () => Object.fromEntries(kanjiList.map((entry) => [entry.character, entry])),
    [kanjiList]
  );

  const setLibraryView = useCallback((partial: Partial<LibraryViewState>) => {
    setLibraryViewState((curr) => ({ ...curr, ...partial }));
  }, []);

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
    },
    [services]
  );

  const submitReviewOutcome = useCallback(
    async (
      kanjiId: string,
      rating: ReviewRating,
      isRetry: boolean = false
    ) => {
      const result = await services.submitReview.execute(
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
      return result.snapshot;
    },
    [services]
  );

  const restoreReviewAnswer = useCallback(
    async (snapshot: ReviewAnswerSnapshot) => {
      await services.submitReview.restoreAnswer(snapshot);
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
    },
    [services]
  );

  const increaseTodayReviewLimit = useCallback(
    async (amount: number) => {
      const updatedSettings =
        await services.submitReview.increaseDailyLimit(amount);
      setSettings(updatedSettings);
    },
    [services]
  );

  const recordQuizCompletion = useCallback(
    async (answeredCount: number) => {
      const result = await services.recordQuizActivity.execute(answeredCount);
      if (result.updatedActivityLog) {
        const log = result.updatedActivityLog;
        setActivityLogs((curr) => ({ ...curr, [log.dateKey]: log }));
      }
      if (result.updatedSettings) {
        setSettings(result.updatedSettings);
      }
    },
    [services]
  );

  const recordKanjiPractice = useCallback(async () => {
    await recordQuizCompletion(1);
  }, [recordQuizCompletion]);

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
      }
    },
    [services]
  );

  const toggleStudyList = useCallback(
    async (kanjiId: string) => {
      const updated = await services.markKanjiProgress.toggleStudyList(kanjiId);
      setProgress((curr) => ({ ...curr, [kanjiId]: updated }));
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
    },
    [services]
  );

  const markBackupExported = useCallback(async () => {
    const updated = await services.backupUseCases.markExported();
    setSettings(updated);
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
  }, [services]);

  const value = useMemo<AppServicesContextValue>(
    () => ({
      hydrated,
      kanjiList,
      kanjiByCharacter,
      settings,
      progress,
      activityLogs,
      libraryView,
      setLibraryView,
      getStrokes,
      completeOnboarding,
      setStatus,
      bulkSetStatus,
      restoreProgressSnapshot,
      submitReviewOutcome,
      restoreReviewAnswer,
      increaseTodayReviewLimit,
      recordQuizCompletion,
      recordKanjiPractice,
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
      kanjiByCharacter,
      settings,
      progress,
      activityLogs,
      libraryView,
      setLibraryView,
      getStrokes,
      completeOnboarding,
      setStatus,
      bulkSetStatus,
      restoreProgressSnapshot,
      submitReviewOutcome,
      restoreReviewAnswer,
      increaseTodayReviewLimit,
      recordQuizCompletion,
      recordKanjiPractice,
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
