import {
  Input as AriaInput,
  composeRenderProps,
  type InputProps as AriaInputProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

function Input({ className, type, ...props }: AriaInputProps) {
  return (
    <AriaInput
      type={type}
      data-slot="input"
      className={composeRenderProps(className, (className) =>
        cn(
          'file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50 md:text-sm',
          'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] data-focused:border-ring data-focused:ring-ring/50 data-focused:ring-[3px]',
          'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive data-invalid:ring-destructive/20 dark:data-invalid:ring-destructive/40 data-invalid:border-destructive',
          className
        )
      )}
      {...props}
    />
  );
}

export { Input };
