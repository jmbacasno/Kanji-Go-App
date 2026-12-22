import { useCallback } from 'react';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { UpdateSettingsInput } from '@/application/services/SettingsService';
import type { UpdateUserInput } from '@/application/services/UserService';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { KanjiProgressRecord } from '@/domain/entities/progress';
import type { Settings } from '@/domain/entities/settings';
import type { UserRecord } from '@/domain/entities/user';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useUiStore } from '@/presentation/stores/useUiStore';

const EMPTY_KANJI_LIST: KanjiEntry[] = [];
const EMPTY_PROGRESS_MAP: Record<string, KanjiProgressRecord> = {};

export function useAppBootstrap() {
  const services = useAppServices();
  const query = useQuery({
    queryKey: queryKeys.bootstrap,
    queryFn: async () => {
      await services.initialize();
      return true;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });

  return {
    hydrated: Boolean(query.data),
    isBooting: query.isLoading,
    error: query.error,
  };
}

export function useUserQuery() {
  const services = useAppServices();
  const { hydrated } = useAppBootstrap();
  const query = useQuery<UserRecord>({
    queryKey: queryKeys.user,
    queryFn: () => services.userService.get(),
    enabled: hydrated,
  });

  return {
    ...query,
    user: query.data ?? services.defaultUser,
    hydrated: hydrated && query.isFetched,
  };
}

export function useSettingsQuery() {
  const services = useAppServices();
  const { hydrated } = useAppBootstrap();
  const query = useQuery<Settings>({
    queryKey: queryKeys.settings,
    queryFn: () => services.settingsService.get(),
    enabled: hydrated,
  });

  return {
    ...query,
    settings: query.data ?? services.defaultSettings,
    hydrated: hydrated && query.isFetched,
  };
}

export function useKanjiListQuery() {
  const services = useAppServices();
  const { hydrated } = useAppBootstrap();
  const query = useQuery<KanjiEntry[]>({
    queryKey: queryKeys.kanjiAll,
    queryFn: () => services.kanjiService.getAll(),
    enabled: hydrated,
    staleTime: Infinity,
  });

  return {
    ...query,
    kanjiList: query.data ?? EMPTY_KANJI_LIST,
  };
}

export function useProgressMapQuery() {
  const services = useAppServices();
  const { hydrated } = useAppBootstrap();
  const query = useQuery<Record<string, KanjiProgressRecord>>({
    queryKey: queryKeys.progressAll,
    queryFn: () => services.progressService.getAll(),
    enabled: hydrated,
  });

  const progress = query.data ?? EMPTY_PROGRESS_MAP;

  const getProgressRecord = useCallback(
    (character: string): KanjiProgressRecord =>
      progress[character] ?? services.createDefaultProgressRecord(character),
    [progress, services]
  );

  return {
    ...query,
    progress,
    getProgressRecord,
  };
}

export function useUpdateUser() {
  const services = useAppServices();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (partial: UpdateUserInput) =>
      services.userService.update(partial),
    onSuccess: (nextUser) => {
      queryClient.setQueryData(queryKeys.user, nextUser);
    },
  });
}

export function useUpdateSettings() {
  const services = useAppServices();
  const queryClient = useQueryClient();
  const resetLibraryLevel = useUiStore((s) => s.resetLibraryLevel);

  return useMutation({
    mutationFn: (partial: UpdateSettingsInput) =>
      services.settingsService.update(partial),
    onSuccess: (nextSettings, partial) => {
      queryClient.setQueryData(queryKeys.settings, nextSettings);
      if (partial.goalType !== undefined) {
        resetLibraryLevel();
      }
      if (
        partial.goalType !== undefined ||
        partial.dailyReviewTarget !== undefined
      ) {
        void Promise.all([
          queryClient.invalidateQueries({ queryKey: queryKeys.homeOverview }),
          queryClient.invalidateQueries({ queryKey: queryKeys.studyStats }),
          queryClient.invalidateQueries({ queryKey: queryKeys.reviewDayState }),
          queryClient.invalidateQueries({ queryKey: queryKeys.kanjiLibrary }),
        ]);
      }
    },
  });
}
