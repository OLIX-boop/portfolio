import { useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { projects } from '../data/projects';
import type { Project, StructureKind } from '../data/projects';
import { siteById, stepToward, surface, world } from './world';

// Le strutture sono costruite con primitive low-poly: nessun asset da
// scaricare, e ognuna ha una piccola animazione che racconta il progetto.
// Sistema locale di ogni struttura: Y = su, +Z = verso la piazzola.

const HULL = '#d9d6ea';
const DARK = '#3b3852';
const METAL = '#8f8aa8';

function Mat({ c, e = 0, o = 1 }: { c: string; e?: number; o?: number }) {
  return (
    <meshStandardMaterial
      color={c}
      flatShading
      roughness={0.75}
      metalness={0.08}
      emissive={e ? c : '#000000'}
      emissiveIntensity={e}
      transparent={o < 1}
      opacity={o}
      depthWrite={o >= 1}
    />
  );
}

type V3 = [number, number, number];

function Box({ s, p, r, c, e }: { s: V3; p: V3; r?: V3; c: string; e?: number }) {
  return (
    <mesh position={p} rotation={r}>
      <boxGeometry args={s} />
      <Mat c={c} e={e} />
    </mesh>
  );
}

/** cilindro: a = [raggioAlto, raggioBasso, altezza, segmenti] */
function Cyl({ a, p, r, c, e, o }: { a: [number, number, number, number?]; p: V3; r?: V3; c: string; e?: number; o?: number }) {
  return (
    <mesh position={p} rotation={r}>
      <cylinderGeometry args={[a[0], a[1], a[2], a[3] ?? 10]} />
      <Mat c={c} e={e} o={o} />
    </mesh>
  );
}

// ── le singole strutture ────────────────────────────────────────────────

function Flag() {
  const cloth = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (cloth.current) cloth.current.rotation.y = Math.sin(clock.elapsedTime * 1.1) * 0.22;
  });
  // tricolore: il verde sta dalla parte dell'asta
  const bands = ['#009246', '#f4f5f0', '#ce2b37'];
  return (
    <>
      <Cyl a={[0.1, 0.14, 0.06, 8]} p={[0, 0.03, 0]} c={METAL} />
      <Cyl a={[0.016, 0.016, 1.15, 6]} p={[0, 0.6, 0]} c={HULL} />
      <group ref={cloth} position={[0, 1.0, 0]}>
        {bands.map((c, i) => (
          <mesh key={c} position={[0.085 + i * 0.16, 0, 0]}>
            <boxGeometry args={[0.16, 0.3, 0.012]} />
            <Mat c={c} e={0.3} />
          </mesh>
        ))}
      </group>
    </>
  );
}

function Kiosk({ color }: { color: string }) {
  const screen = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    if (screen.current) screen.current.emissiveIntensity = 1.1 + Math.sin(clock.elapsedTime * 2.4) * 0.35;
  });
  return (
    <>
      <Box s={[0.82, 0.07, 0.7]} p={[0, 0.035, 0]} c={METAL} />
      <Box s={[0.38, 0.72, 0.26]} p={[0, 0.43, -0.06]} c={HULL} />
      <mesh position={[0, 0.54, 0.075]} rotation={[-0.14, 0, 0]}>
        <boxGeometry args={[0.3, 0.36, 0.02]} />
        <meshStandardMaterial ref={screen} color={color} emissive={color} emissiveIntensity={1.2} flatShading />
      </mesh>
      <Box s={[0.12, 0.08, 0.1]} p={[0, 0.26, 0.1]} c={DARK} />
      <Cyl a={[0.02, 0.02, 0.95, 6]} p={[-0.34, 0.5, -0.26]} c={METAL} />
      <Cyl a={[0.02, 0.02, 0.95, 6]} p={[0.34, 0.5, -0.26]} c={METAL} />
      <Box s={[0.84, 0.05, 0.62]} p={[0, 0.98, -0.02]} r={[0.16, 0, 0]} c={color} e={0.15} />
    </>
  );
}

function Card({ color }: { color: string }) {
  const card = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!card.current) return;
    card.current.rotation.y = clock.elapsedTime * 0.9;
    card.current.position.y = 0.78 + Math.sin(clock.elapsedTime * 1.6) * 0.05;
  });
  return (
    <>
      <Cyl a={[0.3, 0.38, 0.22, 8]} p={[0, 0.11, 0]} c={HULL} />
      <Cyl a={[0.2, 0.2, 0.03, 16]} p={[0, 0.235, 0]} c={color} e={1.2} />
      <group ref={card} position={[0, 0.78, 0]} rotation={[0, 0, 0.12]}>
        <Box s={[0.58, 0.37, 0.03]} p={[0, 0, 0]} c={color} e={0.45} />
        <Box s={[0.11, 0.09, 0.04]} p={[-0.15, 0.03, 0]} c="#fde68a" e={0.5} />
        <Box s={[0.4, 0.03, 0.04]} p={[0, -0.1, 0]} c={HULL} />
      </group>
    </>
  );
}

function Rocket({ color }: { color: string }) {
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (flame.current) {
      const s = 0.8 + Math.sin(clock.elapsedTime * 14) * 0.15 + Math.sin(clock.elapsedTime * 5) * 0.1;
      flame.current.scale.set(1, s, 1);
    }
  });
  return (
    <>
      <Cyl a={[0.44, 0.48, 0.06, 10]} p={[0, 0.03, 0]} c={DARK} />
      <Cyl a={[0.14, 0.16, 0.62, 10]} p={[0, 0.58, 0]} c={HULL} />
      <Cyl a={[0.14, 0.14, 0.07, 10]} p={[0, 0.7, 0]} c={color} e={0.4} />
      <mesh position={[0, 1.04, 0]}>
        <coneGeometry args={[0.14, 0.3, 10]} />
        <Mat c={color} e={0.25} />
      </mesh>
      <mesh position={[0, 0.62, 0.14]}>
        <sphereGeometry args={[0.05, 8, 6]} />
        <Mat c="#bae6fd" e={1.2} />
      </mesh>
      {[0, 1, 2].map((i) => {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        return (
          <Box
            key={i}
            s={[0.03, 0.26, 0.2]}
            p={[Math.sin(a) * 0.2, 0.3, Math.cos(a) * 0.2]}
            r={[0, a, 0]}
            c={color}
          />
        );
      })}
      <mesh ref={flame} position={[0, 0.17, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.08, 0.22, 8]} />
        <Mat c="#fdba74" e={2.2} o={0.85} />
      </mesh>
      <Box s={[0.05, 1.0, 0.05]} p={[-0.34, 0.53, -0.1]} c={METAL} />
      <Box s={[0.2, 0.03, 0.05]} p={[-0.24, 0.8, -0.1]} c={METAL} />
    </>
  );
}

function Dish({ color }: { color: string }) {
  const head = useRef<THREE.Group>(null);
  const wave = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (head.current) head.current.rotation.y = clock.elapsedTime * 0.5;
    if (wave.current) {
      const k = (clock.elapsedTime * 0.7) % 1;
      wave.current.scale.setScalar(0.4 + k * 1.6);
      (wave.current.material as THREE.MeshStandardMaterial).opacity = (1 - k) * 0.7;
    }
  });
  return (
    <>
      <Box s={[0.46, 0.2, 0.46]} p={[0, 0.1, 0]} c={HULL} />
      <Box s={[0.14, 0.1, 0.02]} p={[0, 0.1, 0.235]} c={color} e={1.2} />
      <Cyl a={[0.04, 0.05, 0.5, 6]} p={[0, 0.45, 0]} c={METAL} />
      <group ref={head} position={[0, 0.7, 0]}>
        <group rotation={[0.85, 0, 0]}>
          {/* il piatto è una calotta: la si sposta del suo raggio, così il
              fondo sta esattamente sul perno in cima all'asta */}
          <group position={[0, 0.38, 0]}>
            <mesh rotation={[Math.PI, 0, 0]}>
              <sphereGeometry args={[0.38, 12, 5, 0, Math.PI * 2, 0, 1.05]} />
              <meshStandardMaterial color={HULL} flatShading side={THREE.DoubleSide} roughness={0.7} />
            </mesh>
            <Cyl a={[0.012, 0.012, 0.3, 5]} p={[0, -0.14, 0]} c={METAL} />
            <mesh position={[0, 0.02, 0]}>
              <sphereGeometry args={[0.04, 8, 6]} />
              <Mat c={color} e={2} />
            </mesh>
            <mesh ref={wave} position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.2, 0.012, 6, 24]} />
              <Mat c={color} e={2} o={0.6} />
            </mesh>
          </group>
        </group>
      </group>
    </>
  );
}

function Observatory({ color }: { color: string }) {
  const dome = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (dome.current) dome.current.rotation.y = Math.sin(clock.elapsedTime * 0.25) * 0.9;
  });
  return (
    <>
      <Cyl a={[0.38, 0.42, 0.36, 10]} p={[0, 0.18, 0]} c={HULL} />
      <Box s={[0.14, 0.22, 0.03]} p={[0, 0.12, 0.4]} c={color} e={0.9} />
      <group ref={dome} position={[0, 0.36, 0]}>
        <mesh>
          <sphereGeometry args={[0.38, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <Mat c={METAL} />
        </mesh>
        <Box s={[0.1, 0.3, 0.3]} p={[0, 0.2, 0.2]} r={[-0.75, 0, 0]} c={DARK} />
        <Cyl a={[0.06, 0.05, 0.42, 8]} p={[0, 0.3, 0.26]} r={[0.85, 0, 0]} c={HULL} />
        <Cyl a={[0.062, 0.062, 0.03, 8]} p={[0, 0.435, 0.415]} r={[0.85, 0, 0]} c={color} e={1.6} />
      </group>
    </>
  );
}

function Rover({ color }: { color: string }) {
  const body = useRef<THREE.Group>(null);
  const eye = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (body.current) body.current.rotation.z = Math.sin(t * 1.3) * 0.025;
    if (eye.current) eye.current.rotation.y = Math.sin(t * 0.8) * 0.9;
  });
  return (
    <group ref={body} rotation={[0, 0.5, 0]}>
      <Box s={[0.36, 0.13, 0.56]} p={[0, 0.25, 0]} c={HULL} />
      {[-1, 1].flatMap((sx) =>
        [-0.21, 0, 0.21].map((z) => (
          <Cyl
            key={`${sx}${z}`}
            a={[0.09, 0.09, 0.07, 8]}
            p={[sx * 0.23, 0.09, z]}
            r={[0, 0, Math.PI / 2]}
            c={DARK}
          />
        )),
      )}
      <Box s={[0.5, 0.02, 0.34]} p={[0, 0.36, -0.08]} r={[0.12, 0, 0]} c="#1e3a8a" e={0.25} />
      <Cyl a={[0.018, 0.018, 0.34, 5]} p={[0.1, 0.48, 0.2]} c={METAL} />
      <group ref={eye} position={[0.1, 0.67, 0.2]}>
        <Box s={[0.16, 0.09, 0.1]} p={[0, 0, 0]} c={HULL} />
        <Box s={[0.05, 0.05, 0.02]} p={[0, 0, 0.055]} c={color} e={2} />
      </group>
      <Cyl a={[0.008, 0.008, 0.4, 4]} p={[-0.12, 0.5, -0.2]} c={METAL} />
      <mesh position={[-0.12, 0.71, -0.2]}>
        <sphereGeometry args={[0.025, 6, 5]} />
        <Mat c={color} e={2} />
      </mesh>
    </group>
  );
}

function Aquadome({ color }: { color: string }) {
  const corals = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!corals.current) return;
    corals.current.children.forEach((c, i) => {
      c.rotation.z = Math.sin(clock.elapsedTime * 0.9 + i * 1.7) * 0.12;
    });
  });
  const coral = ['#fb7185', '#fdba74', '#5eead4', '#c4b5fd', '#f472b6'];
  return (
    <>
      <Cyl a={[0.44, 0.48, 0.12, 12]} p={[0, 0.06, 0]} c={HULL} />
      <Cyl a={[0.38, 0.38, 0.02, 12]} p={[0, 0.125, 0]} c={color} e={0.9} />
      <group ref={corals} position={[0, 0.13, 0]}>
        {coral.map((c, i) => {
          const a = (i / coral.length) * Math.PI * 2;
          const r = i === 0 ? 0 : 0.2;
          const h = 0.16 + (i % 3) * 0.07;
          return (
            <mesh key={i} position={[Math.sin(a) * r, h / 2, Math.cos(a) * r]}>
              <coneGeometry args={[0.055, h, 5]} />
              <Mat c={c} e={0.5} />
            </mesh>
          );
        })}
      </group>
      <mesh position={[0, 0.12, 0]}>
        <sphereGeometry args={[0.41, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={0.22}
          roughness={0.1}
          metalness={0.3}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
      <Box s={[0.2, 0.2, 0.16]} p={[0, 0.16, 0.44]} c={HULL} />
    </>
  );
}

function Radar({ color }: { color: string }) {
  const sweep = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (sweep.current) sweep.current.rotation.y = t * 1.6;
    // la "luce di casa": accesa per qualche secondo, poi si spegne
    if (lamp.current) lamp.current.emissiveIntensity = t % 6 < 3.6 ? 2.4 : 0.05;
  });
  return (
    <>
      <Cyl a={[0.16, 0.2, 0.06, 8]} p={[0, 0.03, 0]} c={METAL} />
      <Cyl a={[0.025, 0.03, 0.74, 6]} p={[0, 0.42, 0]} c={HULL} />
      <Box s={[0.24, 0.15, 0.09]} p={[0, 0.82, 0.02]} c={DARK} />
      <Box s={[0.16, 0.08, 0.02]} p={[0, 0.82, 0.07]} c={color} e={1.4} />
      <group ref={sweep} position={[0, 0.07, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.5, 12, 0, 0.9]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.2}
            transparent
            opacity={0.3}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
      <Cyl a={[0.014, 0.014, 0.5, 5]} p={[0.32, 0.25, -0.2]} c={METAL} />
      <mesh position={[0.32, 0.55, -0.2]}>
        <sphereGeometry args={[0.08, 8, 6]} />
        <meshStandardMaterial ref={lamp} color="#fff7d6" emissive="#fde68a" emissiveIntensity={2} flatShading />
      </mesh>
    </>
  );
}

function Tank({ color }: { color: string }) {
  const water = useRef<THREE.Mesh>(null);
  const alarm = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => {
    // il livello scende piano e poi si riempie di colpo
    const k = (clock.elapsedTime * 0.09) % 1;
    const level = k < 0.88 ? 1 - (k / 0.88) * 0.85 : 0.15 + ((k - 0.88) / 0.12) * 0.85;
    if (water.current) {
      water.current.scale.y = level;
      water.current.position.y = 0.12 + (0.62 * level) / 2;
    }
    if (alarm.current) {
      const low = level < 0.35;
      alarm.current.emissiveIntensity = low ? 1.5 + Math.sin(clock.elapsedTime * 10) * 1.5 : 0.05;
    }
  });
  return (
    <>
      <Cyl a={[0.32, 0.36, 0.12, 10]} p={[0, 0.06, 0]} c={METAL} />
      <mesh ref={water} position={[0, 0.43, 0]}>
        <cylinderGeometry args={[0.23, 0.23, 0.62, 12]} />
        <Mat c={color} e={0.7} />
      </mesh>
      <Cyl a={[0.27, 0.27, 0.66, 12]} p={[0, 0.45, 0]} c="#e0f2fe" o={0.2} />
      <Cyl a={[0.3, 0.3, 0.06, 10]} p={[0, 0.81, 0]} c={HULL} />
      <Cyl a={[0.03, 0.03, 0.8, 6]} p={[0.36, 0.4, 0]} c={METAL} />
      <Box s={[0.14, 0.03, 0.03]} p={[0.3, 0.8, 0]} c={METAL} />
      <mesh position={[0, 0.9, 0]}>
        <sphereGeometry args={[0.06, 8, 6]} />
        <meshStandardMaterial ref={alarm} color="#fecaca" emissive="#ef4444" emissiveIntensity={0.05} flatShading />
      </mesh>
    </>
  );
}

function Arcade({ color }: { color: string }) {
  const bumpers = useRef<THREE.Group>(null);
  const ball = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    bumpers.current?.children.forEach((b, i) => {
      const m = (b as THREE.Mesh).material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = Math.floor(t * 3 + i) % 3 === 0 ? 2.6 : 0.3;
    });
    if (ball.current) {
      ball.current.position.x = Math.sin(t * 2.3) * 0.13;
      ball.current.position.z = Math.sin(t * 3.1 + 1) * 0.24;
    }
  });
  return (
    <>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <Cyl key={`${x}${z}`} a={[0.02, 0.02, 0.4, 5]} p={[x * 0.19, 0.2, z * 0.3]} c={METAL} />
        )),
      )}
      <group position={[0, 0.46, 0]} rotation={[0.14, 0, 0]}>
        <Box s={[0.46, 0.12, 0.78]} p={[0, 0, 0]} c={DARK} />
        <Box s={[0.4, 0.01, 0.72]} p={[0, 0.065, 0]} c="#312e81" e={0.5} />
        <group ref={bumpers} position={[0, 0.09, -0.1]}>
          {[[-0.1, 0], [0.1, 0], [0, -0.15]].map(([x, z], i) => (
            <Cyl key={i} a={[0.04, 0.04, 0.05, 8]} p={[x, 0, z]} c={i === 2 ? '#fde68a' : color} e={1} />
          ))}
        </group>
        <mesh ref={ball} position={[0, 0.09, 0]}>
          <sphereGeometry args={[0.025, 8, 6]} />
          <Mat c="#ffffff" e={0.8} />
        </mesh>
        <Box s={[0.1, 0.012, 0.03]} p={[-0.07, 0.075, 0.3]} r={[0, 0.4, 0]} c={color} e={1.2} />
        <Box s={[0.1, 0.012, 0.03]} p={[0.07, 0.075, 0.3]} r={[0, -0.4, 0]} c={color} e={1.2} />
      </group>
      <Box s={[0.46, 0.36, 0.08]} p={[0, 0.78, -0.4]} c={DARK} />
      <Box s={[0.4, 0.28, 0.02]} p={[0, 0.78, -0.355]} c={color} e={1.1} />
    </>
  );
}

function Lander() {
  const gold = '#b08d57';
  return (
    <group rotation={[0.05, 0.4, 0.09]}>
      <Cyl a={[0.28, 0.32, 0.26, 8]} p={[0, 0.42, 0]} c={gold} />
      <Cyl a={[0.18, 0.24, 0.2, 8]} p={[0, 0.65, 0]} c={METAL} />
      <Box s={[0.12, 0.1, 0.02]} p={[0, 0.66, 0.2]} c={DARK} />
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        const x = Math.sin(a);
        const z = Math.cos(a);
        return (
          <group key={i}>
            <Cyl
              a={[0.016, 0.016, 0.52, 5]}
              p={[x * 0.36, 0.22, z * 0.36]}
              r={[z * 0.55, 0, -x * 0.55]}
              c={METAL}
            />
            <Cyl a={[0.07, 0.07, 0.025, 8]} p={[x * 0.48, 0.012, z * 0.48]} c={gold} />
          </group>
        );
      })}
      <Cyl a={[0.1, 0.05, 0.12, 8]} p={[0, 0.24, 0]} c={DARK} />
      <Cyl a={[0.008, 0.008, 0.3, 4]} p={[0.12, 0.88, 0]} r={[0, 0, -0.3]} c={METAL} />
    </group>
  );
}

const BUILD: Record<StructureKind, (color: string) => ReactNode> = {
  flag: () => <Flag />,
  kiosk: (c) => <Kiosk color={c} />,
  card: (c) => <Card color={c} />,
  rocket: (c) => <Rocket color={c} />,
  dish: (c) => <Dish color={c} />,
  observatory: (c) => <Observatory color={c} />,
  rover: (c) => <Rover color={c} />,
  aquadome: (c) => <Aquadome color={c} />,
  radar: (c) => <Radar color={c} />,
  tank: (c) => <Tank color={c} />,
  arcade: (c) => <Arcade color={c} />,
  lander: () => <Lander />,
};

const LABEL_HEIGHT: Record<StructureKind, number> = {
  flag: 1.4, kiosk: 1.3, card: 1.25, rocket: 1.45, dish: 1.5, observatory: 1.1,
  rover: 1.0, aquadome: 0.85, radar: 1.2, tank: 1.2, arcade: 1.25, lander: 1.15,
};

/** orientamento sulla superficie: Y lungo `up`, +Z verso `toward` */
export function surfaceQuaternion(up: THREE.Vector3, toward: THREE.Vector3) {
  const y = up.clone().normalize();
  const z = toward.clone().addScaledVector(y, -toward.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

const tmp = new THREE.Vector3();
const tmpN = new THREE.Vector3();

function Structure({
  project,
  active,
  onSelect,
}: {
  project: Project;
  active: boolean;
  onSelect: (id: string) => void;
}) {
  const { camera } = useThree();
  const group = useRef<THREE.Group>(null);
  const label = useRef<HTMLButtonElement>(null);
  const beacon = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);

  const place = useMemo(() => {
    const site = siteById(project.id)!;
    return {
      position: surface(site.dir),
      quaternion: surfaceQuaternion(site.dir, site.pad),
      padPosition: surface(site.pad),
      padQuaternion: surfaceQuaternion(site.pad, site.dir),
    };
  }, [project.id]);

  useLayoutEffect(() => {
    group.current?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const m = mesh.material as THREE.MeshStandardMaterial;
      mesh.castShadow = !m.transparent;
      mesh.receiveShadow = !m.transparent;
    });
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (beacon.current) {
      beacon.current.position.y = 0.42 + Math.sin(t * 2 + place.position.x) * 0.06;
      beacon.current.rotation.y = t * 1.4;
    }
    if (ring.current) {
      const s = 1 + Math.sin(t * 2.5 + place.position.z) * 0.08;
      ring.current.scale.set(s, s, 1);
    }
    // l'etichetta sparisce quando la struttura finisce oltre l'orizzonte
    if (group.current && label.current) {
      group.current.getWorldPosition(tmp);
      tmpN.copy(tmp).normalize();
      const facing = tmpN.dot(camera.position.clone().sub(tmp));
      const visible = facing > 0;
      label.current.style.opacity = visible ? '1' : '0';
      label.current.style.pointerEvents = visible ? 'auto' : 'none';
    }
  });

  const select = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 6) return; // era un trascinamento della camera
    onSelect(project.id);
  };

  return (
    <>
      <group
        ref={group}
        position={place.position}
        quaternion={place.quaternion}
        onClick={select}
      >
        {BUILD[project.kind](project.color)}
        <Html
          position={[0, LABEL_HEIGHT[project.kind], 0]}
          center
          zIndexRange={[5, 0]}
        >
          <button
            type="button"
            ref={label}
            className={`moon-label ${active ? 'active' : ''}`}
            style={{ ['--c' as string]: project.color }}
            onClick={() => onSelect(project.id)}
          >
            {project.label}
          </button>
        </Html>
      </group>

      {/* piazzola: anello luminoso + segnalino che galleggia */}
      <group position={place.padPosition} quaternion={place.padQuaternion}>
        <mesh ref={ring} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.36, 0.43, 32]} />
          <meshBasicMaterial color={project.color} transparent opacity={0.9} toneMapped={false} />
        </mesh>
        <mesh ref={beacon} position={[0, 0.42, 0]} scale={active ? 0.001 : 1}>
          <octahedronGeometry args={[0.07, 0]} />
          <meshBasicMaterial color={project.color} toneMapped={false} />
        </mesh>
      </group>
    </>
  );
}

function Rocks() {
  const rocks = useMemo(
    () =>
      world.rocks.map((k, i) => ({
        id: i,
        position: surface(k.dir),
        quaternion: surfaceQuaternion(k.dir, stepToward(k.dir, world.spawn, 1)),
        spin: k.spin,
        size: k.size,
      })),
    [],
  );
  return (
    <>
      {rocks.map((r) => (
        <group key={r.id} position={r.position} quaternion={r.quaternion}>
          <mesh
            position={[0, r.size * 0.55, 0]}
            rotation={[r.spin, r.spin * 1.7, 0]}
            scale={[1.15, 0.85, 1]}
            castShadow
            receiveShadow
          >
            <dodecahedronGeometry args={[r.size, 0]} />
            <meshStandardMaterial color="#6b6685" flatShading roughness={1} />
          </mesh>
          <mesh
            position={[r.size * 0.9, r.size * 0.2, r.size * 0.3]}
            rotation={[r.spin * 2, r.spin, 0]}
            castShadow
          >
            <dodecahedronGeometry args={[r.size * 0.38, 0]} />
            <meshStandardMaterial color="#5a5573" flatShading roughness={1} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export default function Structures({
  activeId,
  onSelect,
}: {
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      {projects.map((p) => (
        <Structure key={p.id} project={p} active={activeId === p.id} onSelect={onSelect} />
      ))}
      <Rocks />
    </>
  );
}
