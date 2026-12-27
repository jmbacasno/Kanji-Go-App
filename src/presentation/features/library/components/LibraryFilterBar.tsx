import { useMemo } from 'react';
import { X } from 'lucide-react';
import type {
  LibraryComponentOption,
  LibraryLevelFilter,
  LibraryLevelOption,
  LibraryStatusFilter,
  LibraryStudyListFilter,
} from '@/domain/entities/kanji';
import {
  Button,
  Select,
  SelectItem,
  SelectListBox,
  SelectPopover,
  SelectTrigger,
  SelectValue,
} from '@/presentation/components/ui/primitives';
import { formatComponentChipLabel } from '@/presentation/features/library/components/ComponentPickerPanel';
import { formatLevelFilterOptionLabel } from '@/presentation/utils/goalUi';

interface LibraryFilterBarProps {
  activeLevel: LibraryLevelFilter;
  levelOptions: LibraryLevelOption[];
  status: LibraryStatusFilter;
  studyList: LibraryStudyListFilter;
  componentOptions: LibraryComponentOption[];
  selectedComponents: string[];
  query: string;
  onLevelChange: (level: LibraryLevelFilter) => void;
  onStatusChange: (status: LibraryStatusFilter) => void;
  onStudyListChange: (studyList: LibraryStudyListFilter) => void;
  onToggleComponent: (component: string) => void;
}

export function LibraryFilterBar({
  activeLevel,
  levelOptions,
  status,
  studyList,
  componentOptions,
  selectedComponents,
  query,
  onLevelChange,
  onStatusChange,
  onStudyListChange,
  onToggleComponent,
}: LibraryFilterBarProps) {
  const componentOptionsByKey = useMemo(
    () => new Map(componentOptions.map((opt) => [opt.component, opt])),
    [componentOptions]
  );

  const hasComponentFilter = selectedComponents.length > 0;
  const isSearchingAcrossAllLevels =
    query.trim().length > 0 && activeLevel !== 'all';
  const isFilteringComponentsAcrossAllLevels =
    !isSearchingAcrossAllLevels && hasComponentFilter && activeLevel !== 'all';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by level"
            selectedKey={activeLevel}
            onSelectionChange={(key) => {
              if (key != null) {
                onLevelChange(String(key) as LibraryLevelFilter);
              }
            }}
            className="w-auto shrink-0"
          >
            <SelectTrigger className="h-9 px-3 text-xs font-medium bg-card">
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
            selectedKey={status}
            onSelectionChange={(key) => {
              if (key != null) {
                onStatusChange(String(key) as LibraryStatusFilter);
              }
            }}
            className="w-auto shrink-0"
          >
            <SelectTrigger className="h-9 px-3 text-xs font-medium bg-card">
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
            selectedKey={studyList}
            onSelectionChange={(key) => {
              if (key != null) {
                onStudyListChange(String(key) as LibraryStudyListFilter);
              }
            }}
            className="w-auto shrink-0"
          >
            <SelectTrigger className="h-9 px-3 text-xs font-medium bg-card">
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
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground ml-auto">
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
              className="w-3.5 h-3.5 rounded-[4px] border border-[#23406B]/30 dark:border-[#6D94CE]/40 bg-[#23406B]/[0.12] dark:bg-[#6D94CE]/[0.2] inline-block"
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
      </div>

      {(hasComponentFilter ||
        isSearchingAcrossAllLevels ||
        isFilteringComponentsAcrossAllLevels) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {hasComponentFilter && (
            <div
              className="flex flex-wrap items-center gap-1.5"
              aria-label="Selected component filters"
            >
              {selectedComponents.map((key) => {
                const opt = componentOptionsByKey.get(key);
                return (
                  <Button
                    key={key}
                    variant="outline"
                    size="sm"
                    onPress={() => onToggleComponent(key)}
                    className="min-h-[32px] px-2.5 py-1 text-xs font-medium bg-card border-[#C83E3B]/40 text-[#C83E3B] dark:text-[#F06B68]"
                  >
                    <span>
                      {opt
                        ? `Part: ${formatComponentChipLabel(opt)}`
                        : `Part: ${key}`}
                    </span>
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>
                );
              })}
            </div>
          )}

          {(isSearchingAcrossAllLevels ||
            isFilteringComponentsAcrossAllLevels) && (
            <span className="text-[11px] text-[#23406B] dark:text-[#6D94CE] ml-auto">
              {isSearchingAcrossAllLevels
                ? 'Searching across all levels'
                : 'Filtering by components across all levels'}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
