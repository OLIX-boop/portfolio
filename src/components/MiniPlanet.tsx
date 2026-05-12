import { useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { facts } from '../data/facts';

const STAR_COUNT = 6;
const ORBIT_RADIUS_MIN = 1.55;
const ORBIT_RADIUS_MAX = 2.15;
const SHIP_RADIUS = 1.85;
const COLLECT_DISTANCE = 0.32;

interface StarData {
  angle: number;
  radius: number;
  speed: number;
  yPhase: number;
  active: boolean;
  respawnAt: number;
  factIndex: number;
}

function Planet({ motionScale }: { motionScale: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.25 * motionScale;
  });
  return (
    <mesh ref={ref} rotation={[0.45, 0, 0.18]}>
      <icosahedronGeometry args={[0.7, 6]} />
      <meshStandardMaterial
        color="#a78bfa"
        emissive="#4c1d95"
        emissiveIntensity={0.45}
        flatShading
        roughness={0.55}
        metalness={0.1}
      />
    </mesh>
  );
}

function System({
  onCollect,
  motionScale,
  cursorAngleRef,
}: {
  onCollect: (factIdx: number) => void;
  motionScale: number;
  cursorAngleRef: React.MutableRefObject<number | null>;
}) {
  const shipRef = useRef<THREE.Mesh>(null);
  const shipAngle = useRef(0);
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const stars = useRef<StarData[]>(
    Array.from({ length: STAR_COUNT }, (_, i) => ({
      angle: (i / STAR_COUNT) * Math.PI * 2 + Math.random() * 0.5,
      radius: ORBIT_RADIUS_MIN + Math.random() * (ORBIT_RADIUS_MAX - ORBIT_RADIUS_MIN),
      speed: 0.18 + Math.random() * 0.28,
      yPhase: Math.random() * Math.PI * 2,
      active: true,
      respawnAt: 0,
      factIndex: i % facts.length,
    }))
  );

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = delta * motionScale;

    // ── astronave ─────────────────────────────────────────────────────────
    if (cursorAngleRef.current !== null) {
      // controllo manuale: la nave segue 1:1 l'angolo del cursore, ma resta
      // sempre vincolata al cerchio di raggio SHIP_RADIUS (no inerzia)
      shipAngle.current = cursorAngleRef.current;
    } else {
      // autopilota
      shipAngle.current += dt * 0.55;
    }
    if (shipRef.current) {
      const sx = Math.cos(shipAngle.current) * SHIP_RADIUS;
      const sz = Math.sin(shipAngle.current) * SHIP_RADIUS;
      // bobbing time-based (non angle-based) per evitare salti in y quando
      // il cursore scatta da una parte all'altra del canvas
      const sy = Math.sin(state.clock.elapsedTime * 1.4) * 0.15;
      shipRef.current.position.set(sx, sy, sz);
      // orienta il cono nella direzione del moto (tangente)
      shipRef.current.rotation.set(
        Math.PI / 2,
        0,
        -shipAngle.current - Math.PI / 2,
      );
    }

    // ── stelle ────────────────────────────────────────────────────────────
    for (let i = 0; i < stars.current.length; i++) {
      const star = stars.current[i];
      const mesh = meshRefs.current[i];
      if (!mesh) continue;

      // respawn
      if (!star.active && t > star.respawnAt) {
        star.active = true;
        star.angle = Math.random() * Math.PI * 2;
        star.radius =
          ORBIT_RADIUS_MIN + Math.random() * (ORBIT_RADIUS_MAX - ORBIT_RADIUS_MIN);
        star.speed = 0.18 + Math.random() * 0.28;
        star.yPhase = Math.random() * Math.PI * 2;
        star.factIndex = Math.floor(Math.random() * facts.length);
      }

      if (!star.active) {
        mesh.visible = false;
        continue;
      }

      star.angle += dt * star.speed;
      const x = Math.cos(star.angle) * star.radius;
      const z = Math.sin(star.angle) * star.radius;
      const y = Math.sin(star.angle * 1.5 + star.yPhase) * 0.35;
      mesh.position.set(x, y, z);
      mesh.rotation.x += dt * 1.5;
      mesh.rotation.y += dt * 1.8;
      mesh.visible = true;

      // collisione con astronave (distanza al quadrato per evitare sqrt)
      if (shipRef.current) {
        const dx = shipRef.current.position.x - x;
        const dy = shipRef.current.position.y - y;
        const dz = shipRef.current.position.z - z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < COLLECT_DISTANCE * COLLECT_DISTANCE) {
          star.active = false;
          star.respawnAt = t + 2.5 + Math.random() * 2;
          onCollect(star.factIndex);
        }
      }
    }
  });

  return (
    <group>
      <mesh ref={shipRef}>
        <coneGeometry args={[0.07, 0.2, 4]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#a78bfa"
          emissiveIntensity={1.8}
          toneMapped={false}
        />
      </mesh>
      {Array.from({ length: STAR_COUNT }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
        >
          <octahedronGeometry args={[0.09, 0]} />
          <meshStandardMaterial
            color="#fde047"
            emissive="#facc15"
            emissiveIntensity={2.2}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

interface Props {
  reducedMotion?: boolean;
}

export default function MiniPlanet({ reducedMotion = false }: Props) {
  const [currentFact, setCurrentFact] = useState<string | null>(null);
  const [aiming, setAiming] = useState(false);
  const [score, setScore] = useState(() => {
    const stored = Number(localStorage.getItem('starHunter:score') ?? '0');
    return Number.isFinite(stored) ? stored : 0;
  });
  const timeoutRef = useRef<number | null>(null);
  const cursorAngleRef = useRef<number | null>(null);

  const handleAim = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - rect.left - rect.width / 2;
    const dy = e.clientY - rect.top - rect.height / 2;
    cursorAngleRef.current = Math.atan2(dy, dx);
    if (!aiming) setAiming(true);
  };

  const handleLeave = () => {
    cursorAngleRef.current = null;
    setAiming(false);
  };

  useEffect(() => {
    localStorage.setItem('starHunter:score', String(score));
  }, [score]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, []);

  const handleCollect = (idx: number) => {
    setCurrentFact(facts[idx]);
    setScore((s) => s + 1);
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => setCurrentFact(null), 4500);
    // notifica l'AudioToggle (che è disaccoppiato): suono pickup se ambient ON
    window.dispatchEvent(new CustomEvent('star:collected'));
  };

  const motionScale = reducedMotion ? 0.25 : 1;

  return (
    <div className="mini-planet">
      <div
        className={`mini-planet-canvas ${aiming ? 'aiming' : ''}`}
        aria-label="Star Hunter · muovi il mouse per guidare l'astronave"
        onPointerMove={handleAim}
        onPointerLeave={handleLeave}
      >
        <Canvas
          camera={{ position: [0, 1.3, 4.3], fov: 50 }}
          gl={{ antialias: true, alpha: true }}
          dpr={[1, 2]}
        >
          <ambientLight intensity={0.35} />
          <pointLight position={[3, 3, 3]} intensity={1.3} color="#a78bfa" />
          <pointLight position={[-3, -2, -3]} intensity={0.7} color="#ec4899" />
          <Planet motionScale={motionScale} />
          <System
            onCollect={handleCollect}
            motionScale={motionScale}
            cursorAngleRef={cursorAngleRef}
          />
        </Canvas>
      </div>

      <div className="mini-planet-meta">
        <span className="mini-planet-star">⭐</span>
        <span className="mini-planet-score">{score.toString().padStart(3, '0')}</span>
        <span className="mini-planet-title">
          {aiming ? 'TAKE · AIM' : 'STAR · HUNTER'}
        </span>
      </div>

      <div
        className={`mini-planet-fact ${currentFact ? 'visible' : ''}`}
        aria-live="polite"
      >
        {currentFact}
      </div>
    </div>
  );
}
