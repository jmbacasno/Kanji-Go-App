import { useState, type ComponentType, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BookOpenCheck,
  Compass,
  Home,
  Info,
  Layers,
  ListChecks,
  MoreHorizontal,
  ScanText,
  Settings,
  X,
} from 'lucide-react';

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
  { to: '/settings', label: 'Settings & Backup', Icon: Settings },
  { to: '/credits', label: 'Credits & Attributions', Icon: Info },
  { to: '/onboarding', label: 'Setup & Onboarding', Icon: Compass },
];

export function AppShell({ children }: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();

  const isMoreRouteActive = ['/quiz', '/settings', '/credits', '/onboarding'].includes(
    location.pathname
  );

  return (
    <div className="min-h-screen bg-[#FAF8F4] text-[#1C1B19] dark:bg-[#141311] dark:text-[#F3EFE6] flex flex-col md:flex-row">
      <aside className="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-[#E5E1D8] dark:border-[#2C2A25] bg-[#FAF8F4] dark:bg-[#141311]">
        <div className="flex h-16 items-center px-6 border-b border-[#E5E1D8] dark:border-[#2C2A25]">
          <NavLink
            to="/"
            className="font-display text-xl font-bold tracking-tight text-[#1C1B19] dark:text-[#F3EFE6] whitespace-nowrap shrink-0"
          >
            Kanji Go
          </NavLink>
        </div>

        <nav aria-label="Main navigation" className="flex-1 px-3 py-5 space-y-1">
          {DESKTOP_NAV.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-[#C83E3B]/10 text-[#C83E3B] dark:bg-[#C83E3B]/20 dark:text-[#F06B68]'
                    : 'text-[#5E5A52] hover:text-[#1C1B19] hover:bg-[#EFECE4]/70 dark:text-[#A39E93] dark:hover:text-[#F3EFE6] dark:hover:bg-[#22201D]'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="px-4 py-3 border-t border-[#E5E1D8] dark:border-[#2C2A25]">
          <NavLink
            to="/credits"
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-2 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-[#C83E3B]/10 text-[#C83E3B] dark:bg-[#C83E3B]/20 dark:text-[#F06B68]'
                  : 'text-[#6E695F] hover:text-[#1C1B19] hover:bg-[#EFECE4]/70 dark:text-[#A39E93] dark:hover:text-[#F3EFE6] dark:hover:bg-[#22201D]'
              }`
            }
          >
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Credits &amp; Attributions</span>
          </NavLink>
        </div>
      </aside>

      <div className="flex-1 md:pl-60 flex flex-col min-h-screen pb-20 md:pb-0">
        <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
          {children}
        </main>
      </div>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[#FAF8F4]/95 dark:bg-[#1A1815]/95 backdrop-blur-md border-t border-[#E5E1D8] dark:border-[#2C2A25] grid grid-cols-5 items-center"
      >
        {MOBILE_PRIMARY_NAV.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center h-full min-h-[44px] gap-1 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'text-[#C83E3B] dark:text-[#F06B68]'
                  : 'text-[#5E5A52] dark:text-[#A39E93]'
              }`
            }
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            <span className="truncate max-w-full px-1">{label}</span>
          </NavLink>
        ))}

        <button
          type="button"
          onClick={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
          className={`flex flex-col items-center justify-center h-full min-h-[44px] gap-1 text-[11px] font-medium transition-colors ${
            moreOpen || isMoreRouteActive
              ? 'text-[#C83E3B] dark:text-[#F06B68]'
              : 'text-[#5E5A52] dark:text-[#A39E93]'
          }`}
        >
          <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="More navigation options"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-2xl bg-[#FAF8F4] dark:bg-[#1A1815] border-t border-[#E5E1D8] dark:border-[#2C2A25] px-4 pt-3 pb-8 space-y-3"
          >
            <div className="w-10 h-1.5 bg-[#D8D2C5] dark:bg-[#3A3731] rounded-full mx-auto" />
            <div className="flex items-center justify-between px-2">
              <span className="font-display text-base font-bold">More</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#5E5A52] dark:text-[#A39E93]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="divide-y divide-[#E5E1D8] dark:divide-[#2C2A25] border border-[#E5E1D8] dark:border-[#2C2A25] rounded-xl bg-white dark:bg-[#22201D]">
              {MOBILE_MORE_NAV.map(({ to, label, Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-4 min-h-[52px] text-sm font-medium transition-colors ${
                      isActive
                        ? 'text-[#C83E3B] dark:text-[#F06B68]'
                        : 'text-[#1C1B19] dark:text-[#F3EFE6]'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
