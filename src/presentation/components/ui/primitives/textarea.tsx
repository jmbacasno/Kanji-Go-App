import {
  TextArea as AriaTextArea,
  composeRenderProps,
  type TextAreaProps as AriaTextAreaProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

function Textarea({ className, ...props }: AriaTextAreaProps) {
  return (
    <AriaTextArea
      data-slot="textarea"
      className={composeRenderProps(className, (className) =>
        cn(
          'border-outline placeholder:text-on-surface-subtle selection:bg-primary selection:text-on-primary dark:bg-outline/30 flex field-sizing-content min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50',
          'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] data-focused:border-ring data-focused:ring-ring/50 data-focused:ring-[3px]',
          'aria-invalid:ring-danger/20 dark:aria-invalid:ring-danger/40 aria-invalid:border-danger data-invalid:ring-danger/20 dark:data-invalid:ring-danger/40 data-invalid:border-danger',
          className
        )
      )}
      {...props}
    />
  );
}

export { Textarea };
