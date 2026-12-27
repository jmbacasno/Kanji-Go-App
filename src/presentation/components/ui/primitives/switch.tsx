import { cva, type VariantProps } from 'class-variance-authority';
import {
  Switch as AriaSwitch,
  composeRenderProps,
  type SwitchProps as AriaSwitchProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

const switchTrackVariants = cva(
  'inline-flex shrink-0 items-center rounded-full border border-transparent bg-input p-0.5 shadow-xs transition-colors outline-none dark:bg-input/80 group-data-selected/switch:bg-primary group-data-focus-visible/switch:border-ring group-data-focus-visible/switch:ring-[3px] group-data-focus-visible/switch:ring-ring/50 group-data-invalid/switch:border-destructive group-data-invalid/switch:ring-[3px] group-data-invalid/switch:ring-destructive/20 dark:group-data-invalid/switch:ring-destructive/40',
  {
    variants: {
      size: {
        default: 'h-5 w-9',
        sm: 'h-4 w-7',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  }
);

const switchThumbVariants = cva(
  'pointer-events-none block rounded-full bg-background ring-0 shadow-xs transition-transform dark:bg-foreground dark:group-data-selected/switch:bg-primary-foreground translate-x-0',
  {
    variants: {
      size: {
        default: 'size-4 group-data-selected/switch:translate-x-4',
        sm: 'size-3 group-data-selected/switch:translate-x-3',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  }
);

export interface SwitchProps
  extends AriaSwitchProps,
    VariantProps<typeof switchTrackVariants> {
  trackClassName?: string;
  thumbClassName?: string;
  indicatorPlacement?: 'start' | 'end';
}

function Switch({
  className,
  trackClassName,
  thumbClassName,
  size = 'default',
  indicatorPlacement = 'start',
  children,
  ...props
}: SwitchProps) {
  return (
    <AriaSwitch
      data-slot="switch"
      data-size={size}
      className={composeRenderProps(className, (className) =>
        cn(
          'group/switch inline-flex items-center gap-3 text-sm font-medium leading-none select-none cursor-pointer outline-none data-disabled:cursor-not-allowed data-disabled:opacity-50',
          indicatorPlacement === 'end' && 'w-full justify-between',
          className
        )
      )}
      {...props}
    >
      {composeRenderProps(children, (children) => {
        const indicator = (
          <span
            data-slot="switch-track"
            aria-hidden="true"
            className={cn(switchTrackVariants({ size }), trackClassName)}
          >
            <span
              data-slot="switch-thumb"
              className={cn(switchThumbVariants({ size }), thumbClassName)}
            />
          </span>
        );

        if (indicatorPlacement === 'end') {
          return (
            <>
              {children}
              {indicator}
            </>
          );
        }

        return (
          <>
            {indicator}
            {children}
          </>
        );
      })}
    </AriaSwitch>
  );
}

export { Switch, switchTrackVariants, switchThumbVariants };
