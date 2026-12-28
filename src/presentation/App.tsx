import { useEffect } from 'react';
import {
  Navigate,
  Outlet,
  RouterProvider,
  ScrollRestoration,
  createBrowserRouter,
} from 'react-router-dom';
import { AppShell } from '@/presentation/components/AppShell';
import { Toaster } from '@/presentation/components/ui/primitives';
import { useUserQuery } from '@/presentation/hooks/useAppData';
import { writeThemeHint } from '@/presentation/utils/themeHint';
import { HomePage } from '@/presentation/pages/HomePage';
import { KanjiDetailPage } from '@/presentation/pages/KanjiDetailPage';
import { KanjiListPage } from '@/presentation/pages/KanjiListPage';
import { KanjiPracticeSheetPage } from '@/presentation/pages/KanjiPracticeSheetPage';
import { OnboardingPage } from '@/presentation/pages/OnboardingPage';
import { QuizPage } from '@/presentation/pages/QuizPage';
import { ResourcesPage } from '@/presentation/pages/ResourcesPage';
import { ReviewPage } from '@/presentation/pages/ReviewPage';
import { ScannerPage } from '@/presentation/pages/ScannerPage';
import { SettingsPage } from '@/presentation/pages/SettingsPage';
import { CreditsPage } from '@/presentation/pages/CreditsPage';

function RootRoute() {
  const { hydrated, user } = useUserQuery();

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#141311] flex items-center justify-center text-sm text-[#5E5A52] dark:text-[#A39E93]">
        Loading Kanji Go...
      </div>
    );
  }

  if (!user.onboardingCompletedAt) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <AppShell>
      <HomePage />
    </AppShell>
  );
}

function OnboardingRoute() {
  const { hydrated, user } = useUserQuery();

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#F7F3EA] text-[#5E5951] flex items-center justify-center text-sm">
        Loading Kanji Go...
      </div>
    );
  }

  if (user.onboardingCompletedAt) {
    return <Navigate to="/" replace />;
  }

  return <OnboardingPage />;
}

function RootLayout() {
  return (
    <>
      <Outlet />
      <ScrollRestoration />
      <Toaster />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { path: '/onboarding', element: <OnboardingRoute /> },
      { path: '/', element: <RootRoute /> },
      {
        path: '/library',
        element: (
          <AppShell>
            <KanjiListPage />
          </AppShell>
        ),
      },
      {
        path: '/kanji/:character',
        element: (
          <AppShell>
            <KanjiDetailPage />
          </AppShell>
        ),
      },
      {
        path: '/kanji/:character/practice-sheet',
        element: <KanjiPracticeSheetPage />,
      },
      {
        path: '/review',
        element: (
          <AppShell>
            <ReviewPage />
          </AppShell>
        ),
      },
      {
        path: '/quiz',
        element: (
          <AppShell>
            <QuizPage />
          </AppShell>
        ),
      },
      {
        path: '/scanner',
        element: (
          <AppShell>
            <ScannerPage />
          </AppShell>
        ),
      },
      {
        path: '/resources',
        element: (
          <AppShell>
            <ResourcesPage />
          </AppShell>
        ),
      },
      {
        path: '/settings',
        element: (
          <AppShell>
            <SettingsPage />
          </AppShell>
        ),
      },
      {
        path: '/credits',
        element: (
          <AppShell>
            <CreditsPage />
          </AppShell>
        ),
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]);

export function App() {
  const { hydrated, user } = useUserQuery();

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle('dark', user.theme === 'dark');
    writeThemeHint(user.theme);
  }, [hydrated, user.theme]);

  return <RouterProvider router={router} />;
}
