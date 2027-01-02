import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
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
import { Button, Card, CardContent } from '@/presentation/components/ui/primitives';
import { KanjiTile } from '@/presentation/features/library/components/KanjiTile';
import { LibraryBulkActionBar } from '@/presentation/features/library/components/LibraryBulkActionBar';
import { LibraryFilterBar } from '@/presentation/features/library/components/LibraryFilterBar';
import { LibraryGroupHeader } from '@/presentation/features/library/components/LibraryGroupHeader';
import { LibraryHeader } from '@/presentation/features/library/components/LibraryHeader';
import { useLibrarySelection } from '@/presentation/features/library/hooks/useLibrarySelection';
import { useResponsiveGridMetrics } from '@/presentation/features/library/hooks/useResponsiveGridMetrics';
import { groupKanjiEntries } from '@/presentation/features/library/utils/libraryGrouping';
import { queryKeys } from '@/presentation/hooks/queryKeys';
import {
  useAppBootstrap,
  useProgressMapQuery,
} from '@/presentation/hooks/useAppData';
import { useAppServices } from '@/presentation/hooks/useAppServices';
import { useUiStore } from '@/presentation/stores/useUiStore';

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

export function KanjiListPage() {
  const { kanjiService } = useAppServices();
  const { hydrated } = useAppBootstrap();
  const { getProgressRecord } = useProgressMapQuery();
  const libraryView = useUiStore((s) => s.libraryView);
  const setLibraryView = useUiStore((s) => s.setLibraryView);

  const selection = useLibrarySelection();
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    () => new Set()
  );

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
      });
      setSearchParams({}, { replace: true });
    } else if (componentParam) {
      setLibraryView({
        components: [componentParam],
        query: '',
        levelInitialized: true,
      });
      setSearchParams({}, { replace: true });
    }
  }, [filterParam, componentParam, setLibraryView, setSearchParams]);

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
    enabled: hydrated && filterParam !== 'study-list' && !componentParam,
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
            (character) => getProgressRecord(character).masteryStatus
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
  }, [
    isGrouped,
    filteredKanji,
    groupedKanji,
    collapsedGroups,
    columns,
    gap,
    tileHeight,
  ]);

  const rowVirtualizer = useWindowVirtualizer({
    count: virtualRows.length,
    estimateSize: (index) => virtualRows[index]?.height ?? tileHeight + gap,
    getItemKey: (index) => virtualRows[index]?.key ?? String(index),
    scrollMargin,
    overscan: 6,
  });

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
    if (
      partial.groupBy !== undefined &&
      partial.groupBy !== libraryView.groupBy
    ) {
      setCollapsedGroups(new Set());
    }
    setLibraryView(partial);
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

  const allVisibleSelected =
    filteredKanji.length > 0 &&
    filteredKanji.every((k) => selection.selectedCharacters.has(k.character));

  return (
    <div
      className={
        selection.multiSelectMode ? 'pb-24 md:pb-20 space-y-4' : 'space-y-4'
      }
    >
      <LibraryHeader
        query={libraryView.query}
        filteredCount={filteredKanji.length}
        totalCount={totalCount}
        isInitialLoading={isInitialLoading}
        componentOptions={componentOptions}
        selectedComponents={libraryView.components}
        multiSelectMode={selection.multiSelectMode}
        sortBy={libraryView.sortBy}
        sortDirection={libraryView.sortDirection}
        groupBy={libraryView.groupBy}
        onQueryChange={(query) => updateFilterState({ query })}
        onToggleComponent={handleToggleComponent}
        onClearComponents={() => updateFilterState({ components: [] })}
        onToggleMultiSelect={selection.toggleMultiSelectMode}
        onChangeSort={(sortBy, sortDirection) =>
          updateFilterState({ sortBy, sortDirection })
        }
        onToggleSortDirection={() =>
          updateFilterState({
            sortDirection: libraryView.sortDirection === 'asc' ? 'desc' : 'asc',
          })
        }
        onChangeGroupBy={(groupBy) => updateFilterState({ groupBy })}
      />

      <LibraryFilterBar
        activeLevel={activeLevel}
        levelOptions={levelOptions}
        status={libraryView.status}
        studyList={libraryView.studyList}
        componentOptions={componentOptions}
        selectedComponents={libraryView.components}
        query={libraryView.query}
        onLevelChange={(level) => updateFilterState({ level })}
        onStatusChange={(status) => updateFilterState({ status })}
        onStudyListChange={(studyList) => updateFilterState({ studyList })}
        onToggleComponent={handleToggleComponent}
      />

      {isInitialLoading ? (
        <Card className="py-10">
          <CardContent className="text-center">
            <p className="text-base text-on-surface-subtle">
              Loading kanji library...
            </p>
          </CardContent>
        </Card>
      ) : filteredKanji.length === 0 ? (
        <Card className="py-10">
          <CardContent className="text-center space-y-4">
            <p className="text-base font-medium text-on-surface">
              No kanji match your search or filters.
            </p>
            <Button
              onPress={handleClearFilters}
              className="min-h-[44px] px-5 bg-[#C83E3B] hover:bg-[#AE322F] text-white text-sm font-medium"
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

              const translateY = vItem.start - scrollMargin;

              if (row.kind === 'header') {
                const allGroupSelected =
                  row.items.length > 0 &&
                  row.items.every((k) =>
                    selection.selectedCharacters.has(k.character)
                  );
                const groupKey = row.key.replace(/^header-/, '');

                return (
                  <LibraryGroupHeader
                    key={row.key}
                    groupKey={groupKey}
                    label={row.label}
                    items={row.items}
                    isCollapsed={row.isCollapsed}
                    isFirst={row.isFirst}
                    height={row.height}
                    translateY={translateY}
                    multiSelectMode={selection.multiSelectMode}
                    allGroupSelected={allGroupSelected}
                    onToggleCollapse={toggleGroupCollapsed}
                    onToggleGroupSelection={selection.toggleGroupSelection}
                  />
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
                    transform: `translateY(${translateY}px)`,
                  }}
                >
                  {row.items.map((kanji) => (
                    <KanjiTile
                      key={kanji.character}
                      kanji={kanji}
                      status={getProgressRecord(kanji.character).masteryStatus}
                      tileHeight={tileHeight}
                      multiSelectMode={selection.multiSelectMode}
                      isSelected={selection.selectedCharacters.has(
                        kanji.character
                      )}
                      onToggleSelect={selection.toggleSelection}
                      onLongPressStart={selection.startLongPress}
                      onLongPressMove={selection.moveLongPress}
                      onLongPressCancel={selection.cancelLongPress}
                      consumeSuppressedClick={selection.consumeSuppressedClick}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {selection.multiSelectMode && (
        <LibraryBulkActionBar
          selectedCount={selection.selectedCharacters.size}
          allVisibleSelected={allVisibleSelected}
          hasVisibleItems={filteredKanji.length > 0}
          onSelectAll={() => selection.selectAll(filteredKanji)}
          onClearSelection={selection.clearSelection}
          onCancel={selection.exitMultiSelect}
          onBulkAddToStudyList={() => {
            void selection.handleBulkAddToStudyList();
          }}
          onBulkUpdateStatus={(status) => {
            void selection.handleBulkUpdate(status);
          }}
        />
      )}
    </div>
  );
}
