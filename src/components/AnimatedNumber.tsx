import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

export function AnimatedNumber({
  value,
  formatter,
  className = '',
}: {
  value: number;
  formatter: (n: number) => string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced || display === value) {
      setDisplay(value);
      return;
    }
    const start = display;
    const diff = value - start;
    const duration = 380;
    const t0 = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(start + diff * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <motion.span className={`money-num ${className}`} key={Math.sign(value)}>
      {formatter(display)}
    </motion.span>
  );
}
