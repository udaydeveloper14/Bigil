import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import type * as THREE from 'three';
import { ThreeCanvasSafe } from './ThreeCanvasSafe';

function EditorialSculpture() {
  const ringRef = useRef<THREE.Mesh>(null);
  const coin1Ref = useRef<THREE.Mesh>(null);
  const coin2Ref = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.22;
      ringRef.current.rotation.x = Math.sin(t * 0.4) * 0.16;
    }
    if (coin1Ref.current) {
      coin1Ref.current.rotation.y += delta * 0.65;
    }
    if (coin2Ref.current) {
      coin2Ref.current.rotation.y -= delta * 0.48;
    }
  });

  return (
    <group>
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 5, 5]} intensity={1.3} color="#FFF4E6" />
      <pointLight position={[-3, -2, 3]} intensity={0.65} color="#C96442" />

      <Float speed={1.6} rotationIntensity={0.25} floatIntensity={0.45}>
        {/* Floating editorial daybook card */}
        <RoundedBox args={[1.55, 1.95, 0.14]} radius={0.14} smoothness={4} rotation={[-0.08, -0.22, -0.06]}>
          <meshPhysicalMaterial
            color="#FAF9F5"
            roughness={0.24}
            metalness={0.04}
            transmission={0.18}
            thickness={0.4}
          />
        </RoundedBox>
        {/* Terracotta spine strip */}
        <RoundedBox args={[0.26, 1.95, 0.16]} radius={0.06} smoothness={2} position={[-0.65, 0, 0]} rotation={[-0.08, -0.22, -0.06]}>
          <meshStandardMaterial color="#C96442" roughness={0.42} metalness={0.1} />
        </RoundedBox>
      </Float>

      {/* Orbiting halo ring */}
      <mesh ref={ringRef} position={[0, 0, -0.35]}>
        <torusGeometry args={[1.55, 0.045, 20, 72]} />
        <meshStandardMaterial color="#86B692" roughness={0.35} metalness={0.15} />
      </mesh>

      {/* Warm coins */}
      <mesh ref={coin1Ref} position={[1.15, 0.65, 0.45]} rotation={[Math.PI / 2, 0.3, 0]}>
        <cylinderGeometry args={[0.34, 0.34, 0.08, 32]} />
        <meshStandardMaterial color="#D97757" roughness={0.28} metalness={0.52} />
      </mesh>

      <mesh ref={coin2Ref} position={[-1.08, -0.58, 0.55]} rotation={[Math.PI / 2, -0.4, 0.2]}>
        <cylinderGeometry args={[0.24, 0.24, 0.07, 32]} />
        <meshStandardMaterial color="#E0B050" roughness={0.3} metalness={0.55} />
      </mesh>
    </group>
  );
}

function WelcomeFallback2D() {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <svg viewBox="0 0 240 200" fill="none" className="w-56 h-44">
        <circle cx="120" cy="100" r="78" stroke="#86B692" strokeWidth="3" strokeOpacity="0.65" />
        <rect x="74" y="34" width="92" height="128" rx="16" fill="#FFFFFF" stroke="#1F1E1D" strokeWidth="2.5" transform="rotate(-6 120 98)" />
        <rect x="74" y="34" width="22" height="128" rx="8" fill="#C96442" transform="rotate(-6 120 98)" />
        <circle cx="178" cy="64" r="22" fill="#D97757" fillOpacity="0.22" stroke="#C96442" strokeWidth="2.5" />
        <circle cx="64" cy="136" r="15" fill="#E0B050" fillOpacity="0.28" stroke="#9A6700" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

export default function WelcomeScene3D({ className = 'w-full h-64 sm:h-72' }: { className?: string }) {
  return (
    <ThreeCanvasSafe
      className={className}
      cameraPosition={[0, 0.1, 4.7]}
      fallback={<WelcomeFallback2D />}
      ariaLabel="Editorial Bigil journal and savings coin illustration"
    >
      <EditorialSculpture />
    </ThreeCanvasSafe>
  );
}
