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
      className="fixed left-0 right-0 bottom-16 md:bottom-0 md:left-60 group-data-[state=collapsed]/sidebar-wrapper:md:left-16 transition-[left] duration-200 z-40 bg-surface-low/95 backdrop-blur-md border-t border-outline-subtle px-3 sm:px-6 py-2.5 shadow-lg"
    >
      <div className="w-full flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="font-mono text-sm sm:text-base font-semibold tabular-nums whitespace-nowrap mr-0.5">
            {selectedCount} selected
          </span>
          <Button
            variant="outline"
            size="sm"
            isDisabled={!hasVisibleItems || allVisibleSelected}
            onPress={onSelectAll}
            className="min-h-[40px] px-2.5 sm:px-3 text-sm font-medium bg-surface hover:border-info whitespace-nowrap"
          >
            Select all
          </Button>
          {selectedCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onPress={onClearSelection}
              className="min-h-[40px] px-2.5 sm:px-3 text-sm font-medium bg-surface whitespace-nowrap"
            >
              Clear
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onPress={onCancel}
            className="min-h-[40px] px-2.5 sm:px-3 text-sm font-medium bg-surface whitespace-nowrap"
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
            className="min-h-[40px] px-3 border-info/40 bg-info/10 text-info text-sm font-semibold hover:bg-info/15 hover:text-info whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add to Study List</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            isDisabled={selectedCount === 0}
            onPress={() => onBulkUpdateStatus('new')}
            className="min-h-[40px] px-3 text-sm font-medium bg-surface whitespace-nowrap"
          >
            New
          </Button>
          <Button
            variant="outline"
            size="sm"
            isDisabled={selectedCount === 0}
            onPress={() => onBulkUpdateStatus('learning')}
            className="min-h-[40px] px-3 border-info/35 bg-info-container text-on-info-container text-sm font-semibold hover:bg-info/20 hover:text-on-info-container whitespace-nowrap"
          >
            Learning
          </Button>
          <Button
            size="sm"
            isDisabled={selectedCount === 0}
            onPress={() => onBulkUpdateStatus('mastered')}
            className="min-h-[40px] px-3 bg-[#4C6632] hover:bg-[#3F5628] text-white text-sm font-semibold whitespace-nowrap"
          >
            Mastered
          </Button>
        </div>
      </div>
    </div>
  );
}
