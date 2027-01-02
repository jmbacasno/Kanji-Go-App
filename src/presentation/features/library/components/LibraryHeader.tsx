import { Component, Search, X } from 'lucide-react';
import { Dialog, DialogTrigger, Popover } from 'react-aria-components';
import type {
  LibraryComponentOption,
  LibraryGroupBy,
  LibrarySortDirection,
  LibrarySortOption,
} from '@/domain/entities/kanji';
import {
  Badge,
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/presentation/components/ui/primitives';
import { ComponentPickerPanel } from '@/presentation/features/library/components/ComponentPickerPanel';
import { LibraryActionsMenu } from '@/presentation/features/library/components/LibraryActionsMenu';

interface LibraryHeaderProps {
  query: string;
  filteredCount: number;
  totalCount: number;
  isInitialLoading: boolean;
  componentOptions: LibraryComponentOption[];
  selectedComponents: string[];
  multiSelectMode: boolean;
  sortBy: LibrarySortOption;
  sortDirection: LibrarySortDirection;
  groupBy: LibraryGroupBy;
  onQueryChange: (query: string) => void;
  onToggleComponent: (component: string) => void;
  onClearComponents: () => void;
  onToggleMultiSelect: () => void;
  onChangeSort: (
    sortBy: LibrarySortOption,
    sortDirection: LibrarySortDirection
  ) => void;
  onToggleSortDirection: () => void;
  onChangeGroupBy: (groupBy: LibraryGroupBy) => void;
}

export function LibraryHeader({
  query,
  filteredCount,
  totalCount,
  isInitialLoading,
  componentOptions,
  selectedComponents,
  multiSelectMode,
  sortBy,
  sortDirection,
  groupBy,
  onQueryChange,
  onToggleComponent,
  onClearComponents,
  onToggleMultiSelect,
  onChangeSort,
  onToggleSortDirection,
  onChangeGroupBy,
}: LibraryHeaderProps) {
  const hasComponentFilter = selectedComponents.length > 0;

  return (
    <header className="sticky top-0 z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 pt-2 pb-3 bg-surface-low/95 backdrop-blur-md border-b border-outline-subtle space-y-2.5">
      <div className="flex items-baseline gap-2.5 min-w-0">
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight whitespace-nowrap">
          漢字一覧
        </h1>
        <span className="font-mono text-sm tabular-nums text-on-surface-subtle whitespace-nowrap">
          {isInitialLoading
            ? '...'
            : `${filteredCount}${filteredCount !== totalCount ? ` / ${totalCount}` : ''}`}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0">
          <InputGroup className="h-10 bg-surface">
            <InputGroupAddon align="inline-start">
              <Search className="w-4 h-4 text-on-surface-subtle" aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Search kanji, meaning, kana or romaji..."
              aria-label="Search kanji, meaning, kana or romaji"
              className="text-base"
            />
            {query && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  onPress={() => onQueryChange('')}
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>
        </div>

        <DialogTrigger>
          <Button
            variant="outline"
            size="icon"
            aria-label={
              hasComponentFilter
                ? `Filter by components (${selectedComponents.length} active)`
                : 'Filter by components'
            }
            className={`relative size-10 shrink-0 ${
              hasComponentFilter
                ? 'border-danger bg-danger/10 text-danger hover:bg-danger/15 hover:text-danger '
                : 'bg-surface hover:border-info'
            }`}
          >
            <Component className="w-4 h-4" aria-hidden="true" />
            {hasComponentFilter && (
              <Badge
                variant="destructive"
                aria-hidden="true"
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full font-mono text-xs font-semibold leading-none tabular-nums bg-[#C83E3B] text-white"
              >
                {selectedComponents.length}
              </Badge>
            )}
          </Button>
          <Popover
            placement="bottom end"
            offset={8}
            className="z-50 w-[min(380px,calc(100vw-2rem))] rounded-2xl border border-outline-subtle bg-surface text-on-surface shadow-xl p-4 outline-none"
          >
            <Dialog aria-label="Filter by components" className="outline-none">
              {({ close }) => (
                <>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-on-surface">
                        Filter by components
                      </h2>
                      <p className="text-xs text-on-surface-subtle">
                        Combine multiple parts to narrow kanji across all levels
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onPress={close}
                      aria-label="Close component picker"
                      className="text-on-surface-subtle"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                  <ComponentPickerPanel
                    options={componentOptions}
                    selectedComponents={selectedComponents}
                    matchCount={filteredCount}
                    compact
                    onToggle={onToggleComponent}
                    onClear={onClearComponents}
                  />
                </>
              )}
            </Dialog>
          </Popover>
        </DialogTrigger>

        <LibraryActionsMenu
          multiSelectMode={multiSelectMode}
          sortBy={sortBy}
          sortDirection={sortDirection}
          groupBy={groupBy}
          onToggleMultiSelect={onToggleMultiSelect}
          onChangeSort={onChangeSort}
          onToggleSortDirection={onToggleSortDirection}
          onChangeGroupBy={onChangeGroupBy}
        />
      </div>
    </header>
  );
}
