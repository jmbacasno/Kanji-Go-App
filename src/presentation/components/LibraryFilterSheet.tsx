import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Check,
  X,
} from 'lucide-react';
import type {
  LibraryComponentOption,
  LibraryGroupBy,
  LibraryLevelFilter,
  LibraryLevelOption,
  LibrarySortDirection,
  LibrarySortOption,
  LibraryStatusFilter,
  LibraryStudyListFilter,
} from '@/domain/entities/kanji';
import { ComponentPickerPanel } from '@/presentation/components/ComponentPickerPanel';
import { Button } from '@/presentation/components/ui/primitives';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { formatLevelFilterOptionLabel } from '@/presentation/utils/goalUi';
import { LIBRARY_GROUP_OPTIONS } from '@/presentation/utils/libraryGrouping';

export type FilterSheetTab = 'filter' | 'components' | 'sort';

interface LibraryFilterSheetProps {
  initialTab: FilterSheetTab;
  levelOptions: readonly LibraryLevelOption[];
  componentOptions: readonly LibraryComponentOption[];
  currentLevel: LibraryLevelFilter;
  currentStatus: LibraryStatusFilter;
  currentStudyList: LibraryStudyListFilter;
  currentComponents: readonly string[];
  currentQuery: string;
  currentSort: LibrarySortOption;
  currentSortDirection: LibrarySortDirection;
  currentGroupBy: LibraryGroupBy;
  defaultLevel: LibraryLevelFilter;
  onClose: () => void;
  onApply: (next: {
    level: LibraryLevelFilter;
    status: LibraryStatusFilter;
    studyList: LibraryStudyListFilter;
    components: string[];
    sortBy: LibrarySortOption;
    sortDirection: LibrarySortDirection;
    groupBy: LibraryGroupBy;
  }) => void;
}

const STATUS_OPTIONS: { value: LibraryStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'learning', label: 'Learning' },
  { value: 'mastered', label: 'Mastered' },
];

const STUDY_LIST_OPTIONS: { value: LibraryStudyListFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'in', label: 'In Study List' },
  { value: 'not-in', label: 'Not in Study List' },
];

const SORT_OPTIONS: {
  value: LibrarySortOption;
  label: string;
  defaultDirection: LibrarySortDirection;
  ascLabel: string;
  descLabel: string;
}[] = [
  {
    value: 'frequency',
    label: 'Frequency',
    defaultDirection: 'asc',
    ascLabel: 'Most common first (unranked last)',
    descLabel: 'Least common first (unranked last)',
  },
  {
    value: 'stroke-count',
    label: 'Stroke count',
    defaultDirection: 'asc',
    ascLabel: 'Fewest strokes first',
    descLabel: 'Most strokes first',
  },
  {
    value: 'recently-updated',
    label: 'Recently updated',
    defaultDirection: 'desc',
    ascLabel: 'Oldest studied first (unstudied last)',
    descLabel: 'Latest studied first (unstudied last)',
  },
];

function getDefaultSortDirection(
  sortBy: LibrarySortOption
): LibrarySortDirection {
  return sortBy === 'recently-updated' ? 'desc' : 'asc';
}

export function LibraryFilterSheet({
  initialTab,
  levelOptions,
  componentOptions,
  currentLevel,
  currentStatus,
  currentStudyList,
  currentComponents,
  currentQuery,
  currentSort,
  currentSortDirection,
  currentGroupBy,
  defaultLevel,
  onClose,
  onApply,
}: LibraryFilterSheetProps) {
  const { kanjiService } = useAppServices();
  const [activeTab, setActiveTab] = useState<FilterSheetTab>(initialTab);
  const [draftLevel, setDraftLevel] = useState<LibraryLevelFilter>(currentLevel);
  const [draftStatus, setDraftStatus] =
    useState<LibraryStatusFilter>(currentStatus);
  const [draftStudyList, setDraftStudyList] =
    useState<LibraryStudyListFilter>(currentStudyList);
  const [draftComponents, setDraftComponents] = useState<string[]>(() => [
    ...currentComponents,
  ]);
  const [draftSort, setDraftSort] = useState<LibrarySortOption>(currentSort);
  const [draftSortDirection, setDraftSortDirection] =
    useState<LibrarySortDirection>(currentSortDirection);
  const [draftGroupBy, setDraftGroupBy] =
    useState<LibraryGroupBy>(currentGroupBy);

  const componentsPreviewQuery = useQuery({
    queryKey: [
      ...queryKeys.kanjiLibrary,
      'sheet-components-preview',
      currentQuery,
      draftLevel,
      draftStatus,
      draftStudyList,
      draftComponents.join('|'),
    ],
    queryFn: () =>
      kanjiService.getWithFilters({
        query: currentQuery,
        level: draftLevel,
        status: draftStatus,
        studyList: draftStudyList,
        components: draftComponents,
        sortBy: draftSort,
        sortDirection: draftSortDirection,
      }),
    enabled: activeTab === 'components',
    placeholderData: keepPreviousData,
  });

  const liveComponentOptions =
    componentsPreviewQuery.data?.componentOptions ?? componentOptions;
  const liveComponentMatchCount = componentsPreviewQuery.data?.items.length;

  const handleToggleDraftComponent = (component: string) => {
    setDraftComponents((prev) =>
      prev.includes(component)
        ? prev.filter((item) => item !== component)
        : [...prev, component]
    );
  };

  const handleSelectDraftSort = (nextSort: LibrarySortOption) => {
    setDraftSort(nextSort);
    setDraftSortDirection(getDefaultSortDirection(nextSort));
  };

  const handleReset = () => {
    setDraftLevel(defaultLevel);
    setDraftStatus('all');
    setDraftStudyList('all');
    setDraftComponents([]);
    setDraftSort('frequency');
    setDraftSortDirection('asc');
    setDraftGroupBy('none');
  };

  const handleApply = () => {
    onApply({
      level: draftLevel,
      status: draftStatus,
      studyList: draftStudyList,
      components: draftComponents,
      sortBy: draftSort,
      sortDirection: draftSortDirection,
      groupBy: draftGroupBy,
    });
    onClose();
  };

  const activeSortMeta =
    SORT_OPTIONS.find((opt) => opt.value === draftSort) ?? SORT_OPTIONS[0];

  return (
    <div
      className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={
          activeTab === 'filter'
            ? 'Filter kanji'
            : activeTab === 'components'
              ? 'Filter by components'
              : 'Sort kanji'
        }
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[84vh] flex flex-col rounded-t-3xl bg-popover text-popover-foreground border-t border-border"
      >
        <div className="pt-3 pb-2 px-4 shrink-0 space-y-3 border-b border-border">
          <div className="w-10 h-1.5 bg-muted rounded-full mx-auto" />
          <div className="flex items-center justify-between gap-2">
            <div
              role="group"
              aria-label="Filter, parts, or sort"
              className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-muted overflow-x-auto"
            >
              <Button
                type="button"
                variant={activeTab === 'filter' ? 'secondary' : 'ghost'}
                aria-pressed={activeTab === 'filter'}
                onPress={() => setActiveTab('filter')}
                className={`min-h-[40px] px-3 text-xs font-semibold ${
                  activeTab === 'filter'
                    ? 'bg-background text-foreground shadow-xs hover:bg-background data-hovered:bg-background'
                    : 'text-muted-foreground'
                }`}
              >
                Filter
              </Button>
              <Button
                type="button"
                variant={activeTab === 'components' ? 'secondary' : 'ghost'}
                aria-pressed={activeTab === 'components'}
                onPress={() => setActiveTab('components')}
                className={`min-h-[40px] px-3 text-xs font-semibold ${
                  activeTab === 'components'
                    ? 'bg-background text-foreground shadow-xs hover:bg-background data-hovered:bg-background'
                    : 'text-muted-foreground'
                }`}
              >
                Parts{draftComponents.length > 0 ? ` (${draftComponents.length})` : ''}
              </Button>
              <Button
                type="button"
                variant={activeTab === 'sort' ? 'secondary' : 'ghost'}
                aria-pressed={activeTab === 'sort'}
                onPress={() => setActiveTab('sort')}
                className={`min-h-[40px] px-3 text-xs font-semibold ${
                  activeTab === 'sort'
                    ? 'bg-background text-foreground shadow-xs hover:bg-background data-hovered:bg-background'
                    : 'text-muted-foreground'
                }`}
              >
                Sort
              </Button>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              onPress={onClose}
              aria-label="Close sheet"
              className="text-muted-foreground"
            >
              <X className="size-5" />
            </Button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          {activeTab === 'filter' ? (
            <>
              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold">Status</h2>
                <div className="grid grid-cols-2 gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const selected = draftStatus === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        variant={selected ? 'default' : 'outline'}
                        aria-pressed={selected}
                        onPress={() => setDraftStatus(opt.value)}
                        className="min-h-[44px] px-3.5 text-xs justify-between"
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="size-4 shrink-0" />}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold">Study List</h2>
                <div className="grid grid-cols-1 gap-2">
                  {STUDY_LIST_OPTIONS.map((opt) => {
                    const selected = draftStudyList === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        variant={selected ? 'default' : 'outline'}
                        aria-pressed={selected}
                        onPress={() => setDraftStudyList(opt.value)}
                        className="min-h-[44px] px-3.5 text-xs justify-between"
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="size-4 shrink-0" />}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold">Level</h2>
                <div className="space-y-1.5">
                  {levelOptions.map((opt) => {
                    const selected = draftLevel === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        variant={selected ? 'default' : 'outline'}
                        aria-pressed={selected}
                        onPress={() => setDraftLevel(opt.value)}
                        className="w-full min-h-[44px] px-3.5 text-xs justify-between gap-2"
                      >
                        <span className="truncate">
                          {formatLevelFilterOptionLabel(opt)}
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-[11px] opacity-75">
                            {opt.count}
                          </span>
                          {selected && <Check className="size-4" />}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : activeTab === 'components' ? (
            <div className="space-y-3">
              <div className="space-y-0.5">
                <h2 className="font-display text-sm font-bold">
                  Components (multi-select)
                </h2>
                <p className="text-[11px] text-muted-foreground">
                  Combine parts to match kanji across all levels.
                </p>
              </div>
              <ComponentPickerPanel
                options={liveComponentOptions}
                selectedComponents={draftComponents}
                matchCount={liveComponentMatchCount}
                onToggle={handleToggleDraftComponent}
                onClear={() => setDraftComponents([])}
              />
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <h2 className="font-display text-sm font-bold">Sort by</h2>
                <div className="space-y-2">
                  {SORT_OPTIONS.map((opt) => {
                    const selected = draftSort === opt.value;
                    const description = selected
                      ? draftSortDirection === 'asc'
                        ? opt.ascLabel
                        : opt.descLabel
                      : opt.defaultDirection === 'asc'
                        ? opt.ascLabel
                        : opt.descLabel;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        variant={selected ? 'secondary' : 'outline'}
                        aria-pressed={selected}
                        onPress={() => handleSelectDraftSort(opt.value)}
                        className={`w-full h-auto min-h-[52px] px-3.5 py-2.5 text-left justify-between gap-3 whitespace-normal ${
                          selected ? 'border border-ring' : ''
                        }`}
                      >
                        <div>
                          <div className="text-xs font-semibold">{opt.label}</div>
                          <div className="text-[11px] text-muted-foreground font-normal">
                            {description}
                          </div>
                        </div>
                        {selected && (
                          <Check className="size-4 shrink-0" aria-hidden="true" />
                        )}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-sm font-bold">Direction</h2>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={draftSortDirection === 'asc' ? 'default' : 'outline'}
                    aria-pressed={draftSortDirection === 'asc'}
                    onPress={() => setDraftSortDirection('asc')}
                    className="h-auto min-h-[48px] px-3 py-2 text-left flex flex-col items-start justify-center gap-0.5 whitespace-normal"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <ArrowUpNarrowWide className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>Ascending</span>
                    </span>
                    <span
                      className={`text-[10px] leading-tight font-normal ${
                        draftSortDirection === 'asc'
                          ? 'text-primary-foreground/80'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {activeSortMeta.ascLabel}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    variant={draftSortDirection === 'desc' ? 'default' : 'outline'}
                    aria-pressed={draftSortDirection === 'desc'}
                    onPress={() => setDraftSortDirection('desc')}
                    className="h-auto min-h-[48px] px-3 py-2 text-left flex flex-col items-start justify-center gap-0.5 whitespace-normal"
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <ArrowDownWideNarrow className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>Descending</span>
                    </span>
                    <span
                      className={`text-[10px] leading-tight font-normal ${
                        draftSortDirection === 'desc'
                          ? 'text-primary-foreground/80'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {activeSortMeta.descLabel}
                    </span>
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-sm font-bold">Group by</h2>
                <div className="grid grid-cols-2 gap-2">
                  {LIBRARY_GROUP_OPTIONS.map((opt) => {
                    const selected = draftGroupBy === opt.value;
                    return (
                      <Button
                        key={opt.value}
                        type="button"
                        variant={selected ? 'default' : 'outline'}
                        aria-pressed={selected}
                        onPress={() => setDraftGroupBy(opt.value)}
                        className="min-h-[44px] px-3.5 text-xs justify-between"
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="size-4 shrink-0" aria-hidden="true" />}
                      </Button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-3 border-t border-border bg-popover grid grid-cols-2 gap-3">
          <Button
            type="button"
            variant="outline"
            size="lg"
            onPress={handleReset}
            className="min-h-[48px]"
          >
            Reset
          </Button>
          <Button
            type="button"
            size="lg"
            onPress={handleApply}
            className="min-h-[48px]"
          >
            Apply
          </Button>
        </div>
      </div>
    </div>
  );
}
