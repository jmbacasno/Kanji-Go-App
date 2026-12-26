import type { ComponentProps } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import {
  Button as AriaButton,
  Text as AriaText,
  UNSTABLE_Toast as AriaToast,
  UNSTABLE_ToastContent as AriaToastContent,
  UNSTABLE_ToastList as AriaToastList,
  UNSTABLE_ToastQueue as AriaToastQueue,
  UNSTABLE_ToastRegion as AriaToastRegion,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';
import { buttonVariants } from '@/presentation/components/ui/primitives/button';

export type ToastVariant = 'default' | 'success' | 'error' | 'warning' | 'info';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  description?: string;
  duration?: number;
  variant?: ToastVariant;
  action?: ToastAction;
  id?: string;
}

export interface ToastData {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
  action?: ToastAction;
}

const activeToastKeys = new Set<string>();

const toastQueue = new AriaToastQueue<ToastData>({
  maxVisibleToasts: 5,
});

let toastCounter = 0;

function enqueueToast(title: string, options: ToastOptions = {}): string {
  const id = options.id ?? `toast-${++toastCounter}`;
  const duration = options.duration ?? (options.action ? 6000 : 4000);
  const key = toastQueue.add(
    {
      id,
      title,
      description: options.description,
      variant: options.variant ?? 'default',
      action: options.action,
    },
    {
      timeout: duration > 0 ? duration : undefined,
      onClose: () => {
        activeToastKeys.delete(key);
      },
    }
  );
  activeToastKeys.add(key);
  return key;
}

interface ToastFunction {
  (title: string, options?: ToastOptions): string;
  success: (title: string, options?: Omit<ToastOptions, 'variant'>) => string;
  error: (title: string, options?: Omit<ToastOptions, 'variant'>) => string;
  warning: (title: string, options?: Omit<ToastOptions, 'variant'>) => string;
  info: (title: string, options?: Omit<ToastOptions, 'variant'>) => string;
  dismiss: (key?: string) => void;
}

const toast: ToastFunction = Object.assign(
  (title: string, options?: ToastOptions) => enqueueToast(title, options),
  {
    success: (title: string, options?: Omit<ToastOptions, 'variant'>) =>
      enqueueToast(title, { ...options, variant: 'success' }),
    error: (title: string, options?: Omit<ToastOptions, 'variant'>) =>
      enqueueToast(title, { ...options, variant: 'error' }),
    warning: (title: string, options?: Omit<ToastOptions, 'variant'>) =>
      enqueueToast(title, { ...options, variant: 'warning' }),
    info: (title: string, options?: Omit<ToastOptions, 'variant'>) =>
      enqueueToast(title, { ...options, variant: 'info' }),
    dismiss: (key?: string) => {
      if (key) {
        toastQueue.close(key);
        activeToastKeys.delete(key);
        return;
      }
      for (const activeKey of Array.from(activeToastKeys)) {
        toastQueue.close(activeKey);
        activeToastKeys.delete(activeKey);
      }
    },
  }
);

function ToastIcon({ variant }: { variant: ToastVariant }) {
  if (variant === 'success') {
    return (
      <CheckCircle2
        className="size-4 shrink-0 text-[#2E7D5B] dark:text-[#57B389]"
        aria-hidden="true"
      />
    );
  }
  if (variant === 'error') {
    return (
      <AlertCircle
        className="size-4 shrink-0 text-destructive"
        aria-hidden="true"
      />
    );
  }
  if (variant === 'warning') {
    return (
      <AlertTriangle
        className="size-4 shrink-0 text-[#B45309] dark:text-[#FBBF24]"
        aria-hidden="true"
      />
    );
  }
  if (variant === 'info') {
    return (
      <Info
        className="size-4 shrink-0 text-[#23406B] dark:text-[#6D94CE]"
        aria-hidden="true"
      />
    );
  }
  return null;
}

export interface ToasterProps extends Omit<ComponentProps<'div'>, 'children'> {
  'aria-label'?: string;
}

function Toaster({
  className,
  'aria-label': ariaLabel = 'Notifications',
}: ToasterProps) {
  return (
    <AriaToastRegion
      queue={toastQueue}
      aria-label={ariaLabel}
      className={cn(
        'pointer-events-none fixed inset-x-4 bottom-20 z-50 flex flex-col items-stretch sm:inset-x-auto sm:right-5 md:bottom-5 sm:w-[360px] outline-none',
        className
      )}
    >
      <AriaToastList<ToastData> className="flex flex-col gap-2 outline-none">
        {({ toast: item }) => {
          const { title, description, variant, action } = item.content;
          return (
            <AriaToast
              toast={item}
              data-slot="toast"
              data-variant={variant}
              className={cn(
                'pointer-events-auto relative flex w-full items-start gap-3 rounded-lg border border-border bg-popover p-3.5 text-popover-foreground shadow-lg outline-none',
                'focus-visible:ring-[3px] focus-visible:ring-ring/50 data-focus-visible:ring-[3px] data-focus-visible:ring-ring/50',
                variant === 'error' && 'border-destructive/40',
                variant === 'success' && 'border-[#2E7D5B]/35 dark:border-[#57B389]/40'
              )}
            >
              <div className="mt-0.5 empty:hidden">
                <ToastIcon variant={variant} />
              </div>

              <AriaToastContent className="flex min-w-0 flex-1 flex-col gap-1">
                <AriaText
                  slot="title"
                  className="text-sm font-medium leading-snug text-popover-foreground"
                >
                  {title}
                </AriaText>
                {description && (
                  <AriaText
                    slot="description"
                    className="text-xs leading-relaxed text-muted-foreground"
                  >
                    {description}
                  </AriaText>
                )}
                {action && (
                  <div className="pt-1.5">
                    <AriaButton
                      onPress={() => {
                        action.onClick();
                        toast.dismiss(item.key);
                      }}
                      className={cn(
                        buttonVariants({ variant: 'default', size: 'sm' }),
                        'h-7 px-2.5 text-xs font-medium'
                      )}
                    >
                      {action.label}
                    </AriaButton>
                  </div>
                )}
              </AriaToastContent>

              <AriaButton
                slot="close"
                aria-label="Dismiss notification"
                className={cn(
                  buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
                  'size-7 -mr-1 -mt-1 shrink-0 text-muted-foreground hover:text-foreground'
                )}
              >
                <X className="size-3.5" aria-hidden="true" />
              </AriaButton>
            </AriaToast>
          );
        }}
      </AriaToastList>
    </AriaToastRegion>
  );
}

export { Toaster, toast, toastQueue };
