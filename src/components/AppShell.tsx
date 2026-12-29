import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import {
  Award,
  BookOpen,
  CheckSquare,
  Cloud,
  CloudOff,
  HardDrive,
  Home,
  Plus,
  RefreshCw,
  Sparkles,
  User,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useBigil } from '../context/BigilContext';
import { QuickAddSheet } from './QuickAddSheet';
import { BadgeRevealModal } from './BadgeRevealModal';
import { BigilLogo } from './BigilLogo';
import { checkForAppUpdate, type RemoteVersionInfo } from '../lib/otaUpdater';

function SyncPill() {
  const { syncStatus, isOnline, syncNow, pendingOutboxCount } = useBigil();

  const labelMap = {
    local: 'On device',
    synced: 'Synced',
    syncing: 'Syncing',
    offline: 'Offline',
    error: 'Sync retry',
  };

  const Icon =
    !isOnline || syncStatus === 'offline'
      ? CloudOff
      : syncStatus === 'syncing'
        ? RefreshCw
        : syncStatus === 'local'
          ? HardDrive
          : Cloud;

  return (
    <button
      type="button"
      onClick={() => void syncNow()}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium border border-[var(--surface-border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)] transition-colors min-h-[34px]"
      title={pendingOutboxCount > 0 ? `${pendingOutboxCount} changes waiting to sync` : labelMap[syncStatus]}
      aria-label={`Sync status: ${labelMap[syncStatus]}`}
    >
      <Icon className={`w-3.5 h-3.5 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
      <span>{labelMap[syncStatus]}</span>
    </button>
  );
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { openQuickAdd, closeQuickAdd, quickAddOpen, toasts, dismissToast, isOnline, coinDropSignal } = useBigil();
  const [showCoinDrop, setShowCoinDrop] = useState(false);
  const [otaUpdate, setOtaUpdate] = useState<RemoteVersionInfo | null>(null);

  useEffect(() => {
    void checkForAppUpdate().then((info) => {
      if (info) setOtaUpdate(info);
    });
  }, []);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  // Android hardware back button closes QuickAdd or navigates back cleanly
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let removeHandle: (() => void) | undefined;
    void CapApp.addListener('backButton', ({ canGoBack }) => {
      if (quickAddOpen) {
        closeQuickAdd();
      } else if (location.pathname !== '/' && canGoBack) {
        navigate(-1);
      } else if (location.pathname !== '/') {
        navigate('/', { replace: true });
      } else {
        void CapApp.minimizeApp();
      }
    }).then((h) => {
      removeHandle = () => void h.remove();
    });
    return () => removeHandle?.();
  }, [quickAddOpen, closeQuickAdd, location.pathname, navigate]);

  useEffect(() => {
    if (coinDropSignal === 0) return;
    setShowCoinDrop(true);
    const id = setTimeout(() => setShowCoinDrop(false), 680);
    return () => clearTimeout(id);
  }, [coinDropSignal]);

  const isAdvisorMobileFullscreen = location.pathname === '/advisor';

  const desktopNav = [
    { to: '/', label: 'Today', icon: Home, end: true },
    { to: '/money', label: 'Money', icon: Wallet },
    { to: '/todos', label: 'To-dos', icon: CheckSquare },
    { to: '/journal', label: 'Day journal', icon: BookOpen },
    { to: '/advisor', label: 'Bigil AI', icon: Sparkles },
    { to: '/achievements', label: 'Achievements', icon: Award },
    { to: '/me', label: 'Me', icon: User },
  ];

  const mobileNavLeft = [
    { to: '/', label: 'Today', icon: Home, end: true },
    { to: '/money', label: 'Money', icon: Wallet },
  ];
  const mobileNavRight = [
    { to: '/todos', label: 'To-dos', icon: CheckSquare },
    { to: '/me', label: 'Me', icon: User },
  ];

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      <div className="bigil-backdrop" aria-hidden="true" />
      <div className="bigil-grain" aria-hidden="true" />

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 p-5 z-20">
        <div className="glass-card flex flex-col h-full p-5">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2.5">
              <BigilLogo size={36} />
              <div>
                <p className="font-serif-display text-xl leading-none font-semibold tracking-tight">Bigil</p>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">Money &amp; Daybook</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openQuickAdd('expense')}
            className="btn-apple-primary mb-6 w-full min-h-[46px] rounded-2xl font-medium flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Quick add</span>
          </button>

          <nav aria-label="Main navigation" className="flex-1 space-y-1">
            {desktopNav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[44px] ${
                    isActive
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-black/5 dark:hover:bg-white/5'
                  }`
                }
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="pt-4 border-t border-[var(--surface-border)] flex items-center justify-between">
            <SyncPill />
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-dvh">
        {/* Mobile Top Bar (clean — no sync pill clutter, hidden on fullscreen AI chat) */}
        {!isAdvisorMobileFullscreen && (
          <header className="lg:hidden sticky top-0 z-20 px-4 safe-pt pb-2.5 flex items-center justify-between bg-[var(--bg)]/92 border-b border-[var(--surface-border)]">
            <div className="flex items-center gap-2">
              <BigilLogo size={30} />
              <span className="font-serif-display text-lg font-semibold">Bigil</span>
            </div>
            <NavLink
              to="/advisor"
              aria-label="Open Bigil AI"
              className="btn-apple-subtle px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold min-h-[36px]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI</span>
            </NavLink>
          </header>
        )}

        {/* Offline Banner */}
        <AnimatePresence>
          {!isOnline && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-[var(--warning-soft)] border-b border-[var(--warning)]/20 px-4 py-2 text-xs text-[var(--warning)] flex items-center justify-center gap-2"
              role="status"
            >
              <WifiOff className="w-3.5 h-3.5" />
              <span>You are offline. Changes are saved safely on this device and sync later.</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* PWA / OTA Update Available Banner */}
        <AnimatePresence>
          {(needRefresh || otaUpdate) && (
            <motion.div
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="mx-4 mt-3 lg:mx-8 glass-strong rounded-2xl px-4 py-3 flex items-center justify-between gap-3"
              role="status"
            >
              <span className="text-sm font-medium">
                {otaUpdate
                  ? `Bigil v${otaUpdate.version} is available.`
                  : 'A new version of Bigil is ready.'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNeedRefresh(false);
                    setOtaUpdate(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-[var(--text-muted)]"
                >
                  Later
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (needRefresh) void updateServiceWorker(true);
                    else window.location.reload();
                  }}
                  className="btn-apple-primary px-3.5 py-1.5 rounded-full text-xs font-medium"
                >
                  Update
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Coin-drop micro-interaction */}
        <AnimatePresence>
          {showCoinDrop && (
            <motion.div
              initial={{ y: -28, scale: 0.7, opacity: 0 }}
              animate={{ y: 24, scale: 1, opacity: 1 }}
              exit={{ y: 68, scale: 0.65, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              className="fixed top-6 right-1/2 translate-x-1/2 z-50 pointer-events-none"
              aria-hidden="true"
            >
              <div className="w-9 h-9 rounded-full bg-[#E0B050] border-2 border-[#FFF1C9] shadow-lg flex items-center justify-center font-serif-display font-bold text-[#1F1E1D]">
                ₹
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-28 lg:pb-12">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0.94, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (hidden on fullscreen Gemini-style AI chat) */}
      {!isAdvisorMobileFullscreen && (
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 glass-strong border-t border-[var(--surface-border)] rounded-t-3xl safe-pb pt-1.5 px-2"
      >
        <div className="grid grid-cols-5 items-center max-w-md mx-auto">
          {mobileNavLeft.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `touch-target flex flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                }`
              }
            >
              <Icon className="w-5 h-5" strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openQuickAdd('expense')}
              aria-label="Add expense, income or to-do"
              className="btn-apple-primary w-14 h-14 -mt-6 rounded-full flex items-center justify-center"
            >
              <Plus className="w-6 h-6" strokeWidth={2.2} />
            </button>
          </div>

          {mobileNavRight.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `touch-target flex flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-medium transition-colors ${
                  isActive ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                }`
              }
            >
              <Icon className="w-5 h-5" strokeWidth={1.8} />
              <span>{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
      )}

      {/* Toasts */}
      <div className="fixed bottom-24 lg:bottom-6 right-4 left-4 lg:left-auto lg:w-96 z-50 flex flex-col gap-2 pointer-events-none">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              className="pointer-events-auto glass-strong rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-sm"
              role="status"
            >
              <span className={t.tone === 'positive' ? 'text-[var(--positive)]' : t.tone === 'warning' ? 'text-[var(--warning)]' : ''}>
                {t.message}
              </span>
              <div className="flex items-center gap-1 shrink-0">
                {t.actionLabel && t.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      t.onAction?.();
                      dismissToast(t.id);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--accent-text)] hover:bg-[var(--accent-soft)] min-h-[36px]"
                  >
                    {t.actionLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)]"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <QuickAddSheet />
      <BadgeRevealModal />
    </div>
  );
}
