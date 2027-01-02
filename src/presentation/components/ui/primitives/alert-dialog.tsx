import type { ComponentProps } from 'react';
import type { VariantProps } from 'class-variance-authority';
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
import { buttonVariants } from '@/presentation/components/ui/primitives/button';
import { cn } from '@/presentation/utils/cn';

function AlertDialog(props: AriaDialogTriggerProps) {
  return <AriaDialogTrigger data-slot="alert-dialog" {...props} />;
}

function AlertDialogTrigger(props: AriaButtonProps) {
  return <AriaButton data-slot="alert-dialog-trigger" {...props} />;
}

export interface AlertDialogContentProps
  extends Omit<AriaModalOverlayProps, 'children'> {
  children?: AriaDialogProps['children'];
  contentClassName?: string;
  dialogClassName?: string;
  'aria-label'?: string;
}

function AlertDialogContent({
  className,
  contentClassName,
  dialogClassName,
  isDismissable = false,
  children,
  'aria-label': ariaLabel,
  ...props
}: AlertDialogContentProps) {
  return (
    <AriaModalOverlay
      data-slot="alert-dialog-overlay"
      data-alert-dialog-overlay=""
      isDismissable={isDismissable}
      className={composeRenderProps(className, (className) =>
        cn(
          'fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4',
          className
        )
      )}
      {...props}
    >
      <AriaModal
        data-slot="alert-dialog-content"
        data-alert-dialog-content=""
        className={cn(
          'bg-surface text-on-surface border border-outline-subtle w-full max-w-[calc(100%-2rem)] sm:max-w-lg rounded-xl p-6 shadow-xl outline-none',
          contentClassName
        )}
      >
        <AriaDialog
          role="alertdialog"
          aria-label={ariaLabel}
          className={cn('grid gap-4 outline-none', dialogClassName)}
        >
          {children}
        </AriaDialog>
      </AriaModal>
    </AriaModalOverlay>
  );
}

function AlertDialogHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-dialog-header"
      className={cn('flex flex-col gap-2 text-center sm:text-left', className)}
      {...props}
    />
  );
}

function AlertDialogFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="alert-dialog-footer"
      className={cn(
        'flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
        className
      )}
      {...props}
    />
  );
}

function AlertDialogTitle({ className, ...props }: AriaHeadingProps) {
  return (
    <AriaHeading
      slot="title"
      data-slot="alert-dialog-title"
      className={cn(
        'text-on-surface text-xl font-semibold leading-none',
        className
      )}
      {...props}
    />
  );
}

function AlertDialogDescription({ className, ...props }: ComponentProps<'p'>) {
  return (
    <p
      data-slot="alert-dialog-description"
      className={cn('text-on-surface-subtle text-base', className)}
      {...props}
    />
  );
}

export interface AlertDialogActionProps
  extends AriaButtonProps,
    VariantProps<typeof buttonVariants> {}

function AlertDialogAction({
  className,
  variant = 'default',
  size = 'default',
  slot = 'close',
  ...props
}: AlertDialogActionProps) {
  return (
    <AriaButton
      slot={slot}
      data-slot="alert-dialog-action"
      className={composeRenderProps(className, (className) =>
        cn(buttonVariants({ variant, size }), className)
      )}
      {...props}
    />
  );
}

export interface AlertDialogCancelProps
  extends AriaButtonProps,
    VariantProps<typeof buttonVariants> {}

function AlertDialogCancel({
  className,
  variant = 'outline',
  size = 'default',
  slot = 'close',
  ...props
}: AlertDialogCancelProps) {
  return (
    <AriaButton
      slot={slot}
      data-slot="alert-dialog-cancel"
      className={composeRenderProps(className, (className) =>
        cn(buttonVariants({ variant, size }), className)
      )}
      {...props}
    />
  );
}

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
};
