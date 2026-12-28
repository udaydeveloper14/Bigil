import { Suspense, lazy, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Flame,
  Leaf,
  Lock,
  Shield,
  Snowflake,
  Sparkles,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import type { DerivedBadge } from '../types';
import { useBigil } from '../context/BigilContext';

const StreakFlame3D = lazy(() => import('../components/three/StreakFlame3D'));
const BadgeMedal3D = lazy(() => import('../components/three/BadgeMedal3D'));

function BadgeIcon({ name, unlocked }: { name: DerivedBadge['icon']; unlocked: boolean }) {
  const cls = `w-5 h-5 ${unlocked ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'}`;
  switch (name) {
    case 'flame':
      return <Flame className={cls} />;
    case 'trophy':
      return <Trophy className={cls} />;
    case 'check-circle':
      return <CheckCircle2 className={cls} />;
    case 'shield':
      return <Shield className={cls} />;
    case 'leaf':
      return <Leaf className={cls} />;
    case 'wallet':
      return <Wallet className={cls} />;
    case 'calendar':
      return <Calendar className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

export function AchievementsPage() {
  const { streaks, badges } = useBigil();
  const [previewBadge, setPreviewBadge] = useState<DerivedBadge | null>(null);
  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const maxCurrent = Math.max(streaks.loggingStreak, streaks.taskStreak);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-serif-display text-3xl font-semibold tracking-tight">Achievements</h1>
        <p className="text-sm text-[var(--text-muted)]">
          Derived directly from your history so streaks and badges stay accurate across devices.
        </p>
      </header>

      {/* Streak Hero with 3D Flame */}
      <section className="glass-card p-6 flex flex-col sm:flex-row items-center gap-6">
        <Suspense fallback={<div className="w-24 h-24" />}>
          <StreakFlame3D streak={maxCurrent} className="w-24 h-24 shrink-0" />
        </Suspense>
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-4 w-full text-center sm:text-left">
          <div>
            <p className="text-xs uppercase tracking-wider text-[var(--accent-text)] font-medium">Logging streak</p>
            <p className="font-serif-display text-3xl font-semibold money-num mt-0.5">
              {streaks.loggingStreak} {streaks.loggingStreak === 1 ? 'day' : 'days'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">Best: {streaks.bestLoggingStreak} days</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-[var(--positive)] font-medium">Task streak</p>
            <p className="font-serif-display text-3xl font-semibold money-num mt-0.5">
              {streaks.taskStreak} {streaks.taskStreak === 1 ? 'day' : 'days'}
            </p>
            <p className="text-xs text-[var(--text-muted)]">Best: {streaks.bestTaskStreak} days</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wider text-[var(--text-muted)] font-medium inline-flex items-center gap-1 justify-center sm:justify-start">
              <Snowflake className="w-3.5 h-3.5 text-[var(--positive)]" />
              Streak freezes
            </p>
            <p className="font-serif-display text-3xl font-semibold money-num mt-0.5">
              {streaks.freezesAvailable} / 2
            </p>
            <p className="text-xs text-[var(--text-muted)]">1 earned every 7 days</p>
          </div>
        </div>
      </section>

      {/* Badge Gallery */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif-display text-2xl font-semibold">Badges</h2>
          <span className="text-xs text-[var(--text-muted)] money-num">
            {unlockedCount} of {badges.length} unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {badges.map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => b.unlocked && setPreviewBadge(b)}
              disabled={!b.unlocked}
              className={`glass-card p-5 text-left flex flex-col gap-3 transition-transform ${
                b.unlocked ? 'hover:-translate-y-0.5 cursor-pointer' : 'opacity-75 cursor-default'
              }`}
            >
              <div className="flex items-center justify-between">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                    b.unlocked ? 'bg-[var(--accent-soft)]' : 'bg-black/5 dark:bg-white/5'
                  }`}
                >
                  <BadgeIcon name={b.icon} unlocked={b.unlocked} />
                </div>
                {!b.unlocked && <Lock className="w-4 h-4 text-[var(--text-muted)]" />}
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-sm">{b.title}</h3>
                <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">{b.description}</p>
              </div>
              <div>
                <div className="h-1.5 rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all"
                    style={{ width: `${Math.round(b.progress * 100)}%` }}
                  />
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 money-num">{b.progressLabel}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3D Medal Preview Modal */}
      {previewBadge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
          onClick={() => setPreviewBadge(null)}
        >
          <div
            className="glass-strong rounded-3xl p-6 max-w-sm w-full text-center relative"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={previewBadge.title}
          >
            <button
              type="button"
              onClick={() => setPreviewBadge(null)}
              className="touch-target absolute top-3 right-3 rounded-full flex items-center justify-center text-[var(--text-muted)]"
              aria-label="Close badge preview"
            >
              <X className="w-5 h-5" />
            </button>
            <Suspense fallback={<div className="w-40 h-40 mx-auto" />}>
              <BadgeMedal3D tier={previewBadge.tier} />
            </Suspense>
            <h3 className="font-serif-display text-2xl font-semibold mt-2">{previewBadge.title}</h3>
            <p className="text-sm text-[var(--text-muted)] mt-1">{previewBadge.description}</p>
          </div>
        </div>
      )}
    </div>
  );
}
