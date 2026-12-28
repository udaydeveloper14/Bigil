import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { ThreeCanvasSafe } from './ThreeCanvasSafe';

const TIER_COLORS: Record<string, string> = {
  copper: '#C96442',
  sage: '#4E7C59',
  amber: '#E0B050',
  obsidian: '#5F5D55',
};

function MedalMesh({ tier }: { tier: string }) {
  const ref = useRef<THREE.Group>(null);
  const color = TIER_COLORS[tier] ?? '#C96442';

  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 1.15;
  });

  return (
    <group ref={ref}>
      <ambientLight intensity={1} />
      <directionalLight position={[4, 5, 4]} intensity={1.6} color="#FFF8EE" />
      <pointLight position={[-3, -2, 3]} intensity={0.8} color={color} />
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[1.05, 1.05, 0.18, 48]} />
        <meshStandardMaterial color={color} roughness={0.22} metalness={0.68} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.08, 0.075, 18, 56]} />
        <meshStandardMaterial color="#F5F4EE" roughness={0.2} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.11]}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial color="#FFF1C9" roughness={0.18} metalness={0.75} />
      </mesh>
    </group>
  );
}

export default function BadgeMedal3D({ tier }: { tier: string }) {
  const color = TIER_COLORS[tier] ?? '#C96442';
  return (
    <ThreeCanvasSafe
      className="w-40 h-40 mx-auto"
      cameraPosition={[0, 0, 3.6]}
      ariaLabel={`Rotating ${tier} achievement badge`}
      fallback={
        <div className="w-full h-full flex items-center justify-center">
          <div
            className="w-28 h-28 rounded-full border-4 border-white/60 flex items-center justify-center shadow-lg"
            style={{ backgroundColor: color }}
          >
            <div className="w-10 h-10 rotate-45 rounded-sm bg-[#FFF1C9]" />
          </div>
        </div>
      }
    >
      <MedalMesh tier={tier} />
    </ThreeCanvasSafe>
  );
}
