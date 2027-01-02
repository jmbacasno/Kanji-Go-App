import { cva, type VariantProps } from 'class-variance-authority';
import {
  Button as AriaButton,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-md text-base font-medium transition-all outline-none select-none cursor-pointer disabled:pointer-events-none disabled:opacity-50 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 data-focus-visible:border-ring data-focus-visible:ring-[3px] data-focus-visible:ring-ring/50 aria-invalid:border-danger aria-invalid:ring-danger/20 dark:aria-invalid:ring-danger/40 data-pressed:scale-[0.98]",
  {
    variants: {
      variant: {
        default:
          'bg-primary text-on-primary shadow-xs hover:bg-primary/90 data-hovered:bg-primary/90',
        destructive:
          'bg-danger text-on-danger shadow-xs hover:bg-danger/90 data-hovered:bg-danger/90 focus-visible:ring-danger/20 dark:focus-visible:ring-danger/40 dark:bg-danger/60',
        outline:
          'border border-outline bg-surface-low shadow-xs hover:bg-accent hover:text-on-accent data-hovered:bg-accent data-hovered:text-on-accent dark:bg-outline/30 dark:border-outline dark:hover:bg-outline/50 dark:data-hovered:bg-outline/50',
        secondary:
          'bg-secondary text-on-secondary shadow-xs hover:bg-secondary/80 data-hovered:bg-secondary/80',
        ghost:
          'hover:bg-accent hover:text-on-accent data-hovered:bg-accent data-hovered:text-on-accent dark:hover:bg-accent/50 dark:data-hovered:bg-accent/50',
        link: 'text-primary underline-offset-4 hover:underline data-hovered:underline',
      },
      size: {
        default: 'h-9 px-4 py-2 has-[>svg]:px-3',
        sm: 'h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5',
        lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
        icon: 'size-9',
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends AriaButtonProps,
    VariantProps<typeof buttonVariants> {}

function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <AriaButton
      data-slot="button"
      className={composeRenderProps(className, (className) =>
        cn(buttonVariants({ variant, size }), className)
      )}
      {...props}
    />
  );
}

export { Button, buttonVariants };
