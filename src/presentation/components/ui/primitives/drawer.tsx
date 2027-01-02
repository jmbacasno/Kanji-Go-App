import type { ComponentProps } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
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

const drawerOverlayVariants = cva(
  'fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex',
  {
    variants: {
      direction: {
        bottom: 'items-end justify-center',
        top: 'items-start justify-center',
        left: 'items-stretch justify-start',
        right: 'items-stretch justify-end',
      },
    },
    defaultVariants: {
      direction: 'bottom',
    },
  }
);

const drawerContentVariants = cva(
  'bg-surface text-on-surface border-outline-subtle flex flex-col outline-none shadow-xl overflow-hidden',
  {
    variants: {
      direction: {
        bottom:
          'w-full max-h-[85vh] rounded-t-2xl border-t',
        top: 'w-full max-h-[85vh] rounded-b-2xl border-b',
        left: 'h-full w-[min(320px,85vw)] border-r',
        right: 'h-full w-[min(380px,90vw)] border-l',
      },
    },
    defaultVariants: {
      direction: 'bottom',
    },
  }
);

export type DrawerDirection = NonNullable<
  VariantProps<typeof drawerContentVariants>['direction']
>;

function Drawer(props: AriaDialogTriggerProps) {
  return <AriaDialogTrigger data-slot="drawer" {...props} />;
}

function DrawerTrigger(props: AriaButtonProps) {
  return <AriaButton data-slot="drawer-trigger" {...props} />;
}

export interface DrawerContentProps
  extends Omit<AriaModalOverlayProps, 'children'>,
    VariantProps<typeof drawerContentVariants> {
  children?: AriaDialogProps['children'];
  dialogClassName?: string;
  contentClassName?: string;
  showHandle?: boolean;
  'aria-label'?: string;
}

function DrawerContent({
  className,
  contentClassName,
  dialogClassName,
  direction = 'bottom',
  isDismissable = true,
  showHandle = direction === 'bottom',
  children,
  'aria-label': ariaLabel,
  ...props
}: DrawerContentProps) {
  return (
    <AriaModalOverlay
      data-slot="drawer-overlay"
      data-drawer-overlay=""
      isDismissable={isDismissable}
      className={composeRenderProps(className, (className) =>
        cn(drawerOverlayVariants({ direction }), className)
      )}
      {...props}
    >
      <AriaModal
        data-slot="drawer-content"
        data-drawer-content=""
        data-direction={direction}
        className={cn(drawerContentVariants({ direction }), contentClassName)}
      >
        <AriaDialog
          aria-label={ariaLabel}
          className={cn('flex flex-1 min-h-0 flex-col outline-none', dialogClassName)}
        >
          {composeRenderProps(children, (renderedChildren) => (
            <>
              {showHandle && (
                <div
                  aria-hidden="true"
                  className="mx-auto mt-3 h-1.5 w-10 shrink-0 rounded-full bg-surface-high"
                />
              )}
              {renderedChildren}
            </>
          ))}
        </AriaDialog>
      </AriaModal>
    </AriaModalOverlay>
  );
}

function DrawerHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="drawer-header"
      className={cn('flex flex-col gap-1.5 px-4 pt-4 pb-3 shrink-0', className)}
      {...props}
    />
  );
}

function DrawerBody({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="drawer-body"
      className={cn(
        'flex-1 min-h-0 overflow-y-auto px-4 pb-4 [scrollbar-width:thin] [scrollbar-color:var(--outline)_transparent]',
        className
      )}
      {...props}
    />
  );
}

function DrawerFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn('mt-auto flex flex-col gap-2 px-4 py-3 shrink-0', className)}
      {...props}
    />
  );
}

function DrawerTitle({ className, ...props }: AriaHeadingProps) {
  return (
    <AriaHeading
      slot="title"
      data-slot="drawer-title"
      className={cn('text-on-surface text-lg font-semibold leading-none', className)}
      {...props}
    />
  );
}

function DrawerDescription({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="drawer-description"
      className={cn('text-on-surface-subtle text-base', className)}
      {...props}
    />
  );
}

function DrawerClose({ className, ...props }: AriaButtonProps) {
  return (
    <AriaButton
      slot="close"
      data-slot="drawer-close"
      className={composeRenderProps(className, (className) =>
        cn(className)
      )}
      {...props}
    />
  );
}

export {
  Drawer,
  DrawerTrigger,
  DrawerContent,
  DrawerHeader,
  DrawerBody,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
  DrawerClose,
};
