import { ChevronDown } from 'lucide-react';
import {
  Button as AriaButton,
  Disclosure as AriaDisclosure,
  DisclosureGroup as AriaDisclosureGroup,
  DisclosurePanel as AriaDisclosurePanel,
  Heading as AriaHeading,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
  type DisclosureGroupProps as AriaDisclosureGroupProps,
  type DisclosurePanelProps as AriaDisclosurePanelProps,
  type DisclosureProps as AriaDisclosureProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';

function Accordion({ className, ...props }: AriaDisclosureGroupProps) {
  return (
    <AriaDisclosureGroup
      data-slot="accordion"
      className={composeRenderProps(className, (className) =>
        cn('flex flex-col', className)
      )}
      {...props}
    />
  );
}

function AccordionItem({ className, ...props }: AriaDisclosureProps) {
  return (
    <AriaDisclosure
      data-slot="accordion-item"
      className={composeRenderProps(className, (className) =>
        cn('border-b border-outline-subtle last:border-b-0', className)
      )}
      {...props}
    />
  );
}

export interface AccordionTriggerProps extends AriaButtonProps {
  headingLevel?: number;
}

function AccordionTrigger({
  className,
  children,
  headingLevel = 3,
  ...props
}: AccordionTriggerProps) {
  return (
    <AriaHeading level={headingLevel} className="flex">
      <AriaButton
        slot="trigger"
        data-slot="accordion-trigger"
        className={composeRenderProps(className, (className) =>
          cn(
            'flex flex-1 items-center justify-between gap-4 py-4 text-left text-base font-medium text-on-surface transition-colors outline-none cursor-pointer hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:rounded-md disabled:pointer-events-none disabled:opacity-50 [&[aria-expanded=true]_[data-accordion-chevron]]:rotate-180',
            className
          )
        )}
        {...props}
      >
        {composeRenderProps(children, (renderedChildren) => (
          <>
            <span className="min-w-0 flex-1">{renderedChildren}</span>
            <ChevronDown
              data-accordion-chevron=""
              aria-hidden="true"
              className="size-4 shrink-0 text-on-surface-subtle transition-transform duration-200"
            />
          </>
        ))}
      </AriaButton>
    </AriaHeading>
  );
}

function AccordionContent({
  className,
  children,
  ...props
}: AriaDisclosurePanelProps) {
  return (
    <AriaDisclosurePanel
      data-slot="accordion-content"
      className={composeRenderProps(className, (className) =>
        cn('overflow-hidden text-base text-on-surface-subtle', className)
      )}
      {...props}
    >
      <div className="pt-0 pb-4">{children}</div>
    </AriaDisclosurePanel>
  );
}

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger };
