import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowUpDown,
  BookmarkPlus,
  Check,
  CheckSquare,
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type {
  LibraryLevelFilter,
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
  RadicalPickerPanel,
  formatRadicalDisplayLabel,
} from '@/presentation/components/RadicalPickerPanel';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useAppBootstrap,
  useProgressMapQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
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

const BATCH_SIZE = 60;
const LONG_PRESS_MS = 450;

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

const TILE_CLASSES_BY_STATUS: Record<MasteryStatus, string> = {
  mastered:
    'border border-[#4C6632] bg-[#4C6632] text-white hover:bg-[#3F5628]',
  learning:
    'border-2 border-dashed border-[#23406B] dark:border-[#6D94CE] bg-[#23406B]/[0.05] dark:bg-[#23406B]/15 text-[#1C1B19] dark:text-[#F3EFE6] hover:bg-[#23406B]/10',
  new: 'border border-[#DDD6C6] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-[#1C1B19] dark:text-[#F3EFE6] hover:border-[#23406B]',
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
  const [radicalMenuOpen, setRadicalMenuOpen] = useState<boolean>(false);
  const [componentMenuOpen, setComponentMenuOpen] = useState<boolean>(false);
  const [undoToast, setUndoToast] = useState<UndoToastState | null>(null);

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const radicalMenuRef = useRef<HTMLDivElement | null>(null);
  const componentMenuRef = useRef<HTMLDivElement | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressOriginRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);
  const initialScrollYRef = useRef<number>(libraryView.scrollY);
  const scrollRestoredRef = useRef<boolean>(false);

  const [searchParams, setSearchParams] = useSearchParams();
  const filterParam = searchParams.get('filter');
  const radicalParam = searchParams.get('radical');
  const componentParam = searchParams.get('component');

  useEffect(() => {
    if (filterParam === 'study-list') {
      setLibraryView({
        studyList: 'in',
        level: 'all',
        status: 'all',
        radical: null,
        components: [],
        levelInitialized: true,
        renderedCount: BATCH_SIZE,
        scrollY: 0,
      });
      setSearchParams({}, { replace: true });
    } else if (radicalParam) {
      setLibraryView({
        radical: radicalParam,
        components: [],
        query: '',
        levelInitialized: true,
        renderedCount: BATCH_SIZE,
        scrollY: 0,
      });
      setSearchParams({}, { replace: true });
    } else if (componentParam) {
      setLibraryView({
        components: [componentParam],
        radical: null,
        query: '',
        levelInitialized: true,
        renderedCount: BATCH_SIZE,
        scrollY: 0,
      });
      setSearchParams({}, { replace: true });
    }
  }, [filterParam, radicalParam, componentParam, setLibraryView, setSearchParams]);

  useEffect(() => {
    if (!radicalMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        radicalMenuRef.current &&
        !radicalMenuRef.current.contains(e.target as Node)
      ) {
        setRadicalMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRadicalMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [radicalMenuOpen]);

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
      libraryView.radical ?? 'all-radicals',
      libraryView.components.join('|'),
      libraryView.sortBy,
    ],
    queryFn: () =>
      kanjiService.getWithFilters({
        query: libraryView.query,
        level: requestedLevel,
        status: libraryView.status,
        studyList: libraryView.studyList,
        radical: libraryView.radical,
        components: libraryView.components,
        sortBy: libraryView.sortBy,
      }),
    enabled:
      hydrated &&
      filterParam !== 'study-list' &&
      !radicalParam &&
      !componentParam,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (
      kanjiQuery.data &&
      !libraryView.levelInitialized &&
      filterParam !== 'study-list' &&
      !radicalParam &&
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
    radicalParam,
    componentParam,
    setLibraryView,
  ]);

  const levelOptions = useMemo(
    () => kanjiQuery.data?.levelOptions ?? [],
    [kanjiQuery.data]
  );
  const radicalOptions = useMemo(
    () => kanjiQuery.data?.radicalOptions ?? [],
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

  const visibleKanji = useMemo(
    () => filteredKanji.slice(0, libraryView.renderedCount),
    [filteredKanji, libraryView.renderedCount]
  );

  const hasMore = visibleKanji.length < filteredKanji.length;
  const isInitialLoading = !kanjiQuery.data;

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
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setLibraryView({
            renderedCount: Math.min(
              filteredKanji.length,
              libraryView.renderedCount + BATCH_SIZE
            ),
          });
        }
      },
      { rootMargin: '400px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, filteredKanji.length, libraryView.renderedCount, setLibraryView]);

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
    radical?: string | null;
    components?: string[];
    sortBy?: LibrarySortOption;
  }) => {
    setLibraryView({
      ...partial,
      renderedCount: BATCH_SIZE,
      scrollY: 0,
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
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
      radical: null,
      components: [],
      sortBy: 'frequency',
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
  const activeRadicalOption = libraryView.radical
    ? radicalOptions.find((o) => o.radical === libraryView.radical) ?? null
    : null;
  const componentOptionsByKey = useMemo(
    () => new Map(componentOptions.map((opt) => [opt.component, opt])),
    [componentOptions]
  );
  const hasComponentFilter = libraryView.components.length > 0;
  const isSearchingAcrossAllLevels =
    libraryView.query.trim().length > 0 && activeLevel !== 'all';
  const isFilteringRadicalAcrossAllLevels =
    !isSearchingAcrossAllLevels &&
    Boolean(libraryView.radical) &&
    activeLevel !== 'all';
  const isFilteringComponentsAcrossAllLevels =
    !isSearchingAcrossAllLevels &&
    !isFilteringRadicalAcrossAllLevels &&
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
  if (libraryView.radical) {
    activeMobileChips.push({
      key: 'radical',
      label: activeRadicalOption
        ? `Radical: ${formatRadicalDisplayLabel(activeRadicalOption)}`
        : `Radical: ${libraryView.radical}`,
      onRemove: () => updateFilterState({ radical: null }),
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
    !libraryView.radical &&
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
  if (libraryView.sortBy !== 'frequency') {
    activeMobileChips.push({
      key: 'sort',
      label: `Sort: ${SORT_LABELS[libraryView.sortBy]}`,
      onRemove: () => updateFilterState({ sortBy: 'frequency' }),
    });
  }

  return (
    <div className={multiSelectMode || undoToast ? 'pb-24 md:pb-20 space-y-4' : 'space-y-4'}>
      <header className="sticky top-0 z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 pt-2 pb-3 bg-[#FAF8F4]/95 dark:bg-[#141311]/95 backdrop-blur-md border-b border-[#E5E1D8] dark:border-[#2C2A25] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap">
              漢字一覧
            </h1>
            <span className="font-mono text-xs tabular-nums text-[#5E5A52] dark:text-[#A39E93] whitespace-nowrap">
              {isInitialLoading
                ? '...'
                : `${filteredKanji.length}${filteredKanji.length !== totalCount ? ` / ${totalCount}` : ''}`}
            </span>
          </div>

          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSheetTab('filter');
                setSheetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Filter</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSheetTab('sort');
                setSheetOpen(true);
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sort</span>
            </button>

            <button
              type="button"
              aria-pressed={multiSelectMode}
              onClick={() => {
                if (multiSelectMode) exitMultiSelect();
                else setMultiSelectMode(true);
              }}
              className={`inline-flex items-center gap-1 min-h-[40px] px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                multiSelectMode
                  ? 'border-[#C83E3B] bg-[#C83E3B] text-white'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{multiSelectMode ? 'Done' : 'Select'}</span>
            </button>
          </div>
        </div>

        <div className="relative md:hidden">
          <Search
            className="w-4 h-4 text-[#5E5A52] dark:text-[#A39E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={libraryView.query}
            onChange={(e) => updateFilterState({ query: e.target.value })}
            placeholder="Search kanji, meaning, kana or romaji..."
            aria-label="Search kanji, meaning, kana or romaji"
            className="w-full h-10 pl-9 pr-9 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-sm placeholder:text-[#8C867B] focus:outline-none focus:border-[#23406B]"
          />
          {libraryView.query && (
            <button
              type="button"
              onClick={() => updateFilterState({ query: '' })}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5E5A52] hover:text-[#1C1B19] dark:hover:text-[#F3EFE6] p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="hidden md:flex items-center gap-2.5">
          <div className="relative flex-1 min-w-[200px]">
            <Search
              className="w-4 h-4 text-[#5E5A52] dark:text-[#A39E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={libraryView.query}
              onChange={(e) => updateFilterState({ query: e.target.value })}
              placeholder="Search kanji, meaning, kana or romaji..."
              aria-label="Search kanji, meaning, kana or romaji"
              className="w-full h-10 pl-9 pr-9 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-sm placeholder:text-[#8C867B] focus:outline-none focus:border-[#23406B]"
            />
            {libraryView.query && (
              <button
                type="button"
                onClick={() => updateFilterState({ query: '' })}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#5E5A52] hover:text-[#1C1B19] dark:hover:text-[#F3EFE6] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            aria-label="Filter by level"
            value={activeLevel}
            onChange={(e) =>
              updateFilterState({ level: e.target.value as LibraryLevelFilter })
            }
            className="h-10 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium text-[#1C1B19] dark:text-[#F3EFE6] shrink-0"
          >
            {levelOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {formatLevelFilterOptionLabel(opt)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={libraryView.status}
            onChange={(e) =>
              updateFilterState({ status: e.target.value as LibraryStatusFilter })
            }
            className="h-10 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium text-[#1C1B19] dark:text-[#F3EFE6] shrink-0"
          >
            <option value="all">Status: All</option>
            <option value="new">New</option>
            <option value="learning">Learning</option>
            <option value="mastered">Mastered</option>
          </select>

          <select
            aria-label="Filter by study list"
            value={libraryView.studyList}
            onChange={(e) =>
              updateFilterState({
                studyList: e.target.value as LibraryStudyListFilter,
              })
            }
            className="h-10 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium text-[#1C1B19] dark:text-[#F3EFE6] shrink-0"
          >
            <option value="all">Study List: All</option>
            <option value="in">In Study List</option>
            <option value="not-in">Not in Study List</option>
          </select>

          <div ref={radicalMenuRef} className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={radicalMenuOpen}
              onClick={() => {
                setComponentMenuOpen(false);
                setRadicalMenuOpen((open) => !open);
              }}
              className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                libraryView.radical
                  ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B] dark:text-[#F06B68]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-[#1C1B19] dark:text-[#F3EFE6] hover:border-[#23406B]'
              }`}
            >
              <span>
                {libraryView.radical
                  ? `Radical: ${libraryView.radical}`
                  : 'Radical'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${
                  radicalMenuOpen ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>

            {radicalMenuOpen && (
              <div
                role="dialog"
                aria-label="Filter by radical"
                className="absolute right-0 top-[calc(100%+8px)] z-40 w-[380px] rounded-2xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#1A1815] shadow-xl p-4"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#1C1B19] dark:text-[#F3EFE6]">
                      Filter by radical
                    </h2>
                    <p className="text-[11px] text-[#5E5A52] dark:text-[#A39E93]">
                      Primary Kangxi radicals grouped by stroke count
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRadicalMenuOpen(false)}
                    aria-label="Close radical picker"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#5E5A52] hover:bg-[#EAE3D3]/60 dark:hover:bg-[#2C2A25]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <RadicalPickerPanel
                  options={radicalOptions}
                  selectedRadical={libraryView.radical}
                  compact
                  onSelect={(nextRadical) => {
                    updateFilterState({ radical: nextRadical });
                    setRadicalMenuOpen(false);
                  }}
                />
              </div>
            )}
          </div>

          <div ref={componentMenuRef} className="relative shrink-0">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={componentMenuOpen}
              onClick={() => {
                setRadicalMenuOpen(false);
                setComponentMenuOpen((open) => !open);
              }}
              className={`inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
                hasComponentFilter
                  ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B] dark:text-[#F06B68]'
                  : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-[#1C1B19] dark:text-[#F3EFE6] hover:border-[#23406B]'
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
            </button>

            {componentMenuOpen && (
              <div
                role="dialog"
                aria-label="Filter by components"
                className="absolute right-0 top-[calc(100%+8px)] z-40 w-[380px] rounded-2xl border border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#1A1815] shadow-xl p-4"
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div>
                    <h2 className="font-display text-sm font-bold text-[#1C1B19] dark:text-[#F3EFE6]">
                      Filter by components
                    </h2>
                    <p className="text-[11px] text-[#5E5A52] dark:text-[#A39E93]">
                      Combine multiple parts to narrow kanji across all levels
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setComponentMenuOpen(false)}
                    aria-label="Close component picker"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#5E5A52] hover:bg-[#EAE3D3]/60 dark:hover:bg-[#2C2A25]"
                  >
                    <X className="w-4 h-4" />
                  </button>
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

          <select
            aria-label="Sort kanji"
            value={libraryView.sortBy}
            onChange={(e) =>
              updateFilterState({ sortBy: e.target.value as LibrarySortOption })
            }
            className="h-10 px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium text-[#1C1B19] dark:text-[#F3EFE6] shrink-0"
          >
            <option value="frequency">Sort: Frequency</option>
            <option value="stroke-count">Sort: Stroke count</option>
            <option value="recently-updated">Sort: Recently updated</option>
          </select>

          <button
            type="button"
            aria-pressed={multiSelectMode}
            onClick={() => {
              if (multiSelectMode) exitMultiSelect();
              else setMultiSelectMode(true);
            }}
            className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              multiSelectMode
                ? 'border-[#C83E3B] bg-[#C83E3B] text-white'
                : 'border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] hover:border-[#23406B]'
            }`}
          >
            <CheckSquare className="w-4 h-4" aria-hidden="true" />
            <span>{multiSelectMode ? 'Cancel' : 'Select'}</span>
          </button>
        </div>
      </header>

      <div className="space-y-2.5">

        {activeMobileChips.length > 0 && (
          <div
            className="flex md:hidden flex-wrap items-center gap-2"
            aria-label="Active filters"
          >
            {activeMobileChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium text-[#1C1B19] dark:text-[#F3EFE6]"
              >
                <span>{chip.label}</span>
                <X className="w-3.5 h-3.5 text-[#5E5A52]" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5E5A52] dark:text-[#A39E93]">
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
                className="w-3.5 h-3.5 rounded-[4px] border border-[#DDD6C6] dark:border-[#3A3731] bg-white dark:bg-[#1D1B18] inline-block"
              />
              <span>New</span>
            </span>
          </div>

          {(isSearchingAcrossAllLevels ||
            isFilteringRadicalAcrossAllLevels ||
            isFilteringComponentsAcrossAllLevels) && (
            <span className="text-[11px] text-[#23406B] dark:text-[#6D94CE]">
              {isSearchingAcrossAllLevels
                ? 'Searching across all levels'
                : isFilteringRadicalAcrossAllLevels
                  ? 'Filtering by radical across all levels'
                  : 'Filtering by components across all levels'}
            </span>
          )}
        </div>
      </div>

      {isInitialLoading ? (
        <div className="border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl bg-white dark:bg-[#1D1B18] p-10 text-center">
          <p className="text-sm text-[#5E5A52] dark:text-[#A39E93]">
            Loading kanji library...
          </p>
        </div>
      ) : filteredKanji.length === 0 ? (
        <div className="border border-[#E5E1D8] dark:border-[#2C2A25] rounded-2xl bg-white dark:bg-[#1D1B18] p-10 text-center space-y-4">
          <p className="text-sm font-medium">
            No kanji match your search or filters.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-lg bg-[#C83E3B] text-white text-xs font-medium hover:bg-[#AE322F] transition-colors"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-5 md:grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-2 sm:gap-3">
            {visibleKanji.map((kanji) => {
              const rec = getProgressRecord(kanji.character);
              const statusLabel = STATUS_LABELS[rec.status];
              const isSelected = selectedCharacters.has(kanji.character);

              const tileClass = `relative flex flex-col items-center justify-between rounded-lg p-2 sm:p-2.5 min-h-[72px] sm:min-h-[88px] select-none transition-colors ${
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
                  <button
                    key={kanji.character}
                    type="button"
                    aria-label={accessibleLabel}
                    aria-pressed={isSelected}
                    onClick={() => {
                      if (suppressNextClickRef.current) {
                        suppressNextClickRef.current = false;
                        return;
                      }
                      toggleSelection(kanji.character);
                    }}
                    className={tileClass}
                  >
                    {tileBody}
                  </button>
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
            })}
          </div>

          {hasMore && (
            <div ref={sentinelRef} className="py-4 flex justify-center">
              <button
                type="button"
                onClick={() =>
                  setLibraryView({
                    renderedCount: Math.min(
                      filteredKanji.length,
                      libraryView.renderedCount + BATCH_SIZE
                    ),
                  })
                }
                className="min-h-[44px] px-5 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#1D1B18] text-xs font-medium hover:border-[#23406B] transition-colors"
              >
                Load more ({filteredKanji.length - visibleKanji.length} remaining)
              </button>
            </div>
          )}
        </>
      )}

      {sheetOpen && (
        <LibraryFilterSheet
          key={sheetTab}
          initialTab={sheetTab}
          levelOptions={levelOptions}
          radicalOptions={radicalOptions}
          componentOptions={componentOptions}
          currentLevel={activeLevel}
          currentStatus={libraryView.status}
          currentStudyList={libraryView.studyList}
          currentRadical={libraryView.radical}
          currentComponents={libraryView.components}
          currentQuery={libraryView.query}
          currentSort={libraryView.sortBy}
          defaultLevel={defaultLevel}
          onClose={() => setSheetOpen(false)}
          onApply={(next) => updateFilterState(next)}
        />
      )}

      {undoToast && !multiSelectMode && (
        <div
          role="status"
          className="fixed left-4 right-4 bottom-20 md:bottom-5 md:left-[264px] md:right-8 z-40 mx-auto max-w-xl rounded-xl border border-[#1C1B19]/15 dark:border-[#F3EFE6]/15 bg-[#1C1B19] dark:bg-[#F3EFE6] text-white dark:text-[#1C1B19] px-4 py-2.5 shadow-lg flex items-center justify-between gap-3"
        >
          <span className="text-xs font-medium">{undoToast.message}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                void handleUndo();
              }}
              className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg bg-[#C83E3B] text-white text-xs font-semibold hover:bg-[#AE322F] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Undo</span>
            </button>
            <button
              type="button"
              onClick={() => setUndoToast(null)}
              aria-label="Dismiss"
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg opacity-75 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {multiSelectMode && (
        <div
          role="region"
          aria-label="Bulk selection actions"
          className="fixed left-0 right-0 bottom-16 md:bottom-0 md:left-60 z-40 bg-[#FAF8F4]/98 dark:bg-[#1A1815]/98 backdrop-blur-md border-t border-[#E5E1D8] dark:border-[#2C2A25] px-3 sm:px-6 py-2.5 shadow-lg"
        >
          <div className="mx-auto max-w-5xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap mr-0.5">
                {selectedCharacters.size} selected
              </span>
              <button
                type="button"
                disabled={
                  filteredKanji.length === 0 ||
                  filteredKanji.every((k) => selectedCharacters.has(k.character))
                }
                onClick={() => {
                  setSelectedCharacters(new Set(filteredKanji.map((k) => k.character)));
                }}
                className="min-h-[40px] px-2.5 sm:px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-xs font-medium disabled:opacity-40 hover:border-[#23406B] transition-colors whitespace-nowrap"
              >
                Select all
              </button>
              {selectedCharacters.size > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCharacters(new Set())}
                  className="min-h-[40px] px-2.5 sm:px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-xs font-medium hover:border-[#1C1B19] transition-colors whitespace-nowrap"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={exitMultiSelect}
                className="min-h-[40px] px-2.5 sm:px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-xs font-medium hover:border-[#1C1B19] transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={selectedCharacters.size === 0}
                onClick={() => {
                  void handleBulkAddToStudyList();
                }}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-lg border border-[#23406B]/40 bg-[#23406B]/10 text-[#23406B] dark:text-[#6D94CE] text-xs font-semibold disabled:opacity-40 hover:bg-[#23406B]/15 transition-colors whitespace-nowrap"
              >
                <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add to Study List</span>
              </button>
              <button
                type="button"
                disabled={selectedCharacters.size === 0}
                onClick={() => {
                  void handleBulkUpdate('new');
                }}
                className="min-h-[40px] px-3 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-xs font-medium disabled:opacity-40 hover:border-[#1C1B19] transition-colors whitespace-nowrap"
              >
                New
              </button>
              <button
                type="button"
                disabled={selectedCharacters.size === 0}
                onClick={() => {
                  void handleBulkUpdate('learning');
                }}
                className="min-h-[40px] px-3 rounded-lg border border-dashed border-[#23406B] dark:border-[#6D94CE] bg-[#23406B]/10 text-[#23406B] dark:text-[#6D94CE] text-xs font-semibold disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                Learning
              </button>
              <button
                type="button"
                disabled={selectedCharacters.size === 0}
                onClick={() => {
                  void handleBulkUpdate('mastered');
                }}
                className="min-h-[40px] px-3 rounded-lg bg-[#4C6632] text-white text-xs font-semibold disabled:opacity-40 hover:bg-[#3F5628] transition-colors whitespace-nowrap"
              >
                Mastered
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
