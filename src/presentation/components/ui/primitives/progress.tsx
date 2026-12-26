import {
  ProgressBar as AriaProgressBar,
  composeRenderProps,
  type ProgressBarProps as AriaProgressBarProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

export interface ProgressProps extends AriaProgressBarProps {
  indicatorClassName?: string;
}

function Progress({
  className,
  indicatorClassName,
  value = 0,
  minValue = 0,
  maxValue = 100,
  ...props
}: ProgressProps) {
  return (
    <AriaProgressBar
      data-slot="progress"
      value={value}
      minValue={minValue}
      maxValue={maxValue}
      className={composeRenderProps(className, (className) =>
        cn(
          'relative h-2 w-full overflow-hidden rounded-full bg-primary/20',
          className
        )
      )}
      {...props}
    >
      {({ percentage = 0 }) => (
        <div
          data-slot="progress-indicator"
          className={cn(
            'h-full w-full flex-1 bg-primary transition-all duration-200',
            indicatorClassName
          )}
          style={{
            transform: `translateX(-${100 - Math.max(0, Math.min(100, percentage))}%)`,
          }}
        />
      )}
    </AriaProgressBar>
  );
}

export { Progress };
