import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { ThreeCanvasSafe } from './ThreeCanvasSafe';

function FlameGeometry({ streak }: { streak: number }) {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const scale = Math.min(1.45, 0.65 + streak * 0.035);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (outerRef.current) {
      outerRef.current.scale.set(
        scale * (1 + Math.sin(t * 4) * 0.045),
        scale * (1 + Math.cos(t * 5) * 0.065),
        scale
      );
      outerRef.current.rotation.y = t * 0.6;
    }
    if (innerRef.current) {
      innerRef.current.scale.set(
        scale * 0.56 * (1 + Math.cos(t * 6) * 0.05),
        scale * 0.62 * (1 + Math.sin(t * 5) * 0.06),
        scale * 0.56
      );
    }
  });

  const color = streak >= 14 ? '#E0B050' : streak > 0 ? '#D97757' : '#8A877E';

  return (
    <group position={[0, -0.15, 0]}>
      <ambientLight intensity={0.95} />
      <pointLight position={[0, 1.4, 2]} intensity={1.2} color={color} />
      <mesh ref={outerRef} position={[0, 0.15, 0]}>
        <coneGeometry args={[0.62, 1.45, 24]} />
        <meshStandardMaterial color={color} roughness={0.35} emissive={color} emissiveIntensity={streak > 0 ? 0.35 : 0.04} />
      </mesh>
      <mesh ref={innerRef} position={[0, 0.0, 0.05]}>
        <coneGeometry args={[0.52, 1.2, 20]} />
        <meshStandardMaterial color={streak > 0 ? '#FFF1C9' : '#B5B2A8'} roughness={0.25} emissive={streak > 0 ? '#F4C97A' : '#000000'} emissiveIntensity={streak > 0 ? 0.45 : 0} />
      </mesh>
      <mesh position={[0, -0.62, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.65, 0.68, 0.12, 28]} />
        <meshStandardMaterial color="#5F5D55" roughness={0.6} />
      </mesh>
    </group>
  );
}

function FlameFallback2D({ streak }: { streak: number }) {
  const color = streak >= 14 ? '#E0B050' : streak > 0 ? '#C96442' : '#8A877E';
  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg viewBox="0 0 80 80" fill="none" className="w-16 h-16">
        <path
          d="M40 12c6 12 20 20 20 36a20 20 0 1 1-40 0c0-11 7-18 11-24 2 5 5 7 9-12z"
          fill={color}
          fillOpacity={streak > 0 ? 0.88 : 0.35}
        />
        <path
          d="M40 34c3 6 9 10 9 17a9 9 0 1 1-18 0c0-5 4-9 9-17z"
          fill="#FFF1C9"
          fillOpacity={streak > 0 ? 0.9 : 0.4}
        />
      </svg>
    </div>
  );
}

export default function StreakFlame3D({
  streak,
  className = 'w-20 h-20',
}: {
  streak: number;
  className?: string;
}) {
  return (
    <ThreeCanvasSafe
      className={className}
      cameraPosition={[0, 0.1, 3.2]}
      fallback={<FlameFallback2D streak={streak} />}
      ariaLabel={`Streak flame representing ${streak} day streak`}
    >
      <FlameGeometry streak={streak} />
    </ThreeCanvasSafe>
  );
}
