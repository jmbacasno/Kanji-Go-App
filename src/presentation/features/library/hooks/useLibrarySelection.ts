import { useCallback, useEffect, useRef, useState } from 'react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import type { MasteryStatus } from '@/domain/entities/progress';
import { toast } from '@/presentation/components/ui/primitives';
import {
  useBulkAddToStudyList,
  useBulkSetStatus,
  useRestoreProgressSnapshot,
} from '@/presentation/hooks/useStudyMutations';

const LONG_PRESS_MS = 450;
const LONG_PRESS_MOVE_THRESHOLD_PX = 8;

const STATUS_LABELS: Record<MasteryStatus, string> = {
  new: 'New',
  learning: 'Learning',
  mastered: 'Mastered',
};

export function useLibrarySelection() {
  const { mutateAsync: bulkSetStatus } = useBulkSetStatus();
  const { mutateAsync: bulkAddToStudyList } = useBulkAddToStudyList();
  const { mutateAsync: restoreProgressSnapshot } =
    useRestoreProgressSnapshot();

  const [multiSelectMode, setMultiSelectMode] = useState<boolean>(false);
  const [selectedCharacters, setSelectedCharacters] = useState<Set<string>>(
    () => new Set()
  );

  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const toggleSelection = useCallback((character: string) => {
    setSelectedCharacters((prev) => {
      const next = new Set(prev);
      if (next.has(character)) next.delete(character);
      else next.add(character);
      return next;
    });
  }, []);

  const toggleGroupSelection = useCallback((items: readonly KanjiEntry[]) => {
    setSelectedCharacters((prev) => {
      const allSelected =
        items.length > 0 && items.every((k) => prev.has(k.character));
      const next = new Set(prev);
      if (allSelected) {
        for (const item of items) next.delete(item.character);
      } else {
        for (const item of items) next.add(item.character);
      }
      return next;
    });
  }, []);

  const selectAll = useCallback((items: readonly KanjiEntry[]) => {
    setSelectedCharacters(new Set(items.map((k) => k.character)));
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedCharacters(new Set());
  }, []);

  const exitMultiSelect = useCallback(() => {
    setMultiSelectMode(false);
    setSelectedCharacters(new Set());
  }, []);

  const toggleMultiSelectMode = useCallback(() => {
    setMultiSelectMode((prev) => {
      if (prev) {
        setSelectedCharacters(new Set());
      }
      return !prev;
    });
  }, []);

  const cancelLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  }, []);

  const startLongPress = useCallback(
    (character: string, clientX: number, clientY: number) => {
      if (multiSelectMode) return;
      cancelLongPress();
      longPressOriginRef.current = { x: clientX, y: clientY };
      longPressTimerRef.current = window.setTimeout(() => {
        suppressNextClickRef.current = true;
        setMultiSelectMode(true);
        setSelectedCharacters(new Set([character]));
        longPressTimerRef.current = null;
      }, LONG_PRESS_MS);
    },
    [multiSelectMode, cancelLongPress]
  );

  const moveLongPress = useCallback(
    (clientX: number, clientY: number) => {
      const origin = longPressOriginRef.current;
      if (!origin) return;
      if (
        Math.hypot(clientX - origin.x, clientY - origin.y) >
        LONG_PRESS_MOVE_THRESHOLD_PX
      ) {
        cancelLongPress();
      }
    },
    [cancelLongPress]
  );

  const consumeSuppressedClick = useCallback(() => {
    if (!suppressNextClickRef.current) return false;
    suppressNextClickRef.current = false;
    return true;
  }, []);

  const handleBulkUpdate = useCallback(
    async (status: MasteryStatus) => {
      const characters = Array.from(selectedCharacters);
      if (characters.length === 0) return;

      const snapshot = await bulkSetStatus({ characters, status });
      const label = STATUS_LABELS[status];
      const extra =
        status === 'mastered'
          ? ' (reviews spread over weeks)'
          : status === 'new'
            ? ' (removed from reviews)'
            : '';

      toast.success(`${characters.length} kanji marked ${label}${extra}.`, {
        action: {
          label: 'Undo',
          onClick: () => {
            void restoreProgressSnapshot(snapshot);
          },
        },
      });
      exitMultiSelect();
    },
    [selectedCharacters, bulkSetStatus, restoreProgressSnapshot, exitMultiSelect]
  );

  const handleBulkAddToStudyList = useCallback(async () => {
    const characters = Array.from(selectedCharacters);
    if (characters.length === 0) return;

    const snapshot = await bulkAddToStudyList(characters);
    if (snapshot.length === 0) {
      exitMultiSelect();
      return;
    }

    toast.success(
      `${snapshot.length} kanji added to Study List (marked Learning).`,
      {
        action: {
          label: 'Undo',
          onClick: () => {
            void restoreProgressSnapshot(snapshot);
          },
        },
      }
    );
    exitMultiSelect();
  }, [
    selectedCharacters,
    bulkAddToStudyList,
    restoreProgressSnapshot,
    exitMultiSelect,
  ]);

  return {
    multiSelectMode,
    selectedCharacters,
    toggleSelection,
    toggleGroupSelection,
    selectAll,
    clearSelection,
    exitMultiSelect,
    toggleMultiSelectMode,
    startLongPress,
    moveLongPress,
    cancelLongPress,
    consumeSuppressedClick,
    handleBulkUpdate,
    handleBulkAddToStudyList,
  };
}
