import { useEffect, type ReactNode } from 'react';
import { Undo2, X } from 'lucide-react';
import { Button, ScrollArea } from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';

export type ReviewCounterBucket = 'new' | 'learning' | 'review';

export interface ReviewSessionCounts {
  newCount: number;
  learningCount: number;
  reviewCount: number;
}

interface ReviewSessionShellProps {
  counts: ReviewSessionCounts;
  activeBucket: ReviewCounterBucket;
  onExit: () => void;
  canUndo?: boolean;
  undoDisabled?: boolean;
  onUndo?: () => void;
  bodyClassName?: string;
  footer: ReactNode;
  children: ReactNode;
}

const COUNTER_META: {
  key: ReviewCounterBucket;
  label: string;
  field: keyof ReviewSessionCounts;
  activeClass: string;
}[] = [
  {
    key: 'new',
    label: 'New',
    field: 'newCount',
    activeClass: 'text-info',
  },
  {
    key: 'learning',
    label: 'Learning',
    field: 'learningCount',
    activeClass: 'text-danger',
  },
  {
    key: 'review',
    label: 'Review',
    field: 'reviewCount',
    activeClass: 'text-success',
  },
];

export function ReviewSessionShell({
  counts,
  activeBucket,
  onExit,
  canUndo = false,
  undoDisabled = false,
  onUndo,
  bodyClassName,
  footer,
  children,
}: ReviewSessionShellProps) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  const totalRemaining =
    counts.newCount + counts.learningCount + counts.reviewCount;

  return (
    <div className="fixed inset-0 z-[45] bg-surface-low flex flex-col">
      <header className="shrink-0 w-full max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Exit review session"
          onPress={onExit}
          className="size-10 shrink-0 text-on-surface-subtle hover:text-on-surface"
        >
          <X className="size-5" aria-hidden="true" />
        </Button>

        <nav
          aria-label={`Remaining review cards: ${counts.newCount} new, ${counts.learningCount} learning, ${counts.reviewCount} review (${totalRemaining} total)`}
          className="flex items-center justify-center gap-5 sm:gap-7"
        >
          {COUNTER_META.map(({ key, label, field, activeClass }) => {
            const value = counts[field];
            const isActive = activeBucket === key;
            return (
              <div
                key={key}
                aria-current={isActive ? 'step' : undefined}
                className={cn(
                  'flex items-baseline gap-1.5 pb-1 border-b-2 transition-colors',
                  isActive
                    ? cn('border-current', activeClass)
                    : 'border-transparent',
                  !isActive && value > 0 && activeClass,
                  !isActive && value === 0 && 'text-on-surface-subtle/45'
                )}
              >
                <span className="font-mono text-base sm:text-lg font-bold tabular-nums leading-none">
                  {value}
                </span>
                <span className="text-xs sm:text-sm font-medium leading-none">
                  {label}
                </span>
              </div>
            );
          })}
        </nav>

        {onUndo ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Undo last answer"
            isDisabled={!canUndo || undoDisabled}
            onPress={onUndo}
            className="size-10 shrink-0 text-on-surface-subtle hover:text-on-surface disabled:opacity-30 data-disabled:opacity-30"
          >
            <Undo2 className="size-5" aria-hidden="true" />
          </Button>
        ) : (
          <div className="size-10 shrink-0" aria-hidden="true" />
        )}
      </header>

      <ScrollArea className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
        <div
          className={cn(
            'w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 min-h-full flex flex-col justify-center',
            bodyClassName
          )}
        >
          {children}
        </div>
      </ScrollArea>

      <footer className="shrink-0 border-t border-outline-subtle bg-surface-low pb-[env(safe-area-inset-bottom)]">
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 py-4 sm:py-5">
          {footer}
        </div>
      </footer>
    </div>
  );
}
