import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type {
  LibraryLevelFilter,
  LibraryLevelOption,
  LibrarySortOption,
  LibraryStatusFilter,
} from '@/domain/entities/kanji';
import { formatLevelFilterOptionLabel } from '@/presentation/utils/goalUi';

export type FilterSheetTab = 'filter' | 'sort';

interface LibraryFilterSheetProps {
  initialTab: FilterSheetTab;
  levelOptions: readonly LibraryLevelOption[];
  currentLevel: LibraryLevelFilter;
  currentStatus: LibraryStatusFilter;
  currentSort: LibrarySortOption;
  defaultLevel: LibraryLevelFilter;
  onClose: () => void;
  onApply: (next: {
    level: LibraryLevelFilter;
    status: LibraryStatusFilter;
    sortBy: LibrarySortOption;
  }) => void;
}

const STATUS_OPTIONS: { value: LibraryStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'new', label: 'New' },
  { value: 'learning', label: 'Learning' },
  { value: 'mastered', label: 'Mastered' },
];

const SORT_OPTIONS: {
  value: LibrarySortOption;
  label: string;
  description: string;
}[] = [
  {
    value: 'learning-order',
    label: 'Learning order',
    description: 'Recommended study progression',
  },
  {
    value: 'frequency',
    label: 'Frequency',
    description: 'Most common in print first (unranked last)',
  },
  {
    value: 'stroke-count',
    label: 'Stroke count',
    description: 'Fewest strokes first',
  },
  {
    value: 'recently-updated',
    label: 'Recently updated',
    description: 'Latest studied or marked first',
  },
];

export function LibraryFilterSheet({
  initialTab,
  levelOptions,
  currentLevel,
  currentStatus,
  currentSort,
  defaultLevel,
  onClose,
  onApply,
}: LibraryFilterSheetProps) {
  const [activeTab, setActiveTab] = useState<FilterSheetTab>(initialTab);
  const [draftLevel, setDraftLevel] = useState<LibraryLevelFilter>(currentLevel);
  const [draftStatus, setDraftStatus] =
    useState<LibraryStatusFilter>(currentStatus);
  const [draftSort, setDraftSort] = useState<LibrarySortOption>(currentSort);

  const handleReset = () => {
    setDraftLevel(defaultLevel);
    setDraftStatus('all');
    setDraftSort('learning-order');
  };

  const handleApply = () => {
    onApply({
      level: draftLevel,
      status: draftStatus,
      sortBy: draftSort,
    });
    onClose();
  };

  return (
    <div
      className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={activeTab === 'filter' ? 'Filter kanji' : 'Sort kanji'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[84vh] flex flex-col rounded-t-3xl bg-[#FAF8F4] dark:bg-[#1A1815] border-t border-[#E5E1D8] dark:border-[#2C2A25]"
      >
        <div className="pt-3 pb-2 px-4 shrink-0 space-y-3 border-b border-[#E5E1D8] dark:border-[#2C2A25]">
          <div className="w-10 h-1.5 bg-[#D8D2C5] dark:bg-[#3A3731] rounded-full mx-auto" />
          <div className="flex items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter or sort"
              className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#EAE3D3] dark:bg-[#24221E]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'filter'}
                onClick={() => setActiveTab('filter')}
                className={`min-h-[40px] px-4 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'filter'
                    ? 'bg-white dark:bg-[#1A1815] text-[#1C1B19] dark:text-[#F3EFE6] shadow-xs'
                    : 'text-[#5E5A52] dark:text-[#A39E93]'
                }`}
              >
                Filter
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'sort'}
                onClick={() => setActiveTab('sort')}
                className={`min-h-[40px] px-4 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'sort'
                    ? 'bg-white dark:bg-[#1A1815] text-[#1C1B19] dark:text-[#F3EFE6] shadow-xs'
                    : 'text-[#5E5A52] dark:text-[#A39E93]'
                }`}
              >
                Sort
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close sheet"
              className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#5E5A52] dark:text-[#A39E93]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          {activeTab === 'filter' ? (
            <>
              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[#1C1B19] dark:text-[#F3EFE6]">
                  Status
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {STATUS_OPTIONS.map((opt) => {
                    const selected = draftStatus === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setDraftStatus(opt.value)}
                        className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-medium flex items-center justify-between transition-colors ${
                          selected
                            ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B] dark:text-[#F06B68]'
                            : 'border-[#DDD6C6] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-[#1C1B19] dark:text-[#F3EFE6]'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h2 className="font-display text-sm font-bold text-[#1C1B19] dark:text-[#F3EFE6]">
                  Level
                </h2>
                <div className="space-y-1.5">
                  {levelOptions.map((opt) => {
                    const selected = draftLevel === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setDraftLevel(opt.value)}
                        className={`w-full min-h-[44px] px-3.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                          selected
                            ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#C83E3B] dark:text-[#F06B68]'
                            : 'border-[#DDD6C6] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-[#1C1B19] dark:text-[#F3EFE6]'
                        }`}
                      >
                        <span className="truncate">
                          {formatLevelFilterOptionLabel(opt)}
                        </span>
                        <span className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-[11px] opacity-75">
                            {opt.count}
                          </span>
                          {selected && <Check className="w-4 h-4" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <h2 className="font-display text-sm font-bold text-[#1C1B19] dark:text-[#F3EFE6]">
                Sort order
              </h2>
              <div className="space-y-2">
                {SORT_OPTIONS.map((opt) => {
                  const selected = draftSort === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDraftSort(opt.value)}
                      className={`w-full min-h-[52px] px-3.5 py-2.5 rounded-lg border text-left flex items-center justify-between gap-3 transition-colors ${
                        selected
                          ? 'border-[#C83E3B] bg-[#C83E3B]/10 text-[#1C1B19] dark:text-[#F3EFE6]'
                          : 'border-[#DDD6C6] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-[#1C1B19] dark:text-[#F3EFE6]'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="text-[11px] text-[#5E5A52] dark:text-[#A39E93]">
                          {opt.description}
                        </div>
                      </div>
                      {selected && (
                        <Check
                          className="w-4 h-4 text-[#C83E3B] dark:text-[#F06B68] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="shrink-0 px-4 py-3 border-t border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#1A1815] grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[48px] px-4 rounded-lg border border-[#D8D2C5] dark:border-[#2C2A25] bg-white dark:bg-[#22201D] text-sm font-medium text-[#1C1B19] dark:text-[#F3EFE6]"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="min-h-[48px] px-4 rounded-lg bg-[#C83E3B] text-white text-sm font-medium hover:bg-[#AE322F] transition-colors"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}
