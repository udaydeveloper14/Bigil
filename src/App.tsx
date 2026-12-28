import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BigilProvider, useBigil } from './context/BigilContext';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OnboardingPage } from './pages/OnboardingPage';
import { TodayPage } from './pages/TodayPage';
import { MoneyPage } from './pages/MoneyPage';
import { TodosPage } from './pages/TodosPage';
import { JournalPage } from './pages/JournalPage';
import { AchievementsPage } from './pages/AchievementsPage';
import { MePage } from './pages/MePage';

function RootRouter() {
  const { ready, settings } = useBigil();

  if (!ready) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center bg-[var(--bg)] text-[var(--text)] gap-3">
        <div className="w-11 h-11 rounded-2xl bg-[var(--accent)] flex items-center justify-center text-white font-serif-display text-2xl font-semibold animate-pulse">
          B
        </div>
        <p className="text-sm text-[var(--text-muted)]">Opening your daybook…</p>
      </div>
    );
  }

  if (!settings.onboardingCompleted) {
    return <OnboardingPage />;
  }

  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<TodayPage />} />
        <Route path="/money" element={<MoneyPage />} />
        <Route path="/todos" element={<TodosPage />} />
        <Route path="/journal" element={<JournalPage />} />
        <Route path="/achievements" element={<AchievementsPage />} />
        <Route path="/me" element={<MePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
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
