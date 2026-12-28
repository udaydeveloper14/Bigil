import { Suspense, lazy, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { X } from 'lucide-react';
import { useBigil } from '../context/BigilContext';

const BadgeMedal3D = lazy(() => import('./three/BadgeMedal3D'));

export function BadgeRevealModal() {
  const { unseenBadge, markBadgeSeen, settings } = useBigil();

  useEffect(() => {
    if (!unseenBadge || !settings.onboardingCompleted) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      try {
        confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.6 },
          colors: ['#C96442', '#4E7C59', '#E0B050', '#F5F4EE'],
        });
      } catch {
        // Ignore if canvas unavailable
      }
    }
  }, [unseenBadge, settings.onboardingCompleted]);

  const show = Boolean(unseenBadge && settings.onboardingCompleted);

  return (
    <AnimatePresence>
      {show && unseenBadge && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="badge-reveal-title"
        >
          <motion.div
            className="bg-[var(--bg-elevated)] border border-[var(--surface-border-strong)] shadow-[var(--shadow-float)] rounded-3xl p-6 max-w-sm w-full text-center relative"
            initial={{ scale: 0.9, y: 16 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, y: 10 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          >
            <button
              type="button"
              onClick={() => void markBadgeSeen(unseenBadge.key)}
              className="touch-target absolute right-3 top-3 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)]"
              aria-label="Skip celebration"
            >
              <X className="w-5 h-5" />
            </button>
            <p className="text-xs uppercase tracking-[0.14em] font-medium text-[var(--accent-text)] mb-1">
              Badge unlocked
            </p>
            <Suspense fallback={<div className="w-40 h-40 mx-auto" />}>
              <BadgeMedal3D tier={unseenBadge.tier} />
            </Suspense>
            <h2 id="badge-reveal-title" className="font-serif-display text-2xl font-semibold mt-2">
              {unseenBadge.title}
            </h2>
            <p className="text-sm text-[var(--text-muted)] mt-1.5 mb-5">{unseenBadge.description}</p>
            <button
              type="button"
              onClick={() => void markBadgeSeen(unseenBadge.key)}
              className="w-full min-h-[46px] rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white font-medium transition-colors"
            >
              Continue
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
