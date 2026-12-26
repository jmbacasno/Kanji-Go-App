import { useMemo, type ComponentProps, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
  FieldError as AriaFieldError,
  Label as AriaLabel,
  Text as AriaText,
  composeRenderProps,
  type FieldErrorProps as AriaFieldErrorProps,
  type LabelProps as AriaLabelProps,
  type TextProps as AriaTextProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

function FieldSet({ className, ...props }: ComponentProps<'fieldset'>) {
  return (
    <fieldset
      data-slot="field-set"
      className={cn(
        'flex flex-col gap-6',
        'has-[>[data-slot=checkbox-group]]:gap-3 has-[>[data-slot=radio-group]]:gap-3',
        className
      )}
      {...props}
    />
  );
}

function FieldLegend({
  className,
  variant = 'legend',
  ...props
}: ComponentProps<'legend'> & { variant?: 'legend' | 'label' }) {
  return (
    <legend
      data-slot="field-legend"
      data-variant={variant}
      className={cn(
        'mb-3 font-medium',
        'data-[variant=legend]:text-base',
        'data-[variant=label]:text-sm',
        className
      )}
      {...props}
    />
  );
}

function FieldGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-group"
      className={cn(
        'group/field-group @container/field-group flex w-full flex-col gap-7 data-[slot=checkbox-group]:gap-3 [&>[data-slot=field-group]]:gap-4',
        className
      )}
      {...props}
    />
  );
}

const fieldVariants = cva(
  'group/field flex w-full gap-2 data-[invalid=true]:text-destructive data-invalid:text-destructive',
  {
    variants: {
      orientation: {
        vertical: ['flex-col [&>*]:w-full [&>.sr-only]:w-auto'],
        horizontal: [
          'flex-row items-center',
          '[&>[data-slot=field-label]]:flex-auto',
          'has-[>[data-slot=field-content]]:items-start has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
        ],
        responsive: [
          'flex-col [&>*]:w-full [&>.sr-only]:w-auto @md/field-group:flex-row @md/field-group:items-center @md/field-group:[&>*]:w-auto',
          '@md/field-group:[&>[data-slot=field-label]]:flex-auto',
          '@md/field-group:has-[>[data-slot=field-content]]:items-start @md/field-group:has-[>[data-slot=field-content]]:[&>[role=checkbox],[role=radio]]:mt-px',
        ],
      },
    },
    defaultVariants: {
      orientation: 'vertical',
    },
  }
);

function Field({
  className,
  orientation = 'vertical',
  ...props
}: ComponentProps<'div'> & VariantProps<typeof fieldVariants>) {
  return (
    <div
      role="group"
      data-slot="field"
      data-orientation={orientation}
      className={cn(fieldVariants({ orientation }), className)}
      {...props}
    />
  );
}

function FieldContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-content"
      className={cn(
        'group/field-content flex flex-1 flex-col gap-1.5 leading-snug',
        className
      )}
      {...props}
    />
  );
}

function FieldLabel({ className, ...props }: AriaLabelProps) {
  return (
    <AriaLabel
      data-slot="field-label"
      className={cn(
        'flex w-fit items-center gap-2 text-sm leading-none font-medium select-none',
        'group-data-[disabled=true]/field:pointer-events-none group-data-[disabled=true]/field:opacity-50',
        'group-data-[invalid=true]/field:text-destructive',
        className
      )}
      {...props}
    />
  );
}

function FieldTitle({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="field-label"
      className={cn(
        'flex w-fit items-center gap-2 text-sm leading-snug font-medium group-data-[disabled=true]/field:opacity-50',
        className
      )}
      {...props}
    />
  );
}

function FieldDescription({
  className,
  slot = 'description',
  ...props
}: AriaTextProps) {
  return (
    <AriaText
      data-slot="field-description"
      slot={slot}
      elementType="p"
      className={cn(
        'text-muted-foreground text-sm leading-normal font-normal',
        '[&>a:hover]:text-primary [&>a]:underline [&>a]:underline-offset-4',
        className
      )}
      {...props}
    />
  );
}

function FieldSeparator({
  children,
  className,
  ...props
}: ComponentProps<'div'> & {
  children?: ReactNode;
}) {
  return (
    <div
      data-slot="field-separator"
      data-content={!!children}
      className={cn(
        'relative -my-2 h-5 text-sm group-data-[variant=outline]/field-group:-mb-2',
        className
      )}
      {...props}
    >
      <div
        aria-hidden="true"
        className="bg-border absolute inset-x-0 top-1/2 h-px -translate-y-1/2"
      />
      {children && (
        <span
          className="bg-background text-muted-foreground relative mx-auto block w-fit px-2"
          data-slot="field-separator-content"
        >
          {children}
        </span>
      )}
    </div>
  );
}

export interface FieldErrorProps extends AriaFieldErrorProps {
  errors?: Array<{ message?: string } | undefined>;
}

function FieldError({
  className,
  children,
  errors,
  id,
  ...props
}: FieldErrorProps) {
  const staticErrors = useMemo(() => {
    if (!errors?.length) return null;
    const unique = [
      ...new Map(errors.map((error) => [error?.message, error])).values(),
    ].filter((error): error is { message: string } => Boolean(error?.message));
    if (unique.length === 0) return null;
    if (unique.length === 1) return unique[0].message;
    return (
      <ul className="ml-4 flex list-disc flex-col gap-1">
        {unique.map((error) => (
          <li key={error.message}>{error.message}</li>
        ))}
      </ul>
    );
  }, [errors]);

  if (staticErrors) {
    return (
      <div
        id={id}
        role="alert"
        data-slot="field-error"
        className={cn(
          'text-destructive text-sm font-normal',
          typeof className === 'string' ? className : undefined
        )}
      >
        {staticErrors}
      </div>
    );
  }

  if (children !== undefined && typeof children !== 'function') {
    if (!children) return null;
    return (
      <div
        id={id}
        role="alert"
        data-slot="field-error"
        className={cn(
          'text-destructive text-sm font-normal',
          typeof className === 'string' ? className : undefined
        )}
      >
        {children}
      </div>
    );
  }

  return (
    <AriaFieldError
      data-slot="field-error"
      className={composeRenderProps(className, (className) =>
        cn('text-destructive text-sm font-normal', className)
      )}
      {...props}
    >
      {children}
    </AriaFieldError>
  );
}

export {
  Field,
  FieldLabel,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldContent,
  FieldTitle,
};
