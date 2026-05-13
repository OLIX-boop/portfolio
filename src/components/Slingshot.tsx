import { useRef, useState, useMemo } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const MODEL_URL = `${import.meta.env.BASE_URL}models/little_astronaut.glb`;
useGLTF.preload(MODEL_URL);

// ── Layout della fionda (world units, dentro il canvas mini) ──────────────
// La fionda è ruotata Z=135° così "punta" verso il centro dello schermo (il
// mini-canvas vive in alto a destra). L'utente per tendere la gomma tira in
// alto-destra (verso il bordo dello schermo) → il lancio parte in basso-
// sinistra e l'astronauta attraversa la scena passando dietro ai pianeti.
const SLING_ANGLE = (3 * Math.PI) / 4;
const ROT_Z = new THREE.Matrix4().makeRotationZ(SLING_ANGLE);
const rotateXY = (x: number, y: number) =>
  new THREE.Vector3(x, y, 0).applyMatrix4(ROT_Z);

const FORK_LEFT = rotateXY(-0.42, 0.32);
const FORK_RIGHT = rotateXY(0.42, 0.32);
const POUCH_REST = rotateXY(0, 0.42);

// limiti del drag in pixel relativi al centro del canvas (180px → r 65 ok)
const MAX_STRETCH_PX = 62;
const MIN_LAUNCH_PX = 8;
// fattore velocità: la velocity in pixel/s della scena principale =
// stretchPx × LAUNCH_FACTOR. 65px × 14 ≈ 900 px/s → mezza traversata 1s ca.
const LAUNCH_FACTOR = 14;

// ───────────────────────────────────────────────────────────────────────────
// Scena interna al canvas piccolo
// ───────────────────────────────────────────────────────────────────────────
interface SceneProps {
  dragRef: React.MutableRefObject<{ x: number; y: number } | null>;
  astronautVisibleRef: React.MutableRefObject<boolean>;
  respawnAtRef: React.MutableRefObject<number>;
}

function SlingshotScene({
  dragRef,
  astronautVisibleRef,
  respawnAtRef,
}: SceneProps) {
  const { camera, size } = useThree();
  const pouchRef = useRef<THREE.Group>(null);
  const astronautRef = useRef<THREE.Group>(null);
  const bandLRef = useRef<THREE.Mesh>(null);
  const bandRRef = useRef<THREE.Mesh>(null);

  const { scene: gltf } = useGLTF(MODEL_URL);
  // istanza dedicata: usiamo lo stesso modello del centro ma scala piccola
  const cloned = useMemo(() => gltf.clone(true) as THREE.Group, [gltf]);

  useFrame((state, delta) => {
    // respawn dopo il lancio
    const now = performance.now();
    if (!astronautVisibleRef.current && now > respawnAtRef.current) {
      astronautVisibleRef.current = true;
    }

    // target del pouch: rest, oppure trascinato dal cursore
    const target = POUCH_REST.clone();
    if (dragRef.current) {
      const persp = camera as THREE.PerspectiveCamera;
      const fovRad = (persp.fov * Math.PI) / 180;
      const worldHeight = 2 * Math.tan(fovRad / 2) * Math.abs(camera.position.z);
      const worldPerPx = worldHeight / size.height;
      target.x += dragRef.current.x * worldPerPx;
      target.y -= dragRef.current.y * worldPerPx;
    }

    if (pouchRef.current) {
      // lerp veloce quando dragga (gomma "ferma" sotto al dito), più lento
      // al rilascio per la snap-back leggermente elastica
      const k = dragRef.current ? 0.45 : 0.22;
      pouchRef.current.position.lerp(target, k);
    }

    if (astronautRef.current) {
      astronautRef.current.visible = astronautVisibleRef.current;
      // rotazione "seduto pronto al lancio": leggera per dare vita
      astronautRef.current.rotation.y += delta * 0.6;
      astronautRef.current.rotation.x =
        Math.sin(state.clock.elapsedTime * 0.9) * 0.08;
    }

    // ── elastici: cilindro dal fork al pouch ─────────────────────────────
    if (pouchRef.current) {
      const pouchPos = pouchRef.current.position;
      updateBand(bandLRef.current, FORK_LEFT, pouchPos);
      updateBand(bandRRef.current, FORK_RIGHT, pouchPos);
    }
  });

  return (
    <group>
      {/* ── frame della fionda: tutto ruotato Z=SLING_ANGLE ──────────── */}
      <group rotation={[0, 0, SLING_ANGLE]}>
        {/* base / piedistallo */}
        <mesh position={[0, -0.78, 0]} rotation={[0.12, 0, 0]}>
          <sphereGeometry
            args={[0.55, 24, 18, 0, Math.PI * 2, 0, Math.PI / 2.1]}
          />
          <meshStandardMaterial
            color="#3b1f6b"
            emissive="#4c1d95"
            emissiveIntensity={0.35}
            roughness={0.7}
            flatShading
          />
        </mesh>

        {/* tronco centrale */}
        <mesh position={[0, -0.18, 0]}>
          <cylinderGeometry args={[0.08, 0.11, 1.0, 18]} />
          <meshStandardMaterial
            color="#7c3aed"
            emissive="#5b21b6"
            emissiveIntensity={0.4}
            roughness={0.45}
            metalness={0.25}
          />
        </mesh>

        {/* forcella sinistra */}
        <mesh position={[-0.21, 0.16, 0]} rotation={[0, 0, Math.PI / 4.2]}>
          <cylinderGeometry args={[0.065, 0.08, 0.55, 16]} />
          <meshStandardMaterial
            color="#7c3aed"
            emissive="#5b21b6"
            emissiveIntensity={0.4}
            roughness={0.45}
            metalness={0.25}
          />
        </mesh>
        {/* forcella destra */}
        <mesh position={[0.21, 0.16, 0]} rotation={[0, 0, -Math.PI / 4.2]}>
          <cylinderGeometry args={[0.065, 0.08, 0.55, 16]} />
          <meshStandardMaterial
            color="#7c3aed"
            emissive="#5b21b6"
            emissiveIntensity={0.4}
            roughness={0.45}
            metalness={0.25}
          />
        </mesh>

        {/* anchor lucidi alle punte della forcella (posizionati in coords
            locali pre-rotazione, sono dentro al group ruotato) */}
        <mesh position={[-0.42, 0.32, 0]}>
          <sphereGeometry args={[0.075, 18, 18]} />
          <meshStandardMaterial
            color="#a78bfa"
            emissive="#a78bfa"
            emissiveIntensity={0.85}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.42, 0.32, 0]}>
          <sphereGeometry args={[0.075, 18, 18]} />
          <meshStandardMaterial
            color="#a78bfa"
            emissive="#a78bfa"
            emissiveIntensity={0.85}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* ── elastici e pouch: in world coords, già ruotati nei constants ── */}
      <mesh ref={bandLRef}>
        <cylinderGeometry args={[0.022, 0.022, 1, 8]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#fbbf24"
          emissiveIntensity={0.7}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={bandRRef}>
        <cylinderGeometry args={[0.022, 0.022, 1, 8]} />
        <meshStandardMaterial
          color="#fbbf24"
          emissive="#fbbf24"
          emissiveIntensity={0.7}
          toneMapped={false}
        />
      </mesh>

      <group ref={pouchRef} position={POUCH_REST.toArray()}>
        <mesh position={[0, -0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.08, 0.14, 18]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={0.5}
            side={THREE.DoubleSide}
            toneMapped={false}
          />
        </mesh>
        {/* l'astronauta resta dritto (non ruota con la fionda): pivot al
            centro del modello e leggera idle anim su Y/X */}
        <group ref={astronautRef} scale={0.55} position={[0, -0.04, 0]}>
          <primitive object={cloned} />
        </group>
      </group>
    </group>
  );
}

// orienta un cilindro unitario (asse Y) lungo il vettore from→to e lo scala
// alla loro distanza
function updateBand(
  mesh: THREE.Mesh | null,
  from: THREE.Vector3,
  to: THREE.Vector3,
) {
  if (!mesh) return;
  const dir = to.clone().sub(from);
  const length = dir.length();
  if (length < 1e-4) {
    mesh.visible = false;
    return;
  }
  mesh.visible = true;
  const mid = from.clone().lerp(to, 0.5);
  mesh.position.copy(mid);
  mesh.scale.set(1, length, 1);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize(),
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Wrapper esterno: stessa posizione DOM del MiniPlanet (cerchio viola top-right)
// ───────────────────────────────────────────────────────────────────────────
export default function Slingshot() {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const astronautVisibleRef = useRef(true);
  const respawnAtRef = useRef(0);
  const [launchCount, setLaunchCount] = useState(0);
  const [aiming, setAiming] = useState(false);

  const capStretch = (p: { x: number; y: number }) => {
    const len = Math.hypot(p.x, p.y);
    if (len <= MAX_STRETCH_PX) return p;
    return {
      x: (p.x / len) * MAX_STRETCH_PX,
      y: (p.y / len) * MAX_STRETCH_PX,
    };
  };

  const cursorOffset = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return capStretch({
      x: e.clientX - rect.left - rect.width / 2,
      y: e.clientY - rect.top - rect.height / 2,
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!astronautVisibleRef.current) return; // non c'è ancora un'astronauta da lanciare
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // setPointerCapture può fallire su synthetic events / edge browser cases
    }
    dragRef.current = cursorOffset(e);
    setAiming(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current === null) return;
    dragRef.current = cursorOffset(e);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // idem: ignora se non c'era capture attiva
    }
    const stretch = dragRef.current;
    dragRef.current = null;
    setAiming(false);
    if (!stretch) return;

    const len = Math.hypot(stretch.x, stretch.y);
    if (len < MIN_LAUNCH_PX) return;

    const rect = canvasContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    // origine in pixel di schermo: il pouch sta esattamente sotto al cursore
    // (è ciò che il giocatore vede al momento del rilascio)
    const originScreen = {
      x: rect.left + rect.width / 2 + stretch.x,
      y: rect.top + rect.height / 2 + stretch.y,
    };
    // velocità: direzione opposta allo stretch, modulo proporzionale al stretch
    const velocityScreen = {
      x: -stretch.x * LAUNCH_FACTOR,
      y: -stretch.y * LAUNCH_FACTOR,
    };
    window.dispatchEvent(
      new CustomEvent('astronaut:launch', {
        detail: { originScreen, velocityScreen },
      }),
    );
    // chime "magic" già definito nell'AudioToggle per il pickup → riusabile
    window.dispatchEvent(new CustomEvent('star:collected'));
    setLaunchCount((c) => c + 1);

    // nascondi l'astronauta nel pouch per un attimo, poi respawn
    astronautVisibleRef.current = false;
    respawnAtRef.current = performance.now() + 750;
  };

  return (
    <div className="mini-planet">
      <div
        ref={canvasContainerRef}
        className={`mini-planet-canvas ${aiming ? 'aiming' : ''}`}
        aria-label="Slingshot · trascina e rilascia per lanciare l'astronauta"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <Canvas
          camera={{ position: [0, 0.05, 2.6], fov: 42 }}
          gl={{ antialias: true, alpha: true }}
          dpr={[1, 2]}
        >
          <ambientLight intensity={0.45} />
          <pointLight position={[1.8, 2, 2]} intensity={1.6} color="#a78bfa" />
          <pointLight position={[-1.6, 1, -1.5]} intensity={0.8} color="#ec4899" />
          <pointLight position={[0, 1, 2]} intensity={0.7} color="#fbbf24" />
          <SlingshotScene
            dragRef={dragRef}
            astronautVisibleRef={astronautVisibleRef}
            respawnAtRef={respawnAtRef}
          />
        </Canvas>
      </div>

      <div className="mini-planet-meta">
        <span className="mini-planet-star">★</span>
        <span className="mini-planet-score">
          {launchCount.toString().padStart(3, '0')}
        </span>
        <span className="mini-planet-title">
          {aiming ? 'TAKE · AIM' : 'SLING · SHOT'}
        </span>
      </div>
    </div>
  );
}
