import { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/AppShell';
import { HomePage } from '@/pages/HomePage';
import { KanjiDetailPage } from '@/pages/KanjiDetailPage';
import { LibraryPage } from '@/pages/LibraryPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { QuizPage } from '@/pages/QuizPage';
import { ReviewPage } from '@/pages/ReviewPage';
import { ScannerPage } from '@/pages/ScannerPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { useKanjiStore } from '@/store/useKanjiStore';

const queryClient = new QueryClient();

function RootRoute() {
  const hydrated = useKanjiStore((s) => s.hydrated);
  const onboardingCompleted = useKanjiStore(
    (s) => s.settings.onboardingCompleted
  );

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#FAF8F4] dark:bg-[#141311] flex items-center justify-center text-sm text-[#5E5A52] dark:text-[#A39E93]">
        Loading Kanji Go...
      </div>
    );
  }

  if (!onboardingCompleted) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <AppShell>
      <HomePage />
    </AppShell>
  );
}

function OnboardingRoute() {
  const hydrated = useKanjiStore((s) => s.hydrated);
  const onboardingCompleted = useKanjiStore(
    (s) => s.settings.onboardingCompleted
  );

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-[#F7F3EA] text-[#5E5951] flex items-center justify-center text-sm">
        Loading Kanji Go...
      </div>
    );
  }

  if (onboardingCompleted) {
    return <Navigate to="/" replace />;
  }

  return <OnboardingPage />;
}

export function App() {
  const hydrate = useKanjiStore((s) => s.hydrate);
  const theme = useKanjiStore((s) => s.settings.theme);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route path="/" element={<RootRoute />} />
          <Route
            path="/library"
            element={
              <AppShell>
                <LibraryPage />
              </AppShell>
            }
          />
          <Route
            path="/kanji/:id"
            element={
              <AppShell>
                <KanjiDetailPage />
              </AppShell>
            }
          />
          <Route
            path="/review"
            element={
              <AppShell>
                <ReviewPage />
              </AppShell>
            }
          />
          <Route
            path="/quiz"
            element={
              <AppShell>
                <QuizPage />
              </AppShell>
            }
          />
          <Route
            path="/scanner"
            element={
              <AppShell>
                <ScannerPage />
              </AppShell>
            }
          />
          <Route
            path="/settings"
            element={
              <AppShell>
                <SettingsPage />
              </AppShell>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
