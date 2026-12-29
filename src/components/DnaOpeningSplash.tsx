import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BigilLogo } from './BigilLogo';

/**
 * Cold-start app opening splash (distinct from compact inline loading spinner).
 * Features a 60fps horizontal DNA double-helix particle ribbon converging around
 * the centered Bigil mark and wordmark, tuned for warm editorial light & dark themes.
 * Tap anywhere to skip immediately; honors prefers-reduced-motion.
 */
export function DnaOpeningSplash({
  ready,
  onDone,
}: {
  ready: boolean;
  onDone: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [minElapsed, setMinElapsed] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const minMs = reduced ? 320 : 1450;
    const t = setTimeout(() => setMinElapsed(true), minMs);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (ready && minElapsed && !closing) {
      setClosing(true);
      const t = setTimeout(() => onDone(), 420);
      return () => clearTimeout(t);
    }
  }, [ready, minElapsed, closing, onDone]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const pairs = Math.max(26, Math.min(48, Math.floor(width / 32)));
    const start = performance.now();

    const drawFrame = (now: number) => {
      const elapsed = (now - start) / 1000;
      const isDark = document.documentElement.classList.contains('dark');
      ctx.clearRect(0, 0, width, height);

      const centerY = height / 2;
      const centerX = width / 2;
      const amplitude = Math.min(82, Math.max(46, height * 0.095));
      const span = width + 120;
      const speed = reduced ? 0 : 1.55;
      const frequency = (Math.PI * 2) / Math.max(420, width * 0.56);

      // Draw gentle ambient radial glow behind center wordmark
      const glow = ctx.createRadialGradient(centerX, centerY, 20, centerX, centerY, Math.min(width, height) * 0.42);
      glow.addColorStop(0, isDark ? 'rgba(217, 119, 87, 0.14)' : 'rgba(201, 100, 66, 0.11)');
      glow.addColorStop(0.55, isDark ? 'rgba(134, 182, 146, 0.05)' : 'rgba(78, 124, 89, 0.05)');
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // Build depth-sorted particles for both DNA strands
      const particles: Array<{
        x: number;
        y: number;
        z: number;
        r: number;
        color: string;
        alpha: number;
      }> = [];

      for (let i = 0; i < pairs; i++) {
        const u = i / (pairs - 1);
        const x = -60 + u * span;
        const phase = x * frequency - elapsed * speed;
        const sinA = Math.sin(phase);
        const cosA = Math.cos(phase);
        const sinB = Math.sin(phase + Math.PI);
        const cosB = Math.cos(phase + Math.PI);

        // Soft fade around very center so the wordmark stays ultra crisp & legible
        const distFromCenter = Math.abs(x - centerX) / (width * 0.22);
        const centerFade = Math.min(1, 0.28 + distFromCenter * 0.72);
        const edgeFade = Math.sin(u * Math.PI);
        const baseAlpha = (0.2 + 0.8 * edgeFade) * centerFade;

        const yA = centerY + sinA * amplitude;
        const yB = centerY + sinB * amplitude;

        // Delicate connecting base-pair rung
        if (Math.abs(cosA) > 0.12) {
          const rungAlpha = baseAlpha * (isDark ? 0.16 : 0.14) * Math.abs(cosA);
          ctx.beginPath();
          ctx.moveTo(x, yA);
          ctx.lineTo(x, yB);
          ctx.strokeStyle = isDark
            ? `rgba(245, 244, 238, ${rungAlpha.toFixed(3)})`
            : `rgba(31, 30, 29, ${rungAlpha.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Strand A: warm terracotta -> amber pulse
        const rA = 2.6 + (cosA + 1) * 2.1;
        const colA = isDark ? '217, 119, 87' : '201, 100, 66';
        particles.push({
          x,
          y: yA,
          z: cosA,
          r: rA,
          color: i % 5 === 0 ? (isDark ? '224, 176, 80' : '185, 128, 18') : colA,
          alpha: baseAlpha * (0.38 + (cosA + 1) * 0.31),
        });

        // Strand B: sage -> warm charcoal depth
        const rB = 2.4 + (cosB + 1) * 1.9;
        const colB = i % 4 === 0
          ? isDark
            ? '245, 244, 238'
            : '45, 42, 38'
          : isDark
            ? '134, 182, 146'
            : '78, 124, 89';
        particles.push({
          x,
          y: yB,
          z: cosB,
          r: rB,
          color: colB,
          alpha: baseAlpha * (0.32 + (cosB + 1) * 0.28),
        });

        // Floating micro dust particles along the wave
        if (!reduced && i % 2 === 0) {
          const drift = Math.sin(elapsed * 2.2 + i * 1.7) * 14;
          particles.push({
            x: x + Math.cos(elapsed + i) * 8,
            y: yA + drift + (i % 4 === 0 ? -18 : 18),
            z: -0.6,
            r: 1.4,
            color: isDark ? '224, 176, 80' : '201, 100, 66',
            alpha: baseAlpha * 0.28,
          });
        }
      }

      particles.sort((a, b) => a.z - b.z);
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, ${p.alpha.toFixed(3)})`;
        ctx.fill();
      }

      if (!reduced) {
        raf = requestAnimationFrame(drawFrame);
      }
    };

    raf = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const skip = () => {
    if (!ready) return;
    setClosing(true);
    setTimeout(() => onDone(), 240);
  };

  return (
    <AnimatePresence>
      {!closing && (
        <motion.div
          key="bigil-opening-splash"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.03 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          onClick={skip}
          role="status"
          aria-label="Opening Bigil"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[var(--bg)] cursor-pointer select-none overflow-hidden"
        >
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true" />

          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex flex-col items-center gap-3 px-6 text-center"
          >
            <div className="p-3 rounded-[28px] bg-[var(--surface-strong)]/80 backdrop-blur-xl border border-[var(--surface-border)] shadow-[0_18px_46px_-16px_rgba(31,30,29,0.22)]">
              <BigilLogo size={68} />
            </div>
            <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold tracking-tight text-[var(--text)] leading-none mt-1">
              Bigil
            </h1>
            <p className="text-xs uppercase tracking-[0.22em] font-medium text-[var(--text-muted)]">
              Money &amp; Daybook
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
