import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  DEFAULT_USER_SETTINGS,
  kanjiDb,
  loadTrackerFromDb,
} from '@/db/kanjiDb';
import { computeStreakStats } from '@/services/homeStats';
import {
  buildBackupPayload,
  computeManualStatusRecord,
  computeNextStreak,
  getKanjiRecord,
  getLocalDateKey,
  scheduleNextReview,
  spreadReviewDays,
  validateBackupPayload,
} from '@/services/kanjiEngine';
import { recordDailyReviewedKanji } from '@/services/reviewScheduler';
import type {
  LibraryLevelFilter,
  LibrarySortOption,
  LibraryStatusFilter,
} from '@/services/libraryFilterSort';
import type {
  ActivityLogRecord,
  GoalType,
  KanjiBackupPayload,
  KanjiProgressRecord,
  MasteryStatus,
  ThemePreference,
  UserSettingsRecord,
} from '@/types/kanji';

export interface ProgressSnapshotEntry {
  kanjiId: string;
  previous: KanjiProgressRecord | null;
}

export interface ReviewAnswerSnapshot {
  kanjiId: string;
  dateKey: string;
  wasRetry: boolean;
  previousProgress: KanjiProgressRecord | null;
  previousActivityLog: ActivityLogRecord | null;
  previousSettings: UserSettingsRecord;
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

interface KanjiStoreState {
  hydrated: boolean;
  settings: UserSettingsRecord;
  progress: Record<string, KanjiProgressRecord>;
  activityLogs: Record<string, ActivityLogRecord>;
  libraryView: LibraryViewState;

  hydrate: () => Promise<void>;
  setLibraryView: (partial: Partial<LibraryViewState>) => void;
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
    outcome: 'forgot' | 'got-it',
    isRetry?: boolean
  ) => Promise<ReviewAnswerSnapshot>;
  restoreReviewAnswer: (snapshot: ReviewAnswerSnapshot) => Promise<void>;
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
  importBackupJson: (raw: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  resetAllData: () => Promise<void>;
}

export const useKanjiStore = create<KanjiStoreState>()(
  persist(
    (set, get) => ({
      hydrated: false,
      settings: DEFAULT_USER_SETTINGS,
      progress: {},
      activityLogs: {},
      libraryView: DEFAULT_LIBRARY_VIEW,

      setLibraryView: (partial) => {
        set((curr) => ({
          libraryView: {
            ...curr.libraryView,
            ...partial,
          },
        }));
      },

      hydrate: async () => {
        try {
          const data = await loadTrackerFromDb();
          set((curr) => ({
            hydrated: true,
            settings: data.settings ?? curr.settings,
            progress: data.progress,
            activityLogs: data.activityLogs,
          }));
        } catch {
          set({ hydrated: true });
        }
      },

      completeOnboarding: async (goalType, dailyTarget, knownKanjiIds) => {
        const state = get();
        const nextSettings: UserSettingsRecord = {
          ...state.settings,
          onboardingCompleted: true,
          goalType,
          dailyTarget,
        };

        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const totalMarked = knownKanjiIds.length;

        const updatedRecords: KanjiProgressRecord[] = knownKanjiIds.map(
          (id, idx) => {
            const prev = getKanjiRecord(state.progress, id);
            const spreadDays = spreadReviewDays(idx, totalMarked, 7, 35);
            const nextReviewAt = new Date(
              nowMs + spreadDays * 86400000
            ).toISOString();
            return {
              ...prev,
              status: 'mastered',
              intervalDays: spreadDays,
              nextReviewAt,
              lastReviewedAt: nowIso,
            };
          }
        );

        set((curr) => {
          const nextProgress = { ...curr.progress };
          for (const rec of updatedRecords) {
            nextProgress[rec.kanjiId] = rec;
          }
          return {
            settings: nextSettings,
            progress: nextProgress,
            libraryView: {
              ...curr.libraryView,
              levelInitialized: false,
            },
          };
        });

        await kanjiDb.transaction(
          'rw',
          kanjiDb.settings,
          kanjiDb.kanjiProgress,
          async () => {
            await kanjiDb.settings.put(nextSettings);
            if (updatedRecords.length > 0) {
              await kanjiDb.kanjiProgress.bulkPut(updatedRecords);
            }
          }
        );
      },

  setStatus: async (kanjiId, status) => {
    const state = get();
    const prev = getKanjiRecord(state.progress, kanjiId);
    const updated = computeManualStatusRecord(prev, status);
    const studiedNewKanji = prev.status === 'new' && status !== 'new';

    if (!studiedNewKanji) {
      set((curr) => ({
        progress: {
          ...curr.progress,
          [kanjiId]: updated,
        },
      }));
      await kanjiDb.kanjiProgress.put(updated);
      return;
    }

    const todayKey = getLocalDateKey();
    const prevLog = state.activityLogs[todayKey] ?? {
      dateKey: todayKey,
      reviewedCount: 0,
      learnedCount: 0,
    };
    const nextLog: ActivityLogRecord = {
      ...prevLog,
      learnedCount: prevLog.learnedCount + 1,
    };
    const nextLogs = {
      ...state.activityLogs,
      [todayKey]: nextLog,
    };
    const streakStats = computeStreakStats(nextLogs, todayKey);
    const nextSettings: UserSettingsRecord = {
      ...state.settings,
      streakDays: Math.max(state.settings.streakDays, streakStats.streakDays),
      lastStudyDate: todayKey,
    };

    set((curr) => ({
      settings: nextSettings,
      progress: {
        ...curr.progress,
        [kanjiId]: updated,
      },
      activityLogs: nextLogs,
    }));

    await kanjiDb.transaction(
      'rw',
      kanjiDb.kanjiProgress,
      kanjiDb.activityLogs,
      kanjiDb.settings,
      async () => {
        await kanjiDb.kanjiProgress.put(updated);
        await kanjiDb.activityLogs.put(nextLog);
        await kanjiDb.settings.put(nextSettings);
      }
    );
  },

  bulkSetStatus: async (kanjiIds, status) => {
    if (kanjiIds.length === 0) return [];
    const state = get();
    const snapshot: ProgressSnapshotEntry[] = kanjiIds.map((id) => ({
      kanjiId: id,
      previous: state.progress[id] ? { ...state.progress[id] } : null,
    }));

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const newlyMarkedIds = kanjiIds.filter(
      (id) => (state.progress[id]?.status ?? 'new') !== status
    );
    const newlyMarkedIndex = new Map<string, number>();
    newlyMarkedIds.forEach((id, idx) => newlyMarkedIndex.set(id, idx));

    const updatedRecords: KanjiProgressRecord[] = kanjiIds.map((id) => {
      const prev = getKanjiRecord(state.progress, id);

      if (status === 'new') {
        return {
          ...prev,
          status: 'new',
          correctCount: 0,
          intervalDays: 0,
          nextReviewAt: null,
          lastReviewedAt: null,
        };
      }

      const spreadIdx = newlyMarkedIndex.get(id);
      if (spreadIdx !== undefined) {
        const spreadDays =
          status === 'mastered'
            ? spreadReviewDays(spreadIdx, newlyMarkedIds.length, 7, 35)
            : spreadIdx === 0
              ? 0
              : spreadReviewDays(spreadIdx, newlyMarkedIds.length, 1, 21);
        const nextReviewAt = new Date(
          nowMs + spreadDays * 86400000
        ).toISOString();
        return {
          ...prev,
          status,
          intervalDays: status === 'mastered' ? spreadDays : Math.max(1, spreadDays),
          nextReviewAt,
          lastReviewedAt: nowIso,
        };
      }

      return {
        ...prev,
        status,
        lastReviewedAt: prev.lastReviewedAt ?? nowIso,
      };
    });

    set((curr) => {
      const nextProgress = { ...curr.progress };
      for (const rec of updatedRecords) {
        nextProgress[rec.kanjiId] = rec;
      }
      return { progress: nextProgress };
    });

    await kanjiDb.kanjiProgress.bulkPut(updatedRecords);
    return snapshot;
  },

  restoreProgressSnapshot: async (snapshot) => {
    if (snapshot.length === 0) return;

    const toPut: KanjiProgressRecord[] = [];
    const toDelete: string[] = [];

    set((curr) => {
      const nextProgress = { ...curr.progress };
      for (const entry of snapshot) {
        if (entry.previous) {
          nextProgress[entry.kanjiId] = entry.previous;
          toPut.push(entry.previous);
        } else {
          delete nextProgress[entry.kanjiId];
          toDelete.push(entry.kanjiId);
        }
      }
      return { progress: nextProgress };
    });

    await kanjiDb.transaction('rw', kanjiDb.kanjiProgress, async () => {
      if (toPut.length > 0) {
        await kanjiDb.kanjiProgress.bulkPut(toPut);
      }
      if (toDelete.length > 0) {
        await kanjiDb.kanjiProgress.bulkDelete(toDelete);
      }
    });
  },

  submitReviewOutcome: async (kanjiId, outcome, isRetry = false) => {
    const state = get();
    const todayKey = getLocalDateKey();
    const prevRecord = state.progress[kanjiId]
      ? { ...state.progress[kanjiId] }
      : null;
    const prevLogSnapshot = state.activityLogs[todayKey]
      ? { ...state.activityLogs[todayKey] }
      : null;
    const snapshot: ReviewAnswerSnapshot = {
      kanjiId,
      dateKey: todayKey,
      wasRetry: isRetry,
      previousProgress: prevRecord,
      previousActivityLog: prevLogSnapshot,
      previousSettings: { ...state.settings },
    };

    if (isRetry) {
      return snapshot;
    }

    const prev = getKanjiRecord(state.progress, kanjiId);
    const updatedProgress = scheduleNextReview(prev, outcome, new Date(), false);

    const prevLog = state.activityLogs[todayKey] ?? {
      dateKey: todayKey,
      reviewedCount: 0,
      learnedCount: 0,
    };
    const nextLog: ActivityLogRecord = {
      dateKey: todayKey,
      reviewedCount: prevLog.reviewedCount + 1,
      learnedCount: prevLog.learnedCount,
    };

    const streakUpdate = computeNextStreak(
      state.settings.streakDays,
      state.settings.lastStudyDate,
      todayKey
    );

    const nextDailyTracker = recordDailyReviewedKanji(
      state.settings.dailyReviewTracker,
      kanjiId,
      todayKey,
      false
    );

    const nextSettings: UserSettingsRecord = {
      ...state.settings,
      ...streakUpdate,
      dailyReviewTracker: nextDailyTracker,
    };

    set((curr) => ({
      settings: nextSettings,
      progress: {
        ...curr.progress,
        [kanjiId]: updatedProgress,
      },
      activityLogs: {
        ...curr.activityLogs,
        [todayKey]: nextLog,
      },
    }));

    await kanjiDb.transaction(
      'rw',
      kanjiDb.kanjiProgress,
      kanjiDb.activityLogs,
      kanjiDb.settings,
      async () => {
        await kanjiDb.kanjiProgress.put(updatedProgress);
        await kanjiDb.activityLogs.put(nextLog);
        await kanjiDb.settings.put(nextSettings);
      }
    );

    return snapshot;
  },

  restoreReviewAnswer: async (snapshot) => {
    if (snapshot.wasRetry) {
      return;
    }

    set((curr) => {
      const nextProgress = { ...curr.progress };
      if (snapshot.previousProgress) {
        nextProgress[snapshot.kanjiId] = snapshot.previousProgress;
      } else {
        delete nextProgress[snapshot.kanjiId];
      }

      const nextLogs = { ...curr.activityLogs };
      if (snapshot.previousActivityLog) {
        nextLogs[snapshot.dateKey] = snapshot.previousActivityLog;
      } else {
        delete nextLogs[snapshot.dateKey];
      }

      return {
        settings: snapshot.previousSettings,
        progress: nextProgress,
        activityLogs: nextLogs,
      };
    });

    await kanjiDb.transaction(
      'rw',
      kanjiDb.kanjiProgress,
      kanjiDb.activityLogs,
      kanjiDb.settings,
      async () => {
        if (snapshot.previousProgress) {
          await kanjiDb.kanjiProgress.put(snapshot.previousProgress);
        } else {
          await kanjiDb.kanjiProgress.delete(snapshot.kanjiId);
        }

        if (snapshot.previousActivityLog) {
          await kanjiDb.activityLogs.put(snapshot.previousActivityLog);
        } else {
          await kanjiDb.activityLogs.delete(snapshot.dateKey);
        }

        await kanjiDb.settings.put(snapshot.previousSettings);
      }
    );
  },

  recordQuizCompletion: async (answeredCount) => {
    if (answeredCount <= 0) return;
    const state = get();
    const todayKey = getLocalDateKey();

    const prevLog = state.activityLogs[todayKey] ?? {
      dateKey: todayKey,
      reviewedCount: 0,
      learnedCount: 0,
    };
    const nextLog: ActivityLogRecord = {
      dateKey: todayKey,
      reviewedCount: prevLog.reviewedCount + answeredCount,
      learnedCount: prevLog.learnedCount,
    };

    const streakUpdate = computeNextStreak(
      state.settings.streakDays,
      state.settings.lastStudyDate,
      todayKey
    );

    const nextSettings: UserSettingsRecord = {
      ...state.settings,
      ...streakUpdate,
    };

    set((curr) => ({
      settings: nextSettings,
      activityLogs: {
        ...curr.activityLogs,
        [todayKey]: nextLog,
      },
    }));

    await kanjiDb.transaction(
      'rw',
      kanjiDb.activityLogs,
      kanjiDb.settings,
      async () => {
        await kanjiDb.activityLogs.put(nextLog);
        await kanjiDb.settings.put(nextSettings);
      }
    );
  },

  recordKanjiPractice: async () => {
    await get().recordQuizCompletion(1);
  },

  addManyToStudyList: async (kanjiIds) => {
    if (kanjiIds.length === 0) return;
    const state = get();
    const updatedRecords: KanjiProgressRecord[] = kanjiIds.map((id) => {
      const prev = getKanjiRecord(state.progress, id);
      return {
        ...prev,
        inStudyList: true,
      };
    });

    set((curr) => {
      const nextProgress = { ...curr.progress };
      for (const rec of updatedRecords) {
        nextProgress[rec.kanjiId] = rec;
      }
      return { progress: nextProgress };
    });

    await kanjiDb.kanjiProgress.bulkPut(updatedRecords);
  },

  toggleStudyList: async (kanjiId) => {
    const state = get();
    const prev = getKanjiRecord(state.progress, kanjiId);
    const updated: KanjiProgressRecord = {
      ...prev,
      inStudyList: !prev.inStudyList,
    };

    set((curr) => ({
      progress: {
        ...curr.progress,
        [kanjiId]: updated,
      },
    }));

    await kanjiDb.kanjiProgress.put(updated);
  },

  updateSettings: async (partial) => {
    const nextSettings: UserSettingsRecord = {
      ...get().settings,
      ...partial,
      theme: (partial.theme ?? get().settings.theme) as ThemePreference,
    };
    set((curr) => ({
      settings: nextSettings,
      libraryView:
        partial.goalType !== undefined
          ? { ...curr.libraryView, levelInitialized: false }
          : curr.libraryView,
    }));
    await kanjiDb.settings.put(nextSettings);
  },

  setDailyKanjiPick: async (dateKey, kanjiId) => {
    const curr = get().settings;
    if (
      curr.dailyKanjiPick?.dateKey === dateKey &&
      curr.dailyKanjiPick.kanjiId === kanjiId
    ) {
      return;
    }
    const nextSettings: UserSettingsRecord = {
      ...curr,
      dailyKanjiPick: { dateKey, kanjiId },
    };
    set({ settings: nextSettings });
    await kanjiDb.settings.put(nextSettings);
  },

  markBackupExported: async () => {
    const nextSettings: UserSettingsRecord = {
      ...get().settings,
      lastBackupExportAt: new Date().toISOString(),
    };
    set({ settings: nextSettings });
    await kanjiDb.settings.put(nextSettings);
  },

  exportBackupJson: () => {
    const { settings, progress, activityLogs } = get();
    const payload: KanjiBackupPayload = buildBackupPayload(
      settings,
      progress,
      activityLogs
    );
    return JSON.stringify(payload, null, 2);
  },

  importBackupJson: async (raw) => {
    const validation = validateBackupPayload(raw);
    if (!validation.valid) {
      return { ok: false, error: validation.error };
    }

    const { payload } = validation;
    const nextSettings: UserSettingsRecord = {
      ...DEFAULT_USER_SETTINGS,
      ...payload.settings,
      onboardingCompleted: true,
      key: 'user_settings',
    };

    const nextProgress: Record<string, KanjiProgressRecord> = {};
    for (const item of payload.progress) {
      nextProgress[item.kanjiId] = item;
    }

    const nextLogs: Record<string, ActivityLogRecord> = {};
    for (const log of payload.activityLogs) {
      nextLogs[log.dateKey] = log;
    }

    set({
      settings: nextSettings,
      progress: nextProgress,
      activityLogs: nextLogs,
    });

    await kanjiDb.transaction(
      'rw',
      kanjiDb.settings,
      kanjiDb.kanjiProgress,
      kanjiDb.activityLogs,
      async () => {
        await kanjiDb.settings.clear();
        await kanjiDb.kanjiProgress.clear();
        await kanjiDb.activityLogs.clear();
        await kanjiDb.settings.put(nextSettings);
        if (payload.progress.length > 0) {
          await kanjiDb.kanjiProgress.bulkPut(payload.progress);
        }
        if (payload.activityLogs.length > 0) {
          await kanjiDb.activityLogs.bulkPut(payload.activityLogs);
        }
      }
    );

    return { ok: true };
  },

  resetAllData: async () => {
    set({
      settings: DEFAULT_USER_SETTINGS,
      progress: {},
      activityLogs: {},
    });

        await kanjiDb.transaction(
          'rw',
          kanjiDb.settings,
          kanjiDb.kanjiProgress,
          kanjiDb.activityLogs,
          async () => {
            await kanjiDb.settings.clear();
            await kanjiDb.kanjiProgress.clear();
            await kanjiDb.activityLogs.clear();
          }
        );
      },
    }),
    {
      name: 'kanji-go-onboarding',
      partialize: (state) => ({
        settings: state.settings,
      }),
    }
  )
);
