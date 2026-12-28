import { useEffect, useRef } from 'react';
import rough from 'roughjs';

interface DoodleCardProps {
  children: React.ReactNode;
  seed?: number;
  tiltDeg?: number;
  strokeColor?: string;
  className?: string;
  completed?: boolean;
}

/**
 * Hand-drawn wobbly sticky-note card using Rough.js SVG overlay.
 * Text remains razor-sharp Inter inside; only the border is softly hand-drawn.
 */
export function DoodleCard({
  children,
  seed = 1,
  tiltDeg = 0,
  strokeColor,
  className = '',
  completed = false,
}: DoodleCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    const svg = svgRef.current;
    if (!el || !svg) return;

    const draw = () => {
      const w = Math.max(40, Math.round(el.offsetWidth));
      const h = Math.max(40, Math.round(el.offsetHeight));
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      while (svg.firstChild) svg.removeChild(svg.firstChild);

      const isDark = document.documentElement.classList.contains('dark');
      const rc = rough.svg(svg);
      const color =
        strokeColor ??
        (completed
          ? isDark
            ? 'rgba(134, 182, 146, 0.58)'
            : 'rgba(78, 124, 89, 0.48)'
          : isDark
            ? 'rgba(245, 244, 238, 0.24)'
            : 'rgba(31, 30, 29, 0.22)');

      const node = rc.rectangle(1.5, 1.5, w - 3, h - 3, {
        seed,
        roughness: 1.05,
        bowing: 1.0,
        stroke: color,
        strokeWidth: 1.4,
        disableMultiStroke: false,
      });
      svg.appendChild(node);
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    const mo = new MutationObserver(draw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    return () => {
      ro.disconnect();
      mo.disconnect();
    };
  }, [seed, strokeColor, completed]);

  return (
    <div
      ref={containerRef}
      style={{ transform: tiltDeg ? `rotate(${tiltDeg}deg)` : undefined }}
      className={`relative doodle-note rounded-[14px] transition-transform duration-200 hover:rotate-0 ${className}`}
    >
      <svg
        ref={svgRef}
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible"
        aria-hidden="true"
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
