import { ChevronDown, ChevronRight } from 'lucide-react';
import type { KanjiEntry } from '@/domain/entities/kanji';
import { Button } from '@/presentation/components/ui/primitives';

interface LibraryGroupHeaderProps {
  groupKey: string;
  label: string;
  items: KanjiEntry[];
  isCollapsed: boolean;
  isFirst: boolean;
  height: number;
  translateY: number;
  multiSelectMode: boolean;
  allGroupSelected: boolean;
  onToggleCollapse: (groupKey: string) => void;
  onToggleGroupSelection: (items: readonly KanjiEntry[]) => void;
}

export function LibraryGroupHeader({
  groupKey,
  label,
  items,
  isCollapsed,
  isFirst,
  height,
  translateY,
  multiSelectMode,
  allGroupSelected,
  onToggleCollapse,
  onToggleGroupSelection,
}: LibraryGroupHeaderProps) {
  return (
    <div
      className={`absolute left-0 top-0 w-full flex flex-col justify-end ${
        isFirst ? 'pb-2' : 'pt-3 pb-2'
      }`}
      style={{
        height: `${height}px`,
        transform: `translateY(${translateY}px)`,
      }}
    >
      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-border">
        <Button
          variant="ghost"
          aria-expanded={!isCollapsed}
          onPress={() => onToggleCollapse(groupKey)}
          className="px-1 min-w-0 min-h-[36px] text-left text-foreground hover:bg-transparent hover:text-[#C83E3B] dark:hover:text-[#F06B68]"
        >
          {isCollapsed ? (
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
            {label}
          </h2>
          <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0">
            {items.length}
          </span>
        </Button>

        {multiSelectMode && (
          <Button
            variant="outline"
            size="sm"
            onPress={() => onToggleGroupSelection(items)}
            className="min-h-[36px] px-2.5 text-xs font-medium bg-card hover:border-[#23406B] shrink-0"
          >
            {allGroupSelected ? 'Clear group' : 'Select group'}
          </Button>
        )}
      </div>
    </div>
  );
}
