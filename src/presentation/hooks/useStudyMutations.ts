import { useCallback } from 'react';
import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import type {
  ReviewAnswerSnapshot,
  SubmitReviewResult,
} from '@/application/services/ReviewService';
import type { GoalType } from '@/domain/entities/kanji';
import type {
  MasteryStatus,
  ProgressSnapshotEntry,
  ReviewRating,
} from '@/domain/entities/progress';
import type { QuizLog } from '@/domain/entities/quiz';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useUiStore } from '@/presentation/stores/useUiStore';

function invalidateStudyQueries(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.progressAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reviewLogs }),
    queryClient.invalidateQueries({ queryKey: queryKeys.quizHistory }),
    queryClient.invalidateQueries({ queryKey: queryKeys.homeOverview }),
    queryClient.invalidateQueries({ queryKey: queryKeys.studyStats }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reviewDayState }),
    queryClient.invalidateQueries({ queryKey: queryKeys.kanjiLibrary }),
    queryClient.invalidateQueries({ queryKey: queryKeys.scanner }),
  ]);
}

function invalidateProgressQueries(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.progressAll }),
    queryClient.invalidateQueries({ queryKey: queryKeys.homeOverview }),
    queryClient.invalidateQueries({ queryKey: queryKeys.studyStats }),
    queryClient.invalidateQueries({ queryKey: queryKeys.reviewDayState }),
    queryClient.invalidateQueries({ queryKey: queryKeys.kanjiLibrary }),
    queryClient.invalidateQueries({ queryKey: queryKeys.scanner }),
  ]);
}

export function useCompleteOnboarding() {
  const services = useAppServices();
  const queryClient = useQueryClient();
  const resetLibraryLevel = useUiStore((s) => s.resetLibraryLevel);

  return useMutation({
    mutationFn: (params: {
      displayName: string;
      goalType: GoalType;
      dailyReviewTarget: number;
      knownCharacters: string[];
    }) => services.onboardingService.completeOnboarding(params),
    onSuccess: ({ updatedUser }) => {
      queryClient.setQueryData(queryKeys.user, updatedUser);
      resetLibraryLevel();
      void invalidateStudyQueries(queryClient);
    },
  });
}

export function useSetStatus() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      character,
      status,
    }: {
      character: string;
      status: MasteryStatus;
    }) => services.progressService.markStatus(character, status),
    onSuccess: () => {
      void invalidateProgressQueries(queryClient);
    },
  });
}

export function useBulkSetStatus() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      characters,
      status,
    }: {
      characters: string[];
      status: MasteryStatus;
    }): Promise<ProgressSnapshotEntry[]> => {
      const { updatedRecords, snapshot } =
        await services.progressService.bulkMarkStatus(characters, status);
      if (updatedRecords.length > 0) {
        await invalidateProgressQueries(queryClient);
      }
      return snapshot;
    },
  });
}

export function useRestoreProgressSnapshot() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (snapshot: ProgressSnapshotEntry[]) =>
      services.progressService.restoreSnapshot(snapshot),
    onSuccess: () => invalidateProgressQueries(queryClient),
  });
}

export function useToggleStudyList() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (character: string) =>
      services.progressService.toggleStudyList(character),
    onSuccess: () => invalidateProgressQueries(queryClient),
  });
}

export function useMarkPracticed() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (character: string) =>
      services.progressService.markPracticed(character),
    onSuccess: () => invalidateProgressQueries(queryClient),
  });
}

export function useAddManyToStudyList() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (characters: string[]) => {
      const updatedRecords =
        await services.progressService.addManyToStudyList(characters);
      if (updatedRecords.length > 0) {
        await invalidateProgressQueries(queryClient);
      }
      return updatedRecords;
    },
  });
}

export function useBulkAddToStudyList() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (characters: string[]): Promise<ProgressSnapshotEntry[]> => {
      const { updatedRecords, snapshot } =
        await services.progressService.bulkAddToStudyList(characters);
      if (updatedRecords.length > 0) {
        await invalidateProgressQueries(queryClient);
      }
      return snapshot;
    },
  });
}

export function useSubmitReviewOutcome() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      character,
      rating,
      isRetry = false,
      durationMs,
    }: {
      character: string;
      rating: ReviewRating;
      isRetry?: boolean;
      durationMs?: number;
    }): Promise<SubmitReviewResult> => {
      const result = await services.reviewService.submitAnswer(
        character,
        rating,
        isRetry,
        durationMs
      );
      void invalidateStudyQueries(queryClient);
      return result;
    },
  });
}

export function useRestoreReviewAnswer() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (snapshot: ReviewAnswerSnapshot) => {
      await services.reviewService.restoreAnswer(snapshot);
      void invalidateStudyQueries(queryClient);
    },
  });
}

export function useRecordQuizCompletion() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      answeredCount,
      encounteredCharacters = [],
      historyEntries = [],
    }: {
      answeredCount: number;
      encounteredCharacters?: readonly string[];
      historyEntries?: readonly Omit<QuizLog, 'id'>[];
    }): Promise<string[]> => {
      const result = await services.quizService.recordCompletion(
        answeredCount,
        encounteredCharacters,
        historyEntries
      );
      await invalidateStudyQueries(queryClient);
      return result.newlyLearnedCharacters;
    },
  });
}

export function useBackupActions() {
  const services = useAppServices();
  const queryClient = useQueryClient();
  const resetLibraryView = useUiStore((s) => s.resetLibraryView);

  const exportBackupJson = useCallback(async () => {
    const [user, progress, quizHistory, reviewLogs] = await Promise.all([
      services.userService.get(),
      services.progressService.getAll(),
      services.quizService.getAllHistory(),
      services.reviewService.getAllReviewLogs(),
    ]);
    return services.backupService.exportFromState(
      user,
      progress,
      quizHistory,
      reviewLogs
    );
  }, [services]);

  const markBackupExported = useCallback(async () => {
    const updated = await services.backupService.markExported();
    queryClient.setQueryData(queryKeys.user, updated);
    await queryClient.invalidateQueries({ queryKey: queryKeys.homeOverview });
  }, [queryClient, services]);

  const importBackupJson = useCallback(
    async (raw: string): Promise<{ ok: true } | { ok: false; error: string }> => {
      const result = await services.backupService.importBackup(raw);
      if (!result.ok) {
        return result;
      }
      queryClient.setQueryData(queryKeys.user, result.user);
      resetLibraryView();
      await invalidateStudyQueries(queryClient);
      return { ok: true };
    },
    [queryClient, resetLibraryView, services]
  );

  const resetAllData = useCallback(async () => {
    const fresh = await services.backupService.resetAllData();
    queryClient.setQueryData(queryKeys.user, fresh.user);
    queryClient.setQueryData(queryKeys.progressAll, {});
    queryClient.setQueryData(queryKeys.reviewLogs, []);
    resetLibraryView();
    await invalidateStudyQueries(queryClient);
  }, [queryClient, resetLibraryView, services]);

  return {
    exportBackupJson,
    markBackupExported,
    importBackupJson,
    resetAllData,
  };
}
