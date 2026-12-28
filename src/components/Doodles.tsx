import { motion } from 'framer-motion';

/**
 * Small original hand-drawn SVG doodles keyed by category icon name (for To-Do doodle cards).
 */
export function CategoryDoodle({ kind, color = '#C96442', className = 'w-7 h-7' }: { kind?: string; color?: string; className?: string }) {
  switch (kind) {
    case 'utensils':
    case 'coffee':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M9 17c0 6 4 11 9 11s9-5 9-11H9z" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M27 19c3 0 4 2 4 3.5S29.5 26 26.5 26" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M13 13c0-2 1.5-2.5 1-4M18 12c0-2 1.5-2.5 1-4M23 13c0-2 1.5-2.5 1-4" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'shopping-basket':
    case 'shopping-bag':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M9 14h18l-2 14H11L9 14z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M13 14c0-4 2.2-6.5 5-6.5s5 2.5 5 6.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M14 20h8" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeDasharray="2 3" />
        </svg>
      );
    case 'car':
    case 'plane':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M6 21c3-4 7-6 12-6h7l5 4-4 3H9l-3-1z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M12 15l4-5h4l-2 5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M6 26c4-1 8 1 12 0s8-1 12 0" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeDasharray="3 3" />
        </svg>
      );
    case 'home':
    case 'zap':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M7 17L18 8l11 9" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 15.5V27h16V15.5" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M16 27v-6h4v6" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'heart-pulse':
    case 'dumbbell':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M18 28S8 21.8 8 14.5C8 11 10.6 8.5 13.8 8.5c2 0 3.4 1.2 4.2 2.5.8-1.3 2.2-2.5 4.2-2.5 3.2 0 5.8 2.5 5.8 6C28 21.8 18 28 18 28z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'graduation-cap':
    case 'book-open':
    case 'laptop':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M7 11c4 0 8 .8 11 3 3-2.2 7-3 11-3v15c-4 0-8 .8-11 3-3-2.2-7-3-11-3V11z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M18 14v15" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path d="M18 6l2.4 7.6L28 16l-7.6 2.4L18 26l-2.4-7.6L8 16l7.6-2.4L18 6z" stroke={color} strokeWidth="1.7" strokeLinejoin="round" />
          <circle cx="27" cy="9" r="1.4" fill={color} />
        </svg>
      );
  }
}

/**
 * Animated hand-drawn doodle tick / scribble circle.
 */
export function DoodleTick({ checked, color = '#4E7C59' }: { checked: boolean; color?: string }) {
  return (
    <svg viewBox="0 0 28 28" className="w-6 h-6 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M14 3.2c5.4-.3 10.6 3.5 10.8 10.4.2 6.8-4.4 11.1-10.7 11.2C7.4 24.9 3.1 20.5 3.3 14.1 3.5 7.4 8.2 3.5 14 3.2z"
        stroke={checked ? color : 'currentColor'}
        strokeOpacity={checked ? 1 : 0.45}
        strokeWidth="1.8"
        strokeLinecap="round"
        fill={checked ? color : 'transparent'}
        fillOpacity={checked ? 0.14 : 0}
      />
      {checked && (
        <motion.path
          d="M8.5 14.2l3.8 4.1 7.6-8.4"
          stroke={color}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        />
      )}
    </svg>
  );
}

/**
 * Friendly hand-drawn empty-state illustrations.
 */
export function EmptyDoodle({ variant }: { variant: 'money' | 'todos' | 'journal' | 'search' | 'badges' }) {
  const stroke = 'currentColor';
  if (variant === 'money') {
    return (
      <svg viewBox="0 0 120 90" fill="none" className="w-28 h-20 mx-auto text-[var(--text-muted)] opacity-80" aria-hidden="true">
        <path d="M26 30c0-6 5-10 11-10h46c6 0 11 4 11 10v32c0 6-5 10-11 10H37c-6 0-11-4-11-10V30z" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M72 44h22v12H72a6 6 0 0 1 0-12z" stroke="#C96442" strokeWidth="2.2" fill="#C96442" fillOpacity="0.14" />
        <circle cx="79" cy="50" r="2.2" fill="#C96442" />
        <path d="M40 16c4-4 10-5 16-2M54 9l3 5-5 1" stroke="#4E7C59" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M36 42h18M36 52h12" stroke={stroke} strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'todos') {
    return (
      <svg viewBox="0 0 120 90" fill="none" className="w-28 h-20 mx-auto text-[var(--text-muted)] opacity-80" aria-hidden="true">
        <rect x="28" y="14" width="64" height="62" rx="10" transform="rotate(-2 60 45)" stroke={stroke} strokeWidth="2.2" />
        <path d="M42 32l4 4 7-8" stroke="#4E7C59" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M58 33h22" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <circle cx="46" cy="50" r="4.5" stroke={stroke} strokeOpacity="0.55" strokeWidth="1.8" />
        <path d="M58 50h18" stroke={stroke} strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        <path d="M97 22l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z" stroke="#C96442" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }
  if (variant === 'journal') {
    return (
      <svg viewBox="0 0 120 90" fill="none" className="w-28 h-20 mx-auto text-[var(--text-muted)] opacity-80" aria-hidden="true">
        <path d="M22 22c14-2 28 0 38 7 10-7 24-9 38-7v46c-14-2-28 0-38 7-10-7-24-9-38-7V22z" stroke={stroke} strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M60 29v46" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        <path d="M32 37h18M32 47h14M70 38h18M70 48h12" stroke="#C96442" strokeOpacity="0.6" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'search') {
    return (
      <svg viewBox="0 0 120 90" fill="none" className="w-28 h-20 mx-auto text-[var(--text-muted)] opacity-80" aria-hidden="true">
        <circle cx="52" cy="40" r="20" stroke={stroke} strokeWidth="2.2" />
        <path d="M67 54l16 16" stroke="#C96442" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M44 37c2-4 7-6 11-5" stroke={stroke} strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 90" fill="none" className="w-28 h-20 mx-auto text-[var(--text-muted)] opacity-80" aria-hidden="true">
      <circle cx="60" cy="42" r="22" stroke="#C96442" strokeWidth="2.2" fill="#C96442" fillOpacity="0.1" />
      <path d="M60 28l4 8.5 9.2 1.2-6.8 6.4 1.7 9.1L60 48.7l-8.1 4.5 1.7-9.1-6.8-6.4 9.2-1.2L60 28z" stroke="#9A6700" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M49 62l-5 15 16-7 16 7-5-15" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}
