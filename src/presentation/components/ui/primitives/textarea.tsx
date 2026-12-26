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
          'border-input placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 flex field-sizing-content min-h-16 w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs transition-[color,box-shadow] outline-none disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50 md:text-sm',
          'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] data-focused:border-ring data-focused:ring-ring/50 data-focused:ring-[3px]',
          'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive data-invalid:ring-destructive/20 dark:data-invalid:ring-destructive/40 data-invalid:border-destructive',
          className
        )
      )}
      {...props}
    />
  );
}

export { Textarea };
