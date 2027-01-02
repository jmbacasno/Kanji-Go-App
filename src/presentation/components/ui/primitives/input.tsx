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
          'file:text-on-surface placeholder:text-on-surface-subtle selection:bg-primary selection:text-on-primary dark:bg-outline/30 border-outline flex h-9 w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-base file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 data-disabled:pointer-events-none data-disabled:cursor-not-allowed data-disabled:opacity-50',
          'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] data-focused:border-ring data-focused:ring-ring/50 data-focused:ring-[3px]',
          'aria-invalid:ring-danger/20 dark:aria-invalid:ring-danger/40 aria-invalid:border-danger data-invalid:ring-danger/20 dark:data-invalid:ring-danger/40 data-invalid:border-danger',
          className
        )
      )}
      {...props}
    />
  );
}

export { Input };
