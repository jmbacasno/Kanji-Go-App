import type { ComponentProps } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import {
  Button as AriaButton,
  Header as AriaHeader,
  ListBox as AriaListBox,
  ListBoxItem as AriaListBoxItem,
  ListBoxSection as AriaListBoxSection,
  Popover as AriaPopover,
  Select as AriaSelect,
  SelectValue as AriaSelectValue,
  Separator as AriaSeparator,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
  type ListBoxItemProps as AriaListBoxItemProps,
  type ListBoxProps as AriaListBoxProps,
  type ListBoxSectionProps as AriaListBoxSectionProps,
  type PopoverProps as AriaPopoverProps,
  type SelectProps as AriaSelectProps,
  type SelectValueProps as AriaSelectValueProps,
  type SeparatorProps as AriaSeparatorProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

function Select<T extends object, M extends 'single' | 'multiple' = 'single'>({
  className,
  ...props
}: AriaSelectProps<T, M>) {
  return (
    <AriaSelect
      data-slot="select"
      className={composeRenderProps(className, (className) =>
        cn('group/select flex w-full flex-col gap-2', className)
      )}
      {...props}
    />
  );
}

function SelectTrigger({
  className,
  size = 'default',
  children,
  ...props
}: AriaButtonProps & { size?: 'sm' | 'default' }) {
  return (
    <AriaButton
      data-slot="select-trigger"
      data-size={size}
      className={composeRenderProps(className, (className) =>
        cn(
          'border-input bg-transparent text-foreground flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none cursor-pointer',
          'data-[size=default]:h-9 data-[size=sm]:h-8',
          'dark:bg-input/30 dark:hover:bg-input/50 dark:data-hovered:bg-input/50',
          'hover:bg-accent/40 data-hovered:bg-accent/40',
          'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] data-focus-visible:border-ring data-focus-visible:ring-ring/50 data-focus-visible:ring-[3px]',
          'aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 group-data-invalid/select:border-destructive group-data-invalid/select:ring-destructive/20 dark:group-data-invalid/select:ring-destructive/40',
          'disabled:cursor-not-allowed disabled:opacity-50 data-disabled:cursor-not-allowed data-disabled:opacity-50',
          '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
          className
        )
      )}
      {...props}
    >
      {composeRenderProps(children, (children) => (
        <>
          {children}
          <ChevronDown
            className="text-muted-foreground size-4 shrink-0 opacity-60 transition-transform duration-150 group-data-[open]/select:rotate-180"
            aria-hidden="true"
          />
        </>
      ))}
    </AriaButton>
  );
}

function SelectValue<T extends object>({
  className,
  ...props
}: AriaSelectValueProps<T>) {
  return (
    <AriaSelectValue
      data-slot="select-value"
      className={composeRenderProps(className, (className) =>
        cn(
          'flex min-w-0 flex-1 items-center gap-2 truncate text-left data-placeholder:text-muted-foreground',
          className
        )
      )}
      {...props}
    />
  );
}

function SelectPopover({
  className,
  offset = 4,
  ...props
}: AriaPopoverProps) {
  return (
    <AriaPopover
      data-slot="select-content"
      offset={offset}
      className={composeRenderProps(className, (className) =>
        cn(
          'bg-popover text-popover-foreground z-50 min-w-(--trigger-width) overflow-hidden rounded-md border shadow-md outline-none',
          className
        )
      )}
      {...props}
    />
  );
}

function SelectListBox<T extends object>({
  className,
  ...props
}: AriaListBoxProps<T>) {
  return (
    <AriaListBox
      data-slot="select-listbox"
      className={cn(
        'max-h-72 overflow-y-auto p-1 outline-none [scrollbar-width:thin] [scrollbar-color:var(--border)_transparent]',
        typeof className === 'string' ? className : undefined
      )}
      {...props}
    />
  );
}

function SelectSection<T extends object>({
  className,
  ...props
}: AriaListBoxSectionProps<T>) {
  return (
    <AriaListBoxSection
      data-slot="select-section"
      className={cn('space-y-0.5', className)}
      {...props}
    />
  );
}

function SelectHeader({
  className,
  ...props
}: ComponentProps<typeof AriaHeader>) {
  return (
    <AriaHeader
      data-slot="select-header"
      className={cn(
        'text-muted-foreground px-2 py-1.5 text-xs font-medium',
        className
      )}
      {...props}
    />
  );
}

function SelectItem<T extends object>({
  className,
  children,
  ...props
}: AriaListBoxItemProps<T>) {
  return (
    <AriaListBoxItem
      data-slot="select-item"
      textValue={
        props.textValue ?? (typeof children === 'string' ? children : undefined)
      }
      className={composeRenderProps(className, (className) =>
        cn(
          'relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-none select-none',
          'data-focused:bg-accent data-focused:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground',
          'data-disabled:pointer-events-none data-disabled:opacity-50',
          '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*="size-"])]:size-4',
          className
        )
      )}
      {...props}
    >
      {composeRenderProps(children, (children, { isSelected }) => (
        <>
          <span className="flex min-w-0 flex-1 items-center gap-2 truncate">
            {children}
          </span>
          {isSelected && (
            <span className="absolute right-2 flex size-3.5 items-center justify-center">
              <Check className="size-4" aria-hidden="true" />
            </span>
          )}
        </>
      ))}
    </AriaListBoxItem>
  );
}

function SelectSeparator({ className, ...props }: AriaSeparatorProps) {
  return (
    <AriaSeparator
      data-slot="select-separator"
      className={cn('bg-border pointer-events-none -mx-1 my-1 h-px', className)}
      {...props}
    />
  );
}

export {
  Select,
  SelectTrigger,
  SelectValue,
  SelectPopover,
  SelectListBox,
  SelectSection,
  SelectHeader,
  SelectItem,
  SelectSeparator,
};
