import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  DialogTrigger as AriaDialogTrigger,
  Heading as AriaHeading,
  Modal as AriaModal,
  ModalOverlay as AriaModalOverlay,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
  type DialogProps as AriaDialogProps,
  type DialogTriggerProps as AriaDialogTriggerProps,
  type HeadingProps as AriaHeadingProps,
  type ModalOverlayProps as AriaModalOverlayProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

const sheetOverlayVariants = cva(
  'fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex',
  {
    variants: {
      side: {
        right: 'items-stretch justify-end',
        left: 'items-stretch justify-start',
        top: 'items-start justify-center',
        bottom: 'items-end justify-center',
      },
    },
    defaultVariants: {
      side: 'right',
    },
  }
);

const sheetContentVariants = cva(
  'bg-popover text-popover-foreground border-border relative flex flex-col outline-none shadow-lg overflow-hidden',
  {
    variants: {
      side: {
        right: 'h-full w-3/4 border-l sm:max-w-sm',
        left: 'h-full w-3/4 border-r sm:max-w-sm',
        top: 'w-full max-h-[85vh] border-b',
        bottom: 'w-full max-h-[85vh] border-t',
      },
    },
    defaultVariants: {
      side: 'right',
    },
  }
);

export type SheetSide = NonNullable<
  VariantProps<typeof sheetContentVariants>['side']
>;

function Sheet(props: AriaDialogTriggerProps) {
  return <AriaDialogTrigger data-slot="sheet" {...props} />;
}

function SheetTrigger(props: AriaButtonProps) {
  return <AriaButton data-slot="sheet-trigger" {...props} />;
}

function SheetClose({ className, ...props }: AriaButtonProps) {
  return (
    <AriaButton
      slot="close"
      data-slot="sheet-close"
      className={composeRenderProps(className, (className) => cn(className))}
      {...props}
    />
  );
}

export interface SheetContentProps
  extends Omit<AriaModalOverlayProps, 'children'>,
    VariantProps<typeof sheetContentVariants> {
  children?: AriaDialogProps['children'];
  contentClassName?: string;
  dialogClassName?: string;
  showCloseButton?: boolean;
  'aria-label'?: string;
}

function SheetContent({
  className,
  contentClassName,
  dialogClassName,
  side = 'right',
  isDismissable = true,
  showCloseButton = true,
  children,
  'aria-label': ariaLabel,
  ...props
}: SheetContentProps) {
  return (
    <AriaModalOverlay
      data-slot="sheet-overlay"
      data-sheet-overlay=""
      isDismissable={isDismissable}
      className={composeRenderProps(className, (className) =>
        cn(sheetOverlayVariants({ side }), className)
      )}
      {...props}
    >
      <AriaModal
        data-slot="sheet-content"
        data-sheet-content=""
        data-side={side}
        className={cn(sheetContentVariants({ side }), contentClassName)}
      >
        <AriaDialog
          aria-label={ariaLabel}
          className={cn(
            'relative flex flex-1 min-h-0 flex-col gap-4 outline-none',
            dialogClassName
          )}
        >
          {composeRenderProps(children, (renderedChildren) => (
            <>
              {renderedChildren}
              {showCloseButton && (
                <SheetClose
                  aria-label="Close"
                  className="absolute top-4 right-4 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground opacity-70 transition-opacity hover:opacity-100 hover:bg-accent hover:text-accent-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <X className="size-4" aria-hidden="true" />
                </SheetClose>
              )}
            </>
          ))}
        </AriaDialog>
      </AriaModal>
    </AriaModalOverlay>
  );
}

function SheetHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-header"
      className={cn('flex flex-col gap-1.5 p-4 pr-12 shrink-0', className)}
      {...props}
    />
  );
}

function SheetBody({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-body"
      className={cn(
        'flex-1 min-h-0 overflow-y-auto px-4 pb-4 [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent]',
        className
      )}
      {...props}
    />
  );
}

function SheetFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn('mt-auto flex flex-col gap-2 p-4 shrink-0', className)}
      {...props}
    />
  );
}

function SheetTitle({ className, ...props }: AriaHeadingProps) {
  return (
    <AriaHeading
      slot="title"
      data-slot="sheet-title"
      className={cn('text-foreground text-base font-semibold leading-none', className)}
      {...props}
    />
  );
}

function SheetDescription({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="sheet-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
  );
}

export {
  Sheet,
  SheetBody,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
};
