import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float } from '@react-three/drei';
import type * as THREE from 'three';
import { ThreeCanvasSafe } from './ThreeCanvasSafe';

/**
 * Translucent glass Finance Core orb with dual orbiting balance rings.
 * Used purposefully on the Money overview & AI Finance Master header.
 */
function OrbScene({ savingsRatio }: { savingsRatio: number }) {
  const outerRing = useRef<THREE.Mesh>(null);
  const innerRing = useRef<THREE.Mesh>(null);
  const core = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (outerRing.current) {
      outerRing.current.rotation.z += delta * 0.45;
      outerRing.current.rotation.x = 0.6 + Math.sin(t * 0.7) * 0.14;
    }
    if (innerRing.current) {
      innerRing.current.rotation.y -= delta * 0.65;
      innerRing.current.rotation.x = -0.55 + Math.cos(t * 0.6) * 0.12;
    }
    if (core.current) {
      const pulse = 1 + Math.sin(t * 1.9) * 0.04;
      core.current.scale.setScalar(pulse);
    }
  });

  const coreColor = savingsRatio >= 0.2 ? '#4E7C59' : savingsRatio >= 0 ? '#D97757' : '#C96442';

  return (
    <group>
      <ambientLight intensity={0.95} />
      <directionalLight position={[4, 4, 4]} intensity={1.35} color="#FFF6EA" />
      <pointLight position={[-3, -2, 3]} intensity={0.9} color="#D97757" />

      <Float speed={1.9} rotationIntensity={0.2} floatIntensity={0.35}>
        <mesh ref={core}>
          <icosahedronGeometry args={[0.72, 1]} />
          <meshStandardMaterial
            color={coreColor}
            roughness={0.24}
            metalness={0.42}
            emissive={coreColor}
            emissiveIntensity={0.22}
          />
        </mesh>

        <mesh>
          <sphereGeometry args={[0.98, 28, 28]} />
          <meshPhysicalMaterial
            color="#FFFFFF"
            transparent
            opacity={0.18}
            roughness={0.1}
            metalness={0.05}
          />
        </mesh>

        <mesh ref={outerRing}>
          <torusGeometry args={[1.28, 0.04, 16, 64]} />
          <meshStandardMaterial color="#D97757" roughness={0.28} metalness={0.55} />
        </mesh>

        <mesh ref={innerRing}>
          <torusGeometry args={[1.1, 0.032, 16, 56]} />
          <meshStandardMaterial color="#E0B050" roughness={0.26} metalness={0.6} />
        </mesh>
      </Float>
    </group>
  );
}

function OrbFallback2D() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg viewBox="0 0 120 120" fill="none" className="w-24 h-24">
        <ellipse cx="60" cy="60" rx="46" ry="18" transform="rotate(-24 60 60)" stroke="#D97757" strokeWidth="3" />
        <ellipse cx="60" cy="60" rx="42" ry="16" transform="rotate(28 60 60)" stroke="#E0B050" strokeWidth="2.5" />
        <circle cx="60" cy="60" r="24" fill="#4E7C59" fillOpacity="0.22" stroke="#4E7C59" strokeWidth="2.5" />
        <circle cx="60" cy="60" r="10" fill="#D97757" />
      </svg>
    </div>
  );
}

export default function FinanceOrb3D({
  savingsRatio = 0.25,
  className = 'w-24 h-24 sm:w-28 sm:h-28',
}: {
  savingsRatio?: number;
  className?: string;
}) {
  return (
    <ThreeCanvasSafe
      className={className}
      cameraPosition={[0, 0, 4.1]}
      fallback={<OrbFallback2D />}
      ariaLabel="Interactive Bigil finance core orb"
    >
      <OrbScene savingsRatio={savingsRatio} />
    </ThreeCanvasSafe>
  );
}
