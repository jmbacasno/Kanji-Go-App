import { useState, type ComponentType, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BookOpenCheck,
  Compass,
  FolderOpen,
  Home,
  Info,
  Layers,
  ListChecks,
  MoreHorizontal,
  ScanText,
  Settings,
  X,
} from 'lucide-react';
import {
  Button,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  sidebarMenuButtonVariants,
  useSidebar,
} from '@/presentation/components/ui/primitives';
import { cn } from '@/presentation/utils/cn';

interface AppShellProps {
  children: ReactNode;
}

interface NavItem {
  to: string;
  label: string;
  Icon: ComponentType<{ className?: string }>;
}

const DESKTOP_NAV: NavItem[] = [
  { to: '/', label: 'Home', Icon: Home },
  { to: '/library', label: 'Library', Icon: Layers },
  { to: '/review', label: 'Review', Icon: BookOpenCheck },
  { to: '/quiz', label: 'Quiz', Icon: ListChecks },
  { to: '/scanner', label: 'Scanner', Icon: ScanText },
  { to: '/resources', label: 'Resources', Icon: FolderOpen },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

const MOBILE_PRIMARY_NAV: NavItem[] = [
  { to: '/', label: 'Home', Icon: Home },
  { to: '/library', label: 'Library', Icon: Layers },
  { to: '/review', label: 'Review', Icon: BookOpenCheck },
  { to: '/scanner', label: 'Scanner', Icon: ScanText },
];

const MOBILE_MORE_NAV: NavItem[] = [
  { to: '/quiz', label: 'Daily Quiz', Icon: ListChecks },
  { to: '/resources', label: 'Resources', Icon: FolderOpen },
  { to: '/settings', label: 'Settings & Backup', Icon: Settings },
  { to: '/credits', label: 'Credits & Attributions', Icon: Info },
  { to: '/onboarding', label: 'Setup & Onboarding', Icon: Compass },
];

function DesktopSidebar() {
  const { state } = useSidebar();
  const isCollapsed = state === 'collapsed';

  return (
    <Sidebar className="print:hidden">
      <SidebarHeader
        className={cn(
          'h-16 gap-2',
          isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        {!isCollapsed && (
          <NavLink
            to="/"
            className="font-display text-xl font-bold tracking-tight text-sidebar-foreground whitespace-nowrap shrink-0 pl-1"
          >
            Kanji Go
          </NavLink>
        )}
        <SidebarTrigger />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <nav aria-label="Main navigation">
              <SidebarMenu>
                {DESKTOP_NAV.map(({ to, label, Icon }) => (
                  <SidebarMenuItem key={to}>
                    <NavLink
                      to={to}
                      end={to === '/'}
                      title={isCollapsed ? label : undefined}
                      aria-label={isCollapsed ? label : undefined}
                      className={({ isActive }) =>
                        cn(
                          sidebarMenuButtonVariants({ isActive }),
                          isCollapsed && 'justify-center px-0'
                        )
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      {!isCollapsed && <span>{label}</span>}
                    </NavLink>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-2.5">
        <NavLink
          to="/credits"
          title={isCollapsed ? 'Credits & Attributions' : undefined}
          aria-label={isCollapsed ? 'Credits & Attributions' : undefined}
          className={({ isActive }) =>
            cn(
              sidebarMenuButtonVariants({ isActive, size: 'sm' }),
              isCollapsed && 'justify-center px-0'
            )
          }
        >
          <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {!isCollapsed && <span>Credits &amp; Attributions</span>}
        </NavLink>
      </SidebarFooter>
    </Sidebar>
  );
}

export function AppShell({ children }: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();

  const isMoreRouteActive = [
    '/quiz',
    '/resources',
    '/settings',
    '/credits',
    '/onboarding',
  ].includes(location.pathname);

  return (
    <SidebarProvider>
      <DesktopSidebar />

      <SidebarInset className="pb-20 md:pb-0 print:pb-0 print:ml-0">
        <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-10 print:p-0">
          {children}
        </main>
      </SidebarInset>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden print:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-background/95 backdrop-blur-md border-t border-border grid grid-cols-5 items-center"
      >
        {MOBILE_PRIMARY_NAV.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center h-full min-h-[44px] gap-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-primary' : 'text-muted-foreground'
              }`
            }
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            <span className="truncate max-w-full px-1">{label}</span>
          </NavLink>
        ))}

        <Button
          type="button"
          variant="ghost"
          onPress={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
          className={`flex flex-col items-center justify-center h-full min-h-[44px] rounded-none gap-1 text-[11px] font-medium px-1 hover:bg-transparent data-hovered:bg-transparent ${
            moreOpen || isMoreRouteActive ? 'text-primary' : 'text-muted-foreground'
          }`}
        >
          <MoreHorizontal className="size-5" aria-hidden="true" />
          <span>More</span>
        </Button>
      </nav>

      <DrawerContent
        isOpen={moreOpen}
        onOpenChange={setMoreOpen}
        direction="bottom"
        className="md:hidden"
        aria-label="More navigation options"
      >
        <DrawerHeader className="flex-row items-center justify-between pt-2 pb-3">
          <DrawerTitle className="font-display text-base font-bold">
            More
          </DrawerTitle>
          <DrawerClose
            aria-label="Close menu"
            className="inline-flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <X className="size-5" aria-hidden="true" />
          </DrawerClose>
        </DrawerHeader>

        <DrawerBody className="pb-8">
          <div className="divide-y divide-border border border-border rounded-xl bg-card">
            {MOBILE_MORE_NAV.map(({ to, label, Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-4 min-h-[52px] text-sm font-medium transition-colors ${
                    isActive ? 'text-primary' : 'text-card-foreground'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </DrawerBody>
      </DrawerContent>
    </SidebarProvider>
  );
}
