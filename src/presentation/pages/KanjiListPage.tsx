import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowDownWideNarrow,
  ArrowUpDown,
  ArrowUpNarrowWide,
  BookmarkPlus,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import type {
  KanjiEntry,
  LibraryGroupBy,
  LibraryLevelFilter,
  LibrarySortDirection,
  LibrarySortOption,
  LibraryStatusFilter,
  LibraryStudyListFilter,
} from '@/domain/entities/kanji';
import type {
  MasteryStatus,
  ProgressSnapshotEntry,
} from '@/domain/entities/progress';
import {
  ComponentPickerPanel,
  formatComponentChipLabel,
} from '@/presentation/components/ComponentPickerPanel';
import {
  LibraryFilterSheet,
  type FilterSheetTab,
} from '@/presentation/components/LibraryFilterSheet';
import {
  Button,
  Card,
  CardContent,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
  Select,
  SelectItem,
  SelectListBox,
  SelectPopover,
  SelectTrigger,
  SelectValue,
} from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useAppBootstrap,
  useProgressMapQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useResponsiveGridMetrics } from '@/presentation/hooks/useResponsiveGridMetrics';
import {
  useBulkAddToStudyList,
  useBulkSetStatus,
  useRestoreProgressSnapshot,
} from '@/presentation/hooks/useStudyMutations';
import { useUiStore } from '@/presentation/stores/useUiStore';
import {
  formatLevelFilterOptionLabel,
  getLevelFilterBaseLabel,
} from '@/presentation/utils/goalUi';
import {
  groupKanjiEntries,
  LIBRARY_GROUP_LABELS,
  LIBRARY_GROUP_OPTIONS,
} from '@/presentation/utils/libraryGrouping';

const LONG_PRESS_MS = 450;

type VirtualLibraryRow =
  | {
      kind: 'header';
      key: string;
      label: string;
      items: KanjiEntry[];
      isCollapsed: boolean;
      isFirst: boolean;
      height: number;
    }
  | {
      kind: 'row';
      key: string;
      items: KanjiEntry[];
      height: number;
    };

const STATUS_LABELS: Record<MasteryStatus, string> = {
  new: 'New',
  learning: 'Learning',
  mastered: 'Mastered',
};

const SORT_LABELS: Record<LibrarySortOption, string> = {
  frequency: 'Frequency',
  'stroke-count': 'Stroke count',
  'recently-updated': 'Recently updated',
};

function getDefaultSortDirection(
  sortBy: LibrarySortOption
): LibrarySortDirection {
  return sortBy === 'recently-updated' ? 'desc' : 'asc';
}

const TILE_CLASSES_BY_STATUS: Record<MasteryStatus, string> = {
  mastered:
    'border border-[#4C6632] bg-[#4C6632] text-white hover:bg-[#3F5628]',
  learning:
    'border-2 border-dashed border-[#23406B] dark:border-[#6D94CE] bg-[#23406B]/[0.05] dark:bg-[#23406B]/15 text-foreground hover:bg-[#23406B]/10',
  new: 'border border-border bg-card text-card-foreground hover:border-[#23406B]',
};

interface UndoToastState {
  message: string;
  snapshot: ProgressSnapshotEntry[];
}

export function KanjiListPage() {
  const { kanjiService } = useAppServices();
  const { hydrated } = useAppBootstrap();
  const { getProgressRecord } = useProgressMapQuery();
  const libraryView = useUiStore((s) => s.libraryView);
  const setLibraryView = useUiStore((s) => s.setLibraryView);
  const { mutateAsync: bulkSetStatus } = useBulkSetStatus();
  const { mutateAsync: bulkAddToStudyList } = useBulkAddToStudyList();
  const { mutateAsync: restoreProgressSnapshot } =
    useRestoreProgressSnapshot();

  const [multiSelectMode, setMultiSelectMode] = useState<boolean>(false);
  const [selectedCharacters, setSelectedCharacters] = useState<Set<string>>(() => new Set());
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const [sheetTab, setSheetTab] = useState<FilterSheetTab>('filter');
  const [componentMenuOpen, setComponentMenuOpen] = useState<boolean>(false);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(() => new Set());
  const [undoToast, setUndoToast] = useState<UndoToastState | null>(null);

  const componentMenuRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);
  const initialScrollYRef = useRef<number>(libraryView.scrollY);
  const scrollRestoredRef = useRef<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get('filter');
  const componentParam = searchParams.get('component');

  useEffect(() => {
    if (filterParam === 'study-list') {
      setLibraryView({
        studyList: 'in',
        level: 'all',
        status: 'all',
        components: [],
        levelInitialized: true,
        scrollY: 0,
      });
      setSearchParams({}, { replace: true });
    } else if (componentParam) {
      setLibraryView({
        components: [componentParam],
        query: '',
        levelInitialized: true,
        scrollY: 0,
      });
      setSearchParams({}, { replace: true });
    }
  }, [filterParam, componentParam, setLibraryView, setSearchParams]);

  useEffect(() => {
    if (!componentMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        componentMenuRef.current &&
        !componentMenuRef.current.contains(e.target as Node)
      ) {
        setComponentMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setComponentMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [componentMenuOpen]);

  const requestedLevel =
    filterParam === 'study-list'
      ? 'all'
      : libraryView.levelInitialized
        ? libraryView.level
        : undefined;

  const kanjiQuery = useQuery({
    queryKey: [
      ...queryKeys.kanjiLibrary,
      libraryView.query,
      requestedLevel ?? 'goal-default',
      libraryView.status,
      libraryView.studyList,
      libraryView.components.join('|'),
      libraryView.sortBy,
      libraryView.sortDirection,
    ],
    queryFn: () =>
      kanjiService.getWithFilters({
        query: libraryView.query,
        level: requestedLevel,
        status: libraryView.status,
        studyList: libraryView.studyList,
        components: libraryView.components,
        sortBy: libraryView.sortBy,
        sortDirection: libraryView.sortDirection,
      }),
    enabled:
      hydrated &&
      filterParam !== 'study-list' &&
      !componentParam,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (
      kanjiQuery.data &&
      !libraryView.levelInitialized &&
      filterParam !== 'study-list' &&
      !componentParam
    ) {
      setLibraryView({
        level: kanjiQuery.data.defaultLevel,
        levelInitialized: true,
      });
    }
  }, [
    kanjiQuery.data,
    libraryView.levelInitialized,
    filterParam,
    componentParam,
    setLibraryView,
  ]);

  const levelOptions = useMemo(
    () => kanjiQuery.data?.levelOptions ?? [],
    [kanjiQuery.data]
  );
  const componentOptions = useMemo(
    () => kanjiQuery.data?.componentOptions ?? [],
    [kanjiQuery.data]
  );
  const defaultLevel = kanjiQuery.data?.defaultLevel ?? 'all';
  const activeLevel = libraryView.levelInitialized
    ? libraryView.level
    : defaultLevel;

  const filteredKanji = useMemo(
    () => kanjiQuery.data?.items ?? [],
    [kanjiQuery.data]
  );
  const totalCount = kanjiQuery.data?.totalCount ?? 0;

  const isGrouped = libraryView.groupBy !== 'none';

  const groupedKanji = useMemo(
    () =>
      isGrouped
        ? groupKanjiEntries(
            filteredKanji,
            libraryView.groupBy,
            (character) => getProgressRecord(character).status
          )
        : [],
    [filteredKanji, libraryView.groupBy, isGrouped, getProgressRecord]
  );

  const isInitialLoading = !kanjiQuery.data;

  const {
    setContainerEl: setGridContainerEl,
    columns,
    gap,
    tileHeight,
    scrollMargin,
  } = useResponsiveGridMetrics(
    `${libraryView.groupBy}-${libraryView.status}-${libraryView.studyList}-${libraryView.components.length}-${isInitialLoading}-${activeLevel}`
  );

  const virtualRows: VirtualLibraryRow[] = useMemo(() => {
    const rowHeight = tileHeight + gap;
    if (!isGrouped) {
      const rows: VirtualLibraryRow[] = [];
      for (let i = 0; i < filteredKanji.length; i += columns) {
        const slice = filteredKanji.slice(i, i + columns);
        rows.push({
          kind: 'row',
          key: `row-${slice[0].character}-${i}`,
          items: slice,
          height: rowHeight,
        });
      }
      return rows;
    }

    const rows: VirtualLibraryRow[] = [];
    groupedKanji.forEach((group, groupIndex) => {
      const isCollapsed = collapsedGroups.has(group.key);
      const isFirst = groupIndex === 0;
      rows.push({
        kind: 'header',
        key: `header-${group.key}`,
        label: group.label,
        items: group.items,
        isCollapsed,
        isFirst,
        height: isFirst ? 52 : 64,
      });
      if (!isCollapsed) {
        for (let i = 0; i < group.items.length; i += columns) {
          const slice = group.items.slice(i, i + columns);
          rows.push({
            kind: 'row',
            key: `row-${group.key}-${i}`,
            items: slice,
            height: rowHeight,
          });
        }
      }
    });
    return rows;
  }, [isGrouped, filteredKanji, groupedKanji, collapsedGroups, columns, gap, tileHeight]);

  const rowVirtualizer = useWindowVirtualizer({
    count: virtualRows.length,
    estimateSize: (index) => virtualRows[index]?.height ?? tileHeight + gap,
    getItemKey: (index) => virtualRows[index]?.key ?? String(index),
    scrollMargin,
    overscan: 6,
  });

  useLayoutEffect(() => {
    if (scrollRestoredRef.current || !kanjiQuery.data) return;
    scrollRestoredRef.current = true;
    if (initialScrollYRef.current > 0) {
      window.scrollTo({ top: initialScrollYRef.current, behavior: 'auto' });
    }
  }, [kanjiQuery.data]);

  useEffect(() => {
    let rafId = 0;
    const handleScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        setLibraryView({ scrollY: window.scrollY });
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [setLibraryView]);

  useEffect(() => {
    return () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  const updateFilterState = (partial: {
    query?: string;
    level?: LibraryLevelFilter;
    status?: LibraryStatusFilter;
    studyList?: LibraryStudyListFilter;
    components?: string[];
    sortBy?: LibrarySortOption;
    sortDirection?: LibrarySortDirection;
    groupBy?: LibraryGroupBy;
  }) => {
    if (partial.groupBy !== undefined && partial.groupBy !== libraryView.groupBy) {
      setCollapsedGroups(new Set());
    }
    setLibraryView({
      ...partial,
      scrollY: 0,
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const toggleGroupCollapsed = (groupKey: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const handleToggleGroupSelection = (items: readonly KanjiEntry[]) => {
    const allSelected =
      items.length > 0 && items.every((k) => selectedCharacters.has(k.character));
    setSelectedCharacters((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const item of items) next.delete(item.character);
      } else {
        for (const item of items) next.add(item.character);
      }
      return next;
    });
  };

  const handleToggleComponent = (component: string) => {
    const next = libraryView.components.includes(component)
      ? libraryView.components.filter((item) => item !== component)
      : [...libraryView.components, component];
    updateFilterState({ components: next });
  };

  const handleClearFilters = () => {
    updateFilterState({
      query: '',
      level: 'all',
      status: 'all',
      studyList: 'all',
      components: [],
      sortBy: 'frequency',
      sortDirection: 'asc',
      groupBy: 'none',
    });
  };

  const toggleSelection = (character: string) => {
    setSelectedCharacters((prev) => {
      const next = new Set(prev);
      if (next.has(character)) next.delete(character);
      else next.add(character);
      return next;
    });
  };

  const exitMultiSelect = () => {
    setMultiSelectMode(false);
    setSelectedCharacters(new Set());
  };

  const handleBulkUpdate = async (status: MasteryStatus) => {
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

    setUndoToast({
      message: `${characters.length} kanji marked ${label}${extra}.`,
      snapshot,
    });
    exitMultiSelect();
  };

  const handleBulkAddToStudyList = async () => {
    const characters = Array.from(selectedCharacters);
    if (characters.length === 0) return;

    const snapshot = await bulkAddToStudyList(characters);
    if (snapshot.length === 0) {
      exitMultiSelect();
      return;
    }

    setUndoToast({
      message: `${snapshot.length} kanji added to Study List (marked Learning).`,
      snapshot,
    });
    exitMultiSelect();
  };

  const handleUndo = async () => {
    if (!undoToast) return;
    await restoreProgressSnapshot(undoToast.snapshot);
    setUndoToast(null);
  };

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressOriginRef.current = null;
  };

  const startLongPress = (
    character: string,
    clientX: number,
    clientY: number
  ) => {
    if (multiSelectMode) return;
    cancelLongPress();
    longPressOriginRef.current = { x: clientX, y: clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      suppressNextClickRef.current = true;
      setMultiSelectMode(true);
      setSelectedCharacters(new Set([character]));
      longPressTimerRef.current = null;
    }, LONG_PRESS_MS);
  };

  const activeLevelOption = levelOptions.find((o) => o.value === activeLevel);
  const componentOptionsByKey = useMemo(
    () => new Map(componentOptions.map((opt) => [opt.component, opt])),
    [componentOptions]
  );
  const hasComponentFilter = libraryView.components.length > 0;
  const isSearchingAcrossAllLevels =
    libraryView.query.trim().length > 0 && activeLevel !== 'all';
  const isFilteringComponentsAcrossAllLevels =
    !isSearchingAcrossAllLevels &&
    hasComponentFilter &&
    activeLevel !== 'all';

  const activeMobileChips: {
    key: string;
    label: string;
    onRemove: () => void;
  }[] = [];

  if (libraryView.studyList !== 'all') {
    activeMobileChips.push({
      key: 'study-list',
      label:
        libraryView.studyList === 'in'
          ? 'In Study List'
          : 'Not in Study List',
      onRemove: () => updateFilterState({ studyList: 'all' }),
    });
  }
  for (const key of libraryView.components) {
    const opt = componentOptionsByKey.get(key);
    activeMobileChips.push({
      key: `component-${key}`,
      label: opt ? `Part: ${formatComponentChipLabel(opt)}` : `Part: ${key}`,
      onRemove: () => handleToggleComponent(key),
    });
  }
  if (
    activeLevel !== 'all' &&
    !libraryView.query.trim() &&
    !hasComponentFilter
  ) {
    activeMobileChips.push({
      key: 'level',
      label: activeLevelOption
        ? getLevelFilterBaseLabel(activeLevelOption.value)
        : activeLevel,
      onRemove: () => updateFilterState({ level: 'all' }),
    });
  }
  if (libraryView.status !== 'all') {
    activeMobileChips.push({
      key: 'status',
      label: `Status: ${STATUS_LABELS[libraryView.status]}`,
      onRemove: () => updateFilterState({ status: 'all' }),
    });
  }
  if (libraryView.sortBy !== 'frequency' || libraryView.sortDirection !== 'asc') {
    const dirLabel = libraryView.sortDirection === 'asc' ? 'Asc' : 'Desc';
    activeMobileChips.push({
      key: 'sort',
      label: `Sort: ${SORT_LABELS[libraryView.sortBy]} (${dirLabel})`,
      onRemove: () =>
        updateFilterState({ sortBy: 'frequency', sortDirection: 'asc' }),
    });
  }
  if (libraryView.groupBy !== 'none') {
    activeMobileChips.push({
      key: 'group',
      label: `Group: ${LIBRARY_GROUP_LABELS[libraryView.groupBy]}`,
      onRemove: () => updateFilterState({ groupBy: 'none' }),
    });
  }

  const renderKanjiTile = (kanji: KanjiEntry) => {
    const rec = getProgressRecord(kanji.character);
    const statusLabel = STATUS_LABELS[rec.status];
    const isSelected = selectedCharacters.has(kanji.character);

    const tileClass = `relative flex flex-col items-center justify-between rounded-lg p-2 sm:p-2.5 h-[72px] sm:h-[88px] select-none transition-colors ${
      TILE_CLASSES_BY_STATUS[rec.status]
    } ${
      isSelected
        ? 'ring-2 ring-[#C83E3B] ring-offset-1 ring-offset-[#FAF8F4] dark:ring-offset-[#141311]'
        : ''
    }`;

    const accessibleLabel = `${kanji.character}, ${
      kanji.meanings[0] ?? ''
    }, ${statusLabel}`;

    const tileBody = (
      <>
        {multiSelectMode && (
          <span
            aria-hidden="true"
            className={`absolute top-1 right-1 w-4 h-4 rounded flex items-center justify-center border ${
              isSelected
                ? 'border-[#C83E3B] bg-[#C83E3B] text-white'
                : rec.status === 'mastered'
                  ? 'border-white/70 bg-black/15'
                  : 'border-[#B8B0A0] bg-white/80 dark:bg-[#141311]/70'
            }`}
          >
            {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
          </span>
        )}

        <span className="hidden sm:block text-[10px] leading-none opacity-75 self-start font-mono tabular-nums">
          {kanji.level ?? `G${kanji.grade}`}
        </span>

        <span className="font-display text-2xl sm:text-3xl font-bold leading-none my-auto">
          {kanji.character}
        </span>

        <span
          className={`text-[10px] sm:text-[11px] leading-tight truncate max-w-full ${
            rec.status === 'mastered'
              ? 'text-white/90'
              : 'text-[#5E5A52] dark:text-[#A39E93]'
          }`}
        >
          {kanji.meanings[0] ?? ''}
        </span>
      </>
    );

    if (multiSelectMode) {
      return (
        <Button
          key={kanji.character}
          variant="outline"
          aria-label={accessibleLabel}
          aria-pressed={isSelected}
          onPress={() => {
            if (suppressNextClickRef.current) {
              suppressNextClickRef.current = false;
              return;
            }
            toggleSelection(kanji.character);
          }}
          className={tileClass}
        >
          {tileBody}
        </Button>
      );
    }

    return (
      <Link
        key={kanji.character}
        to={`/kanji/${encodeURIComponent(kanji.character)}`}
        aria-label={accessibleLabel}
        onPointerDown={(e) => {
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          startLongPress(kanji.character, e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          const origin = longPressOriginRef.current;
          if (!origin) return;
          const dx = e.clientX - origin.x;
          const dy = e.clientY - origin.y;
          if (Math.hypot(dx, dy) > 8) cancelLongPress();
        }}
        onPointerUp={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onContextMenu={(e) => {
          e.preventDefault();
        }}
        onClick={(e) => {
          if (suppressNextClickRef.current) {
            e.preventDefault();
            suppressNextClickRef.current = false;
            return;
          }
          setLibraryView({ scrollY: window.scrollY });
        }}
        className={tileClass}
      >
        {tileBody}
      </Link>
    );
  };

  return (
    <div className={multiSelectMode || undoToast ? 'pb-24 md:pb-20 space-y-4' : 'space-y-4'}>
      <header className="sticky top-0 z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 pt-2 pb-3 bg-background/95 backdrop-blur-md border-b border-border space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap">
              漢字一覧
            </h1>
            <span className="font-mono text-xs tabular-nums text-muted-foreground whitespace-nowrap">
              {isInitialLoading
                ? '...'
                : `${filteredKanji.length}${filteredKanji.length !== totalCount ? ` / ${totalCount}` : ''}`}
            </span>
          </div>

          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                setSheetTab('filter');
                setSheetOpen(true);
              }}
              className="min-h-[40px] px-3 text-xs whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Filter</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              onPress={() => {
                setSheetTab('sort');
                setSheetOpen(true);
              }}
              className="min-h-[40px] px-3 text-xs whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sort</span>
            </Button>

            <Button
              variant={multiSelectMode ? 'default' : 'outline'}
              size="sm"
              aria-pressed={multiSelectMode}
              onPress={() => {
                if (multiSelectMode) exitMultiSelect();
                else setMultiSelectMode(true);
              }}
              className={`min-h-[40px] px-3 text-xs whitespace-nowrap ${
                multiSelectMode
                  ? 'border-[#C83E3B] bg-[#C83E3B] text-white hover:bg-[#AE322F]'
                  : ''
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{multiSelectMode ? 'Done' : 'Select'}</span>
            </Button>
          </div>
        </div>

        <div className="md:hidden">
          <InputGroup className="h-10 bg-card">
            <InputGroupAddon align="inline-start">
              <Search className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              value={libraryView.query}
              onChange={(e) => updateFilterState({ query: e.target.value })}
              placeholder="Search kanji, meaning, kana or romaji..."
              aria-label="Search kanji, meaning, kana or romaji"
              className="text-sm"
            />
            {libraryView.query && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  onPress={() => updateFilterState({ query: '' })}
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </div>

        <div className="hidden md:flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[180px]">
            <InputGroup className="h-10 bg-card">
              <InputGroupAddon align="inline-start">
                <Search className="w-4 h-4 text-muted-foreground" aria-hidden="true" />
              </InputGroupAddon>
              <InputGroupInput
                type="text"
                value={libraryView.query}
                onChange={(e) => updateFilterState({ query: e.target.value })}
                placeholder="Search kanji, meaning, kana or romaji..."
                aria-label="Search kanji, meaning, kana or romaji"
                className="text-sm"
              />
              {libraryView.query && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onPress={() => updateFilterState({ query: '' })}
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>

          <Select
            aria-label="Filter by level"
            selectedKey={activeLevel}
            onSelectionChange={(key) => {
              if (key != null) {
                updateFilterState({ level: String(key) as LibraryLevelFilter });
              }
            }}
            className="w-auto shrink-0"
          >
            <SelectTrigger className="h-10 px-3 text-xs font-medium bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectPopover className="min-w-[180px]">
              <SelectListBox>
                {levelOptions.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    id={opt.value}
                    textValue={formatLevelFilterOptionLabel(opt)}
                  >
                    {formatLevelFilterOptionLabel(opt)}
                  </SelectItem>
                ))}
              </SelectListBox>
            </SelectPopover>
          </Select>

          <Select
            aria-label="Filter by status"
            selectedKey={libraryView.status}
            onSelectionChange={(key) => {
              if (key != null) {
                updateFilterState({ status: String(key) as LibraryStatusFilter });
              }
            }}
            className="w-auto shrink-0"
          >
            <SelectTrigger className="h-10 px-3 text-xs font-medium bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectPopover className="min-w-[160px]">
              <SelectListBox>
                <SelectItem id="all" textValue="Status: All">
                  Status: All
                </SelectItem>
                <SelectItem id="new" textValue="New">
                  New
                </SelectItem>
                <SelectItem id="learning" textValue="Learning">
                  Learning
                </SelectItem>
                <SelectItem id="mastered" textValue="Mastered">
                  Mastered
                </SelectItem>
              </SelectListBox>
            </SelectPopover>
          </Select>

          <Select
            aria-label="Filter by study list"
            selectedKey={libraryView.studyList}
            onSelectionChange={(key) => {
              if (key != null) {
                updateFilterState({
                  studyList: String(key) as LibraryStudyListFilter,
                });
              }
            }}
            className="w-auto shrink-0"
          >
            <SelectTrigger className="h-10 px-3 text-xs font-medium bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectPopover className="min-w-[180px]">
              <SelectListBox>
                <SelectItem id="all" textValue="Study List: All">
                  Study List: All
                </SelectItem>
                <SelectItem id="in" textValue="In Study List">
                  In Study List
                </SelectItem>
                <SelectItem id="not-in" textValue="Not in Study List">
                  Not in Study List
                </SelectItem>
              </SelectListBox>
            </SelectPopover>
          </Select>

          <div ref={componentMenuRef} className="relative shrink-0">
            <Button
              variant="outline"
              aria-haspopup="dialog"
              aria-expanded={componentMenuOpen}
              onPress={() => {
                setComponentMenuOpen((open) => !open);
              }}
              className={`h-10 px-3 text-xs font-medium whitespace-nowrap ${
                hasComponentFilter
                  ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B] dark:text-[#F06B68] hover:bg-[#C83E3B]/15 hover:text-[#C83E3B] dark:hover:text-[#F06B68]'
                  : 'bg-card hover:border-[#23406B]'
              }`}
            >
              <span>
                {hasComponentFilter
                  ? `Parts: ${libraryView.components.length}`
                  : 'Components'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  componentMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </Button>

            {componentMenuOpen && (
              <div
                role="dialog"
                aria-label="Filter by components"
                className="absolute right-0 top-[calc(100%+8px)] z-40 w-[380px] rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl p-4"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-popover-foreground">
                      Filter by components
                    </h2>
                    <p className="text-[11px] text-muted-foreground">
                      Combine multiple parts to narrow kanji across all levels
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onPress={() => setComponentMenuOpen(false)}
                    aria-label="Close component picker"
                    className="text-muted-foreground"
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <ComponentPickerPanel
                  options={componentOptions}
                  selectedComponents={libraryView.components}
                  matchCount={filteredKanji.length}
                  compact
                  onToggle={handleToggleComponent}
                  onClear={() => updateFilterState({ components: [] })}
                />
              </div>
            )}
          </div>

          <div className="inline-flex items-center shrink-0">
            <Select
              aria-label="Sort kanji"
              selectedKey={libraryView.sortBy}
              onSelectionChange={(key) => {
                if (key != null) {
                  const nextSort = String(key) as LibrarySortOption;
                  updateFilterState({
                    sortBy: nextSort,
                    sortDirection: getDefaultSortDirection(nextSort),
                  });
                }
              }}
              className="w-auto"
            >
              <SelectTrigger className="h-10 pl-3 pr-2 rounded-r-none text-xs font-medium bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectPopover className="min-w-[190px]">
                <SelectListBox>
                  <SelectItem id="frequency" textValue="Sort: Frequency">
                    Sort: Frequency
                  </SelectItem>
                  <SelectItem id="stroke-count" textValue="Sort: Stroke count">
                    Sort: Stroke count
                  </SelectItem>
                  <SelectItem
                    id="recently-updated"
                    textValue="Sort: Recently updated"
                  >
                    Sort: Recently updated
                  </SelectItem>
                </SelectListBox>
              </SelectPopover>
            </Select>
            <Button
              variant="outline"
              size="icon"
              onPress={() =>
                updateFilterState({
                  sortDirection:
                    libraryView.sortDirection === 'asc' ? 'desc' : 'asc',
                })
              }
              aria-label={
                libraryView.sortDirection === 'asc'
                  ? 'Sort ascending — switch to descending'
                  : 'Sort descending — switch to ascending'
              }
              className="w-10 h-10 rounded-l-none border-l-0 bg-card"
            >
              {libraryView.sortDirection === 'asc' ? (
                <ArrowUpNarrowWide className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ArrowDownWideNarrow className="w-4 h-4" aria-hidden="true" />
              )}
            </Button>
          </div>

          <Select
            aria-label="Group kanji"
            selectedKey={libraryView.groupBy}
            onSelectionChange={(key) => {
              if (key != null) {
                updateFilterState({
                  groupBy: String(key) as LibraryGroupBy,
                });
              }
            }}
            className="w-auto shrink-0"
          >
            <SelectTrigger className="h-10 px-3 text-xs font-medium bg-card">
              <SelectValue />
            </SelectTrigger>
            <SelectPopover className="min-w-[180px]">
              <SelectListBox>
                {LIBRARY_GROUP_OPTIONS.map((opt) => (
                  <SelectItem
                    key={opt.value}
                    id={opt.value}
                    textValue={`Group: ${opt.label}`}
                  >
                    Group: {opt.label}
                  </SelectItem>
                ))}
              </SelectListBox>
            </SelectPopover>
          </Select>

          <Button
            variant={multiSelectMode ? 'default' : 'outline'}
            aria-pressed={multiSelectMode}
            onPress={() => {
              if (multiSelectMode) exitMultiSelect();
              else setMultiSelectMode(true);
            }}
            className={`h-10 px-4 text-xs font-medium whitespace-nowrap shrink-0 ${
              multiSelectMode
                ? 'border-[#C83E3B] bg-[#C83E3B] text-white hover:bg-[#AE322F]'
                : 'bg-card hover:border-[#23406B]'
            }`}
          >
            <CheckSquare className="w-4 h-4" aria-hidden="true" />
            <span>{multiSelectMode ? 'Cancel' : 'Select'}</span>
          </Button>
        </div>
      </header>

      <div className="space-y-2.5">
        {activeMobileChips.length > 0 && (
          <div
            className="flex md:hidden flex-wrap items-center gap-2"
            aria-label="Active filters"
          >
            {activeMobileChips.map((chip) => (
              <Button
                key={chip.key}
                variant="outline"
                size="sm"
                onPress={chip.onRemove}
                className="min-h-[36px] px-2.5 py-1 text-xs font-medium bg-card"
              >
                <span>{chip.label}</span>
                <X className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
              </Button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-3.5 h-3.5 rounded-[4px] bg-[#4C6632] inline-block"
              />
              <span>Mastered</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-3.5 h-3.5 rounded-[4px] border-2 border-dashed border-[#23406B] dark:border-[#6D94CE] bg-[#23406B]/[0.05] inline-block"
              />
              <span>Learning</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="w-3.5 h-3.5 rounded-[4px] border border-border bg-card inline-block"
              />
              <span>New</span>
            </span>
          </div>

          {(isSearchingAcrossAllLevels ||
            isFilteringComponentsAcrossAllLevels) && (
            <span className="text-[11px] text-[#23406B] dark:text-[#6D94CE]">
              {isSearchingAcrossAllLevels
                ? 'Searching across all levels'
                : 'Filtering by components across all levels'}
            </span>
          )}
        </div>
      </div>

      {isInitialLoading ? (
        <Card className="py-10">
          <CardContent className="text-center">
            <p className="text-sm text-muted-foreground">
              Loading kanji library...
            </p>
          </CardContent>
        </Card>
      ) : filteredKanji.length === 0 ? (
        <Card className="py-10">
          <CardContent className="text-center space-y-4">
            <p className="text-sm font-medium text-card-foreground">
              No kanji match your search or filters.
            </p>
            <Button
              onPress={handleClearFilters}
              className="min-h-[44px] px-5 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-xs font-medium"
            >
              Clear filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div ref={setGridContainerEl} className="w-full">
          <div
            className="relative w-full"
            style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
          >
            {rowVirtualizer.getVirtualItems().map((vItem) => {
              const row = virtualRows[vItem.index];
              if (!row) return null;

              if (row.kind === 'header') {
                const allGroupSelected =
                  row.items.length > 0 &&
                  row.items.every((k) => selectedCharacters.has(k.character));
                const groupKey = row.key.replace(/^header-/, '');

                return (
                  <div
                    key={row.key}
                    className={`absolute left-0 top-0 w-full flex flex-col justify-end ${
                      row.isFirst ? 'pb-2' : 'pt-3 pb-2'
                    }`}
                    style={{
                      height: `${row.height}px`,
                      transform: `translateY(${vItem.start - scrollMargin}px)`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border">
                      <Button
                        variant="ghost"
                        aria-expanded={!row.isCollapsed}
                        onPress={() => toggleGroupCollapsed(groupKey)}
                        className="px-1 min-w-0 min-h-[36px] text-left text-foreground hover:bg-transparent hover:text-[#C83E3B] dark:hover:text-[#F06B68]"
                      >
                        {row.isCollapsed ? (
                          <ChevronRight
                            className="w-4 h-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronDown
                            className="w-4 h-4 shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                        )}
                        <h2 className="font-display text-sm sm:text-base font-bold truncate">
                          {row.label}
                        </h2>
                        <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0">
                          {row.items.length}
                        </span>
                      </Button>

                      {multiSelectMode && (
                        <Button
                          variant="outline"
                          size="sm"
                          onPress={() => handleToggleGroupSelection(row.items)}
                          className="min-h-[36px] px-2.5 text-xs font-medium bg-card hover:border-[#23406B] shrink-0"
                        >
                          {allGroupSelected ? 'Clear group' : 'Select group'}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={row.key}
                  className="absolute left-0 top-0 w-full grid"
                  style={{
                    height: `${row.height}px`,
                    paddingBottom: `${gap}px`,
                    columnGap: `${gap}px`,
                    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
                    transform: `translateY(${vItem.start - scrollMargin}px)`,
                  }}
                >
                  {row.items.map(renderKanjiTile)}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {sheetOpen && (
        <LibraryFilterSheet
          key={sheetTab}
          initialTab={sheetTab}
          levelOptions={levelOptions}
          componentOptions={componentOptions}
          currentLevel={activeLevel}
          currentStatus={libraryView.status}
          currentStudyList={libraryView.studyList}
          currentComponents={libraryView.components}
          currentQuery={libraryView.query}
          currentSort={libraryView.sortBy}
          currentSortDirection={libraryView.sortDirection}
          currentGroupBy={libraryView.groupBy}
          defaultLevel={defaultLevel}
          onClose={() => setSheetOpen(false)}
          onApply={(next) => updateFilterState(next)}
        />
      )}

      {undoToast && !multiSelectMode && (
        <div
          role="status"
          className="fixed left-4 right-4 bottom-20 md:bottom-5 md:left-[264px] md:right-8 z-40 mx-auto max-w-xl rounded-xl border border-border/20 bg-primary text-primary-foreground px-4 py-2.5 shadow-lg flex items-center justify-between gap-3"
        >
          <span className="text-xs font-medium">{undoToast.message}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              size="sm"
              onPress={() => {
                void handleUndo();
              }}
              className="min-h-[36px] px-3 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Undo</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onPress={() => setUndoToast(null)}
              aria-label="Dismiss"
              className="text-primary-foreground opacity-75 hover:opacity-100 hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      {multiSelectMode && (
        <div
          role="region"
          aria-label="Bulk selection actions"
          className="fixed left-0 right-0 bottom-16 md:bottom-0 md:left-60 z-40 bg-background/95 backdrop-blur-md border-t border-border px-3 sm:px-6 py-2.5 shadow-lg"
        >
          <div className="w-full flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap mr-0.5">
                {selectedCharacters.size} selected
              </span>
              <Button
                variant="outline"
                size="sm"
                isDisabled={
                  filteredKanji.length === 0 ||
                  filteredKanji.every((k) => selectedCharacters.has(k.character))
                }
                onPress={() => {
                  setSelectedCharacters(new Set(filteredKanji.map((k) => k.character)));
                }}
                className="min-h-[40px] px-2.5 sm:px-3 text-xs font-medium bg-card hover:border-[#23406B] whitespace-nowrap"
              >
                Select all
              </Button>
              {selectedCharacters.size > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => setSelectedCharacters(new Set())}
                  className="min-h-[40px] px-2.5 sm:px-3 text-xs font-medium bg-card whitespace-nowrap"
                >
                  Clear
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onPress={exitMultiSelect}
                className="min-h-[40px] px-2.5 sm:px-3 text-xs font-medium bg-card whitespace-nowrap"
              >
                Cancel
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <Button
                variant="outline"
                size="sm"
                isDisabled={selectedCharacters.size === 0}
                onPress={() => {
                  void handleBulkAddToStudyList();
                }}
                className="min-h-[40px] px-3 border-[#23406B]/40 bg-[#23406B]/10 text-[#23406B] dark:text-[#6D94CE] text-xs font-semibold hover:bg-[#23406B]/15 hover:text-[#23406B] dark:hover:text-[#6D94CE] whitespace-nowrap"
              >
                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add to Study List</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                isDisabled={selectedCharacters.size === 0}
                onPress={() => {
                  void handleBulkUpdate('new');
                }}
                className="min-h-[40px] px-3 text-xs font-medium bg-card whitespace-nowrap"
              >
                New
              </Button>
              <Button
                variant="outline"
                size="sm"
                isDisabled={selectedCharacters.size === 0}
                onPress={() => {
                  void handleBulkUpdate('learning');
                }}
                className="min-h-[40px] px-3 border-dashed border-[#23406B] dark:border-[#6D94CE] bg-[#23406B]/10 text-[#23406B] dark:text-[#6D94CE] text-xs font-semibold hover:bg-[#23406B]/15 hover:text-[#23406B] dark:hover:text-[#6D94CE] whitespace-nowrap"
              >
                Learning
              </Button>
              <Button
                size="sm"
                isDisabled={selectedCharacters.size === 0}
                onPress={() => {
                  void handleBulkUpdate('mastered');
                }}
                className="min-h-[40px] px-3 bg-[#4C6632] hover:bg-[#3F5628] text-white text-xs font-semibold whitespace-nowrap"
              >
                Mastered
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
