import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { ThreeCanvasSafe } from './ThreeCanvasSafe';

function JarScene({ fillRatio }: { fillRatio: number }) {
  const groupRef = useRef<THREE.Group>(null);
  const clamped = Math.max(0, Math.min(1, fillRatio));
  const coinCount = Math.round(clamped * 14);

  const coins = useMemo(() => {
    const arr: Array<{ pos: [number, number, number]; rot: [number, number, number]; color: string }> = [];
    for (let i = 0; i < coinCount; i++) {
      const layer = Math.floor(i / 2);
      const side = i % 2 === 0 ? -0.22 : 0.22;
      const jitterX = Math.sin(i * 2.4) * 0.08;
      const jitterZ = Math.cos(i * 1.9) * 0.16;
      arr.push({
        pos: [side + jitterX, -0.78 + layer * 0.18, jitterZ],
        rot: [0.06 * Math.sin(i), i * 0.6, 0.05 * Math.cos(i)],
        color: i % 3 === 0 ? '#E0B050' : '#D97757',
      });
    }
    return arr;
  }, [coinCount]);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.25;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.05, 0]}>
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 4, 4]} intensity={1.3} color="#FFF8EE" />
      <pointLight position={[-3, 1, 2]} intensity={0.6} color="#C96442" />

      {/* Coins inside */}
      {coins.map((c, idx) => (
        <mesh key={idx} position={c.pos} rotation={c.rot}>
          <cylinderGeometry args={[0.26, 0.26, 0.075, 24]} />
          <meshStandardMaterial color={c.color} roughness={0.28} metalness={0.55} />
        </mesh>
      ))}

      {/* Glass jar body */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[0.78, 0.72, 1.85, 32, 1, true]} />
        <meshPhysicalMaterial
          color="#FFFFFF"
          transparent
          opacity={0.26}
          roughness={0.12}
          metalness={0.05}
          side={2}
        />
      </mesh>
      {/* Jar bottom */}
      <mesh position={[0, -0.92, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.72, 32]} />
        <meshStandardMaterial color="#B8B5AA" transparent opacity={0.35} roughness={0.3} />
      </mesh>
      {/* Jar wooden cork lid rim */}
      <mesh position={[0, 0.98, 0]}>
        <cylinderGeometry args={[0.58, 0.62, 0.22, 28]} />
        <meshStandardMaterial color="#A66A3F" roughness={0.68} metalness={0.05} />
      </mesh>
    </group>
  );
}

function JarFallback2D({ fillRatio }: { fillRatio: number }) {
  const clamped = Math.max(0, Math.min(1, fillRatio));
  const fillH = Math.round(clamped * 76);
  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg viewBox="0 0 110 130" fill="none" className="w-24 h-28">
        <rect x="34" y="12" width="42" height="14" rx="5" fill="#A66A3F" />
        <rect x="20" y="28" width="70" height="90" rx="18" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2.2" />
        <rect x="24" y={114 - fillH} width="62" height={fillH} rx="12" fill="#D97757" fillOpacity="0.58" />
        <line x1="32" y1="42" x2="32" y2="96" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}

export default function CoinJar3D({
  fillRatio,
  className = 'w-28 h-28 sm:w-32 sm:h-32',
}: {
  fillRatio: number;
  className?: string;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, fillRatio)) * 100);
  return (
    <ThreeCanvasSafe
      className={className}
      cameraPosition={[0, 0.35, 3.6]}
      fallback={<JarFallback2D fillRatio={fillRatio} />}
      ariaLabel={`Savings jar filled to ${pct} percent`}
    >
      <JarScene fillRatio={fillRatio} />
    </ThreeCanvasSafe>
  );
}
