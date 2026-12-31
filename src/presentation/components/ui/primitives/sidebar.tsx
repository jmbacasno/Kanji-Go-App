import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
} from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { PanelLeft } from 'lucide-react';
import {
  Button as AriaButton,
  composeRenderProps,
  type ButtonProps as AriaButtonProps,
} from 'react-aria-components';
import { cn } from '@/presentation/utils/cn';
import { buttonVariants } from '@/presentation/components/ui/primitives/button';

const SIDEBAR_KEYBOARD_SHORTCUT = 'b';

interface SidebarContextValue {
  state: 'expanded' | 'collapsed';
  open: boolean;
  setOpen: (open: boolean) => void;
  toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextValue | null>(null);

function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error('useSidebar must be used within a SidebarProvider.');
  }
  return ctx;
}

export interface SidebarProviderProps extends ComponentProps<'div'> {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange,
  className,
  children,
  ...props
}: SidebarProviderProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const open = openProp ?? uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (onOpenChange) onOpenChange(next);
      else setUncontrolledOpen(next);
    },
    [onOpenChange]
  );

  const toggleSidebar = useCallback(() => {
    setOpen(!open);
  }, [open, setOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === SIDEBAR_KEYBOARD_SHORTCUT &&
        (event.metaKey || event.ctrlKey)
      ) {
        const tag = (event.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebar]);

  const state: 'expanded' | 'collapsed' = open ? 'expanded' : 'collapsed';

  const value = useMemo<SidebarContextValue>(
    () => ({ state, open, setOpen, toggleSidebar }),
    [state, open, setOpen, toggleSidebar]
  );

  return (
    <SidebarContext.Provider value={value}>
      <div
        data-slot="sidebar-wrapper"
        data-state={state}
        className={cn(
          'group/sidebar-wrapper flex min-h-screen w-full bg-background text-foreground',
          className
        )}
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

export interface SidebarProps extends ComponentProps<'aside'> {
  side?: 'left' | 'right';
  collapsible?: 'icon' | 'none';
}

function Sidebar({
  side = 'left',
  collapsible = 'icon',
  className,
  children,
  ...props
}: SidebarProps) {
  const { state } = useSidebar();
  const isCollapsed = collapsible === 'icon' && state === 'collapsed';

  return (
    <aside
      data-slot="sidebar"
      data-state={isCollapsed ? 'collapsed' : 'expanded'}
      data-side={side}
      data-collapsible={collapsible}
      className={cn(
        'hidden md:flex md:flex-col shrink-0 sticky top-0 h-screen bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out overflow-hidden z-30',
        side === 'left'
          ? 'border-r border-sidebar-border'
          : 'border-l border-sidebar-border',
        isCollapsed ? 'w-16' : 'w-60',
        className
      )}
      {...props}
    >
      {children}
    </aside>
  );
}

function SidebarInset({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-inset"
      className={cn(
        'flex flex-1 min-w-0 flex-col min-h-screen bg-background',
        className
      )}
      {...props}
    />
  );
}

function SidebarTrigger({
  className,
  onPress,
  'aria-label': ariaLabel,
  ...props
}: AriaButtonProps) {
  const { open, toggleSidebar } = useSidebar();

  return (
    <AriaButton
      data-slot="sidebar-trigger"
      aria-label={ariaLabel ?? (open ? 'Collapse sidebar' : 'Expand sidebar')}
      aria-expanded={open}
      onPress={(e) => {
        toggleSidebar();
        onPress?.(e);
      }}
      className={composeRenderProps(className, (className) =>
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          'text-sidebar-foreground/75 hover:text-sidebar-accent-foreground hover:bg-sidebar-accent data-hovered:bg-sidebar-accent',
          className
        )
      )}
      {...props}
    >
      <PanelLeft className="size-4" aria-hidden="true" />
    </AriaButton>
  );
}

function SidebarHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn(
        'flex shrink-0 items-center border-b border-sidebar-border',
        className
      )}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden py-4 [scrollbar-width:thin] [scrollbar-color:var(--sidebar-border)_transparent]',
        className
      )}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn(
        'mt-auto shrink-0 border-t border-sidebar-border',
        className
      )}
      {...props}
    />
  );
}

function SidebarSeparator({ className, ...props }: ComponentProps<'hr'>) {
  return (
    <hr
      data-slot="sidebar-separator"
      className={cn('mx-2 border-sidebar-border', className)}
      {...props}
    />
  );
}

function SidebarGroup({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group"
      className={cn('flex w-full min-w-0 flex-col px-2.5', className)}
      {...props}
    />
  );
}

function SidebarGroupLabel({ className, ...props }: ComponentProps<'div'>) {
  const { state } = useSidebar();
  if (state === 'collapsed') return null;

  return (
    <div
      data-slot="sidebar-group-label"
      className={cn(
        'px-2.5 pb-1.5 text-xs font-medium text-muted-foreground whitespace-nowrap',
        className
      )}
      {...props}
    />
  );
}

function SidebarGroupContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-group-content"
      className={cn('w-full text-sm', className)}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn('flex w-full min-w-0 flex-col gap-1', className)}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: ComponentProps<'li'>) {
  return (
    <li
      data-slot="sidebar-menu-item"
      className={cn('group/menu-item relative', className)}
      {...props}
    />
  );
}

const sidebarMenuButtonVariants = cva(
  'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium outline-none transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:ring-2 focus-visible:ring-sidebar-ring data-focus-visible:ring-2 data-focus-visible:ring-sidebar-ring [&>svg]:size-4 [&>svg]:shrink-0',
  {
    variants: {
      isActive: {
        true: 'bg-sidebar-accent text-sidebar-accent-foreground',
        false:
          'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-accent-foreground data-hovered:bg-sidebar-accent/70 data-hovered:text-sidebar-accent-foreground',
      },
      size: {
        default: 'h-9 text-sm',
        sm: 'h-8 text-xs',
      },
    },
    defaultVariants: {
      isActive: false,
      size: 'default',
    },
  }
);

export interface SidebarMenuButtonProps
  extends AriaButtonProps,
    VariantProps<typeof sidebarMenuButtonVariants> {
  isActive?: boolean;
}

function SidebarMenuButton({
  className,
  isActive = false,
  size = 'default',
  ...props
}: SidebarMenuButtonProps) {
  const { state } = useSidebar();

  return (
    <AriaButton
      data-slot="sidebar-menu-button"
      data-active={isActive}
      className={composeRenderProps(className, (className) =>
        cn(
          sidebarMenuButtonVariants({ isActive, size }),
          state === 'collapsed' && 'justify-center px-0',
          className
        )
      )}
      {...props}
    />
  );
}

export {
  SidebarProvider,
  Sidebar,
  SidebarInset,
  SidebarTrigger,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarSeparator,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  sidebarMenuButtonVariants,
  useSidebar,
};
