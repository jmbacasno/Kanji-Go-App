import { useEffect, useRef, useState } from 'react';
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  Popover as AriaPopover,
} from 'react-aria-components';
import { badgeVariants } from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';
import type { PartOfSpeechGroup } from '@/presentation/utils/posFormatters';

interface PosCategoryBadgeProps {
  group: PartOfSpeechGroup;
}

export function PosCategoryBadge({ group }: PosCategoryBadgeProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  useEffect(() => clearCloseTimer, []);

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 120);
  };

  return (
    <>
      <AriaButton
        ref={triggerRef}
        onPress={() => {
          clearCloseTimer();
          setIsOpen((prev) => !prev);
        }}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse') return;
          clearCloseTimer();
          setIsOpen(true);
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'mouse') return;
          scheduleClose();
        }}
        aria-expanded={isOpen}
        className={cn(
          badgeVariants({ variant: 'outline' }),
          'cursor-pointer hover:border-on-surface/40 hover:bg-surface-high/60 outline-none'
        )}
      >
        {group.category}
      </AriaButton>

      <AriaPopover
        triggerRef={triggerRef}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        isNonModal
        offset={6}
        placement="top"
        onPointerEnter={(event) => {
          if (event.pointerType !== 'mouse') return;
          clearCloseTimer();
        }}
        onPointerLeave={(event) => {
          if (event.pointerType !== 'mouse') return;
          scheduleClose();
        }}
        className="z-50 max-w-64 rounded-lg border border-outline-subtle bg-surface px-3 py-2 text-on-surface shadow-md outline-none"
      >
        <AriaDialog
          aria-label={`${group.category} details`}
          className="space-y-1.5 outline-none"
        >
          <div className="text-xs font-semibold uppercase tracking-wide text-on-surface-subtle">
            {group.category}
          </div>
          <div className="space-y-1">
            {group.details.map((detail) => (
              <div key={detail.tag} className="text-sm leading-snug">
                <span className="font-medium text-on-surface">
                  {detail.label}
                </span>
                {detail.description !== detail.label && (
                  <span className="text-on-surface-subtle">
                    {' '}
                    — {detail.description}
                  </span>
                )}
              </div>
            ))}
          </div>
        </AriaDialog>
      </AriaPopover>
    </>
  );
}
