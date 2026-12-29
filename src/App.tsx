import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BigilProvider, useBigil } from './context/BigilContext';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DnaOpeningSplash } from './components/DnaOpeningSplash';
import { DnaInlineLoader } from './components/DnaInlineLoader';
import { OnboardingPage } from './pages/OnboardingPage';
import { TodayPage } from './pages/TodayPage';
import { MoneyPage } from './pages/MoneyPage';
import { TodosPage } from './pages/TodosPage';
import { JournalPage } from './pages/JournalPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { AdvisorPage } from './pages/AdvisorPage';
import { MePage } from './pages/MePage';

function RootRouter() {
  const { ready, settings } = useBigil();
  const [splashDone, setSplashDone] = useState(false);

  return (
    <>
      {!splashDone && <DnaOpeningSplash ready={ready} onDone={() => setSplashDone(true)} />}

      {!ready ? (
        <div className="min-h-dvh flex items-center justify-center bg-[var(--bg)] text-[var(--text)]">
          <DnaInlineLoader size="md" label="Loading your daybook…" />
        </div>
      ) : !settings.onboardingCompleted ? (
        <OnboardingPage />
      ) : (
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<TodayPage />} />
            <Route path="/money" element={<MoneyPage />} />
            <Route path="/todos" element={<TodosPage />} />
            <Route path="/journal" element={<JournalPage />} />
            <Route path="/advisor" element={<AdvisorPage />} />
            <Route path="/achievements" element={<AchievementsPage />} />
            <Route path="/me" element={<MePage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <BigilProvider>
          <RootRouter />
        </BigilProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
