import { BookmarkPlus } from 'lucide-react';
import type { MasteryStatus } from '@/domain/entities/progress';
import { Button } from '@/presentation/components/ui/primitives';

interface LibraryBulkActionBarProps {
  selectedCount: number;
  allVisibleSelected: boolean;
  hasVisibleItems: boolean;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onCancel: () => void;
  onBulkAddToStudyList: () => void;
  onBulkUpdateStatus: (status: MasteryStatus) => void;
}

export function LibraryBulkActionBar({
  selectedCount,
  allVisibleSelected,
  hasVisibleItems,
  onSelectAll,
  onClearSelection,
  onCancel,
  onBulkAddToStudyList,
  onBulkUpdateStatus,
}: LibraryBulkActionBarProps) {
  return (
    <div
      role="region"
      aria-label="Bulk selection actions"
      className="fixed left-0 right-0 bottom-16 md:bottom-0 md:left-60 group-data-[state=collapsed]/sidebar-wrapper:md:left-16 transition-[left] duration-200 z-40 bg-background/95 backdrop-blur-md border-t border-border px-3 sm:px-6 py-2.5 shadow-lg"
    >
      <div className="w-full flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap mr-0.5">
            {selectedCount} selected
          </span>
          <Button
            variant="outline"
            size="sm"
            isDisabled={!hasVisibleItems || allVisibleSelected}
            onPress={onSelectAll}
            className="min-h-[40px] px-2.5 sm:px-3 text-xs font-medium bg-card hover:border-[#23406B] whitespace-nowrap"
          >
            Select all
          </Button>
          {selectedCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onPress={onClearSelection}
              className="min-h-[40px] px-2.5 sm:px-3 text-xs font-medium bg-card whitespace-nowrap"
            >
              Clear
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onPress={onCancel}
            className="min-h-[40px] px-2.5 sm:px-3 text-xs font-medium bg-card whitespace-nowrap"
          >
            Cancel
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Button
            variant="outline"
            size="sm"
            isDisabled={selectedCount === 0}
            onPress={onBulkAddToStudyList}
            className="min-h-[40px] px-3 border-[#23406B]/40 bg-[#23406B]/10 text-[#23406B] dark:text-[#6D94CE] text-xs font-semibold hover:bg-[#23406B]/15 hover:text-[#23406B] dark:hover:text-[#6D94CE] whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add to Study List</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            isDisabled={selectedCount === 0}
            onPress={() => onBulkUpdateStatus('new')}
            className="min-h-[40px] px-3 text-xs font-medium bg-card whitespace-nowrap"
          >
            New
          </Button>
          <Button
            variant="outline"
            size="sm"
            isDisabled={selectedCount === 0}
            onPress={() => onBulkUpdateStatus('learning')}
            className="min-h-[40px] px-3 border-[#23406B]/30 dark:border-[#6D94CE]/40 bg-[#23406B]/[0.11] dark:bg-[#6D94CE]/[0.18] text-[#23406B] dark:text-[#A9C4EC] text-xs font-semibold hover:bg-[#23406B]/[0.16] hover:text-[#23406B] dark:hover:bg-[#6D94CE]/[0.24] dark:hover:text-[#A9C4EC] whitespace-nowrap"
          >
            Learning
          </Button>
          <Button
            size="sm"
            isDisabled={selectedCount === 0}
            onPress={() => onBulkUpdateStatus('mastered')}
            className="min-h-[40px] px-3 bg-[#4C6632] hover:bg-[#3F5628] text-white text-xs font-semibold whitespace-nowrap"
          >
            Mastered
          </Button>
        </div>
      </div>
    </div>
  );
}
