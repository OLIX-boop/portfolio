import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Stars } from '@react-three/drei';
import * as THREE from 'three';
import MoonScene from '../moon/MoonScene';
import type { MoonStatus } from '../moon/MoonScene';

interface Props {
  travel: { id: string; n: number } | null;
  activeId: string | null;
  locked: boolean;
  reducedMotion: boolean;
  altScheme: boolean;
  onArrive: (id: string | null) => void;
  onStatus: (status: MoonStatus) => void;
}

const DEFAULT_COLORS = { a: '#a78bfa', b: '#ec4899', c: '#22d3ee' };
const ALT_COLORS = { a: '#34d399', b: '#facc15', c: '#f472b6' };

export default function Scene({
  travel,
  activeId,
  locked,
  reducedMotion,
  altScheme,
  onArrive,
  onStatus,
}: Props) {
  const colors = altScheme ? ALT_COLORS : DEFAULT_COLORS;

  return (
    <Canvas
      shadows={{ type: THREE.PCFSoftShadowMap }}
      camera={{ position: [3, 16, 10], fov: 40, near: 0.5, far: 200 }}
      gl={{ antialias: true, alpha: true }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#060010']} />

      {/* il "sole": l'unica luce che proietta ombre. La luna ruota sotto
          l'astronauta, quindi la zona illuminata è sempre quella in cima. */}
      <directionalLight
        position={[9, 17, 7]}
        intensity={2.1}
        color="#fff4e6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      >
        <orthographicCamera attach="shadow-camera" args={[-9, 9, 9, -9, 1, 40]} />
      </directionalLight>
      <hemisphereLight args={[colors.a, '#12061f', 0.5]} />
      {/* controluce colorate: disegnano il bordo della luna */}
      <pointLight position={[-14, 1, -9]} intensity={2.2} decay={0} color={colors.b} />
      <pointLight position={[13, -4, -10]} intensity={1.6} decay={0} color={colors.c} />

      <Suspense fallback={null}>
        <MoonScene
          travel={travel}
          activeId={activeId}
          locked={locked}
          reducedMotion={reducedMotion}
          accent={colors.a}
          onArrive={onArrive}
          onStatus={onStatus}
        />
      </Suspense>

      <Stars
        radius={70}
        depth={50}
        count={3500}
        factor={4}
        saturation={0.6}
        fade
        speed={reducedMotion ? 0.05 : 0.5}
      />
    </Canvas>
  );
}
