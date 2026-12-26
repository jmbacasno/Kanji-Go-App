import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/presentation/components/AppShell';
import { Toaster } from '@/presentation/components/ui/primitives';
import { useUserQuery } from '@/presentation/hooks/useAppData';
import { writeThemeHint } from '@/presentation/utils/themeHint';
import { HomePage } from '@/presentation/pages/HomePage';
import { KanjiDetailPage } from '@/presentation/pages/KanjiDetailPage';
import { KanjiListPage } from '@/presentation/pages/KanjiListPage';
import { OnboardingPage } from '@/presentation/pages/OnboardingPage';
import { QuizPage } from '@/presentation/pages/QuizPage';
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

export function App() {
  const { hydrated, user } = useUserQuery();

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle('dark', user.theme === 'dark');
    writeThemeHint(user.theme);
  }, [hydrated, user.theme]);

  return (
    <BrowserRouter>
        <Routes>
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route path="/" element={<RootRoute />} />
          <Route
            path="/library"
            element={
              <AppShell>
                <KanjiListPage />
              </AppShell>
            }
          />
          <Route
            path="/kanji/:character"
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
          <Route
            path="/credits"
            element={
              <AppShell>
                <CreditsPage />
              </AppShell>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <Toaster />
    </BrowserRouter>
  );
}
