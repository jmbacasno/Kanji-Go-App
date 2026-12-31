import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Check,
  CheckSquare,
  MoreVertical,
} from 'lucide-react';
import {
  Header,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Separator,
} from 'react-aria-components';
import type {
  LibraryGroupBy,
  LibrarySortDirection,
  LibrarySortOption,
} from '@/domain/entities/kanji';
import { Button, ScrollArea } from '@/presentation/components/ui/primitives';
import { LIBRARY_GROUP_OPTIONS } from '@/presentation/features/library/utils/libraryGrouping';

const SORT_OPTIONS: readonly { id: LibrarySortOption; label: string }[] = [
  { id: 'frequency', label: 'Frequency' },
  { id: 'stroke-count', label: 'Stroke count' },
  { id: 'recently-updated', label: 'Recently updated' },
];

function getDefaultSortDirection(
  sortBy: LibrarySortOption
): LibrarySortDirection {
  return sortBy === 'recently-updated' ? 'desc' : 'asc';
}

interface LibraryActionsMenuProps {
  multiSelectMode: boolean;
  sortBy: LibrarySortOption;
  sortDirection: LibrarySortDirection;
  groupBy: LibraryGroupBy;
  onToggleMultiSelect: () => void;
  onChangeSort: (
    sortBy: LibrarySortOption,
    sortDirection: LibrarySortDirection
  ) => void;
  onToggleSortDirection: () => void;
  onChangeGroupBy: (groupBy: LibraryGroupBy) => void;
}

export function LibraryActionsMenu({
  multiSelectMode,
  sortBy,
  sortDirection,
  groupBy,
  onToggleMultiSelect,
  onChangeSort,
  onToggleSortDirection,
  onChangeGroupBy,
}: LibraryActionsMenuProps) {
  const handleMenuAction = (key: string | number) => {
    const id = String(key);
    if (id === 'toggle-select') {
      onToggleMultiSelect();
      return;
    }
    if (id === 'sort-direction') {
      onToggleSortDirection();
      return;
    }
    if (id.startsWith('sort:')) {
      const nextSort = id.slice(5) as LibrarySortOption;
      onChangeSort(nextSort, getDefaultSortDirection(nextSort));
      return;
    }
    if (id.startsWith('group:')) {
      onChangeGroupBy(id.slice(6) as LibraryGroupBy);
    }
  };

  return (
    <MenuTrigger>
      <Button
        variant={multiSelectMode ? 'default' : 'outline'}
        size="icon"
        aria-label="Library actions"
        className={`size-10 shrink-0 ${
          multiSelectMode
            ? 'border-danger bg-[#C83E3B] text-white hover:bg-[#AE322F]'
            : 'bg-card hover:border-info'
        }`}
      >
        <MoreVertical className="w-4 h-4" aria-hidden="true" />
      </Button>
      <Popover
        placement="bottom end"
        offset={8}
        className="z-50 min-w-[230px] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-md outline-none"
      >
        <ScrollArea className="max-h-[75vh] overflow-y-auto overflow-x-hidden">
          <Menu
            aria-label="Library options"
            onAction={handleMenuAction}
            className="p-1 outline-none"
          >
          <MenuItem
            id="toggle-select"
            textValue={multiSelectMode ? 'Exit select' : 'Select'}
            className="relative flex w-full cursor-default items-center gap-2 rounded-sm py-2 pr-8 pl-2 text-sm outline-none select-none data-focused:bg-accent data-focused:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground"
          >
            <CheckSquare className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1 truncate">
              {multiSelectMode ? 'Done selecting' : 'Select'}
            </span>
          </MenuItem>

          <Separator className="bg-border pointer-events-none -mx-1 my-1 h-px" />

          <MenuSection>
            <Header className="text-muted-foreground px-2 py-1.5 text-xs font-medium">
              Sort by
            </Header>
            {SORT_OPTIONS.map((item) => {
              const isSelected = sortBy === item.id;
              return (
                <MenuItem
                  key={item.id}
                  id={`sort:${item.id}`}
                  textValue={item.label}
                  className="relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-none select-none data-focused:bg-accent data-focused:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground"
                >
                  <span className="flex-1 truncate">{item.label}</span>
                  {isSelected && (
                    <Check
                      className="absolute right-2 size-4 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </MenuItem>
              );
            })}
            <MenuItem
              id="sort-direction"
              textValue={
                sortDirection === 'asc'
                  ? 'Order: Ascending'
                  : 'Order: Descending'
              }
              className="relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-3 pl-2 text-xs text-muted-foreground outline-none select-none data-focused:bg-accent data-focused:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground"
            >
              {sortDirection === 'asc' ? (
                <ArrowUpNarrowWide className="size-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ArrowDownWideNarrow className="size-3.5 shrink-0" aria-hidden="true" />
              )}
              <span className="flex-1 truncate">
                {sortDirection === 'asc'
                  ? 'Ascending (tap to reverse)'
                  : 'Descending (tap to reverse)'}
              </span>
            </MenuItem>
          </MenuSection>

          <Separator className="bg-border pointer-events-none -mx-1 my-1 h-px" />

          <MenuSection>
            <Header className="text-muted-foreground px-2 py-1.5 text-xs font-medium">
              Group by
            </Header>
            {LIBRARY_GROUP_OPTIONS.map((opt) => {
              const isSelected = groupBy === opt.value;
              return (
                <MenuItem
                  key={opt.value}
                  id={`group:${opt.value}`}
                  textValue={opt.label}
                  className="relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-none select-none data-focused:bg-accent data-focused:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground"
                >
                  <span className="flex-1 truncate">{opt.label}</span>
                  {isSelected && (
                    <Check
                      className="absolute right-2 size-4 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </MenuItem>
              );
            })}
          </MenuSection>
          </Menu>
        </ScrollArea>
      </Popover>
    </MenuTrigger>
  );
}
