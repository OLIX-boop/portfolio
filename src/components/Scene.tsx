import { Suspense, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Stars, Environment } from '@react-three/drei';
import AestheticSphere from './AestheticSphere';
import OrbitingCubes from './OrbitingCubes';
import Astronaut from './Astronaut';
import FlyingAstronauts from './FlyingAstronauts';
import { links } from '../data/links';

interface Props {
  onFocusChange: (index: number) => void;
  focusedIndex: number;
  reducedMotion: boolean;
  altScheme: boolean;
  onWarpTo: (index: number) => void;
  warpedIndex: number | null;
}

const DEFAULT_COLORS = { a: '#a78bfa', b: '#ec4899', c: '#22d3ee' };
const ALT_COLORS = { a: '#34d399', b: '#facc15', c: '#f472b6' };

// Camera multi-modale:
//  · idle: dolly basato sulla velocità di rotation + leggero respiro y
//  · warp: la camera si tuffa verso (0, 0, 0.5) quasi dentro la sfera
function CameraRig({
  rotation,
  reducedMotion,
  warping,
}: {
  rotation: number;
  reducedMotion: boolean;
  warping: boolean;
}) {
  const { camera } = useThree();
  const prevRot = useRef(rotation);
  const targetZ = useRef(6);
  const warpProgress = useRef(0);

  useFrame(() => {
    const target = warping ? 1 : 0;
    // lerp più aggressivo (0.12 vs 0.08) per accorciare la transizione
    warpProgress.current += (target - warpProgress.current) * 0.12;
    const w = warpProgress.current;

    if (w > 0.01) {
      // modalità warp: lerp verso "dentro" la sfera
      const homeZ = 6;
      const warpZ = 0.45;
      const z = homeZ + (warpZ - homeZ) * w;
      camera.position.set(0, 0.3 * (1 - w), z);
      camera.lookAt(0, 0, -2 * w);
    } else {
      // modalità idle: dolly basato sulla velocità di rotation
      const speed = Math.abs(rotation - prevRot.current);
      prevRot.current = rotation;
      const ampl = reducedMotion ? 0.4 : 1.4;
      const desired = 5.6 + Math.min(speed * 30, ampl);
      targetZ.current += (desired - targetZ.current) * 0.05;
      camera.position.z += (targetZ.current - camera.position.z) * 0.08;
      camera.position.y =
        0.3 +
        Math.sin(performance.now() * 0.0004) *
          (reducedMotion ? 0.02 : 0.12);
      camera.lookAt(0, 0, 0);
    }
  });
  return null;
}

export default function Scene({
  onFocusChange,
  focusedIndex,
  reducedMotion,
  altScheme,
  onWarpTo,
  warpedIndex,
}: Props) {
  const [rotation, setRotation] = useState(0);
  const rotationRef = useRef(0);
  const lastTouchY = useRef(0);

  useEffect(() => {
    const angleStep = (Math.PI * 2) / links.length;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      rotationRef.current += e.deltaY * 0.0025;
      setRotation(rotationRef.current);
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches[0]) lastTouchY.current = e.touches[0].clientY;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!e.touches[0]) return;
      const dy = e.touches[0].clientY - lastTouchY.current;
      lastTouchY.current = e.touches[0].clientY;
      rotationRef.current -= dy * 0.008;
      setRotation(rotationRef.current);
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        rotationRef.current += 0.4;
        setRotation(rotationRef.current);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        rotationRef.current -= 0.4;
        setRotation(rotationRef.current);
      } else if (/^[1-9]$/.test(e.key)) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx < links.length) {
          rotationRef.current = -idx * angleStep;
          setRotation(rotationRef.current);
        }
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: false });
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('keydown', handleKey);

    return () => {
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('keydown', handleKey);
    };
  }, []);

  const colors = altScheme ? ALT_COLORS : DEFAULT_COLORS;
  const isWarping = warpedIndex !== null;

  return (
    <Canvas
      camera={{ position: [0, 0.3, 6], fov: 50 }}
      gl={{ antialias: true, alpha: true }}
      dpr={[1, 2]}
    >
      <color attach="background" args={['#060010']} />
      <fog attach="fog" args={['#060010', 6, 14]} />

      <ambientLight intensity={0.25} />
      <pointLight position={[5, 5, 5]} intensity={1.2} color={colors.a} />
      <pointLight position={[-5, -3, -5]} intensity={1.0} color={colors.b} />
      <pointLight position={[0, 5, -5]} intensity={0.8} color={colors.c} />

      <CameraRig
        rotation={rotation}
        reducedMotion={reducedMotion}
        warping={isWarping}
      />

      <Suspense fallback={null}>
        <AestheticSphere
          spin={rotation}
          reducedMotion={reducedMotion}
          colors={colors}
        />
        <Astronaut
          reducedMotion={reducedMotion}
          isWarping={isWarping}
          rotation={rotation}
        />
        <OrbitingCubes
          links={links}
          rotation={rotation}
          onFocusChange={onFocusChange}
          focusedIndex={focusedIndex}
          onWarpTo={onWarpTo}
          isWarping={isWarping}
        />
        <FlyingAstronauts isWarping={isWarping} />
        <Environment preset="night" />
      </Suspense>

      <Stars
        radius={60}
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
