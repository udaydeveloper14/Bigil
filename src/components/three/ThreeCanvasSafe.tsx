import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';

export function canRenderWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export function ThreeCanvasSafe({
  children,
  fallback,
  className = 'w-full h-48',
  cameraPosition = [0, 0, 4.2],
  ariaLabel,
}: {
  children: React.ReactNode;
  fallback: React.ReactNode;
  className?: string;
  cameraPosition?: [number, number, number];
  ariaLabel: string;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [supported, setSupported] = useState(false);
  const [visible, setVisible] = useState(true);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    setSupported(canRenderWebGL());
  }, []);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  if (!supported || contextLost) {
    return (
      <div className={className} role="img" aria-label={ariaLabel}>
        {fallback}
      </div>
    );
  }

  return (
    <div ref={hostRef} className={className} role="img" aria-label={ariaLabel}>
      <Canvas
        dpr={[1, 1.5]}
        frameloop={visible ? 'always' : 'demand'}
        camera={{ position: cameraPosition, fov: 38 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'low-power' }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
        }}
      >
        {children}
      </Canvas>
    </div>
  );
}
