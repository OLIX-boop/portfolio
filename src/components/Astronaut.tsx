import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const MODEL_URL = `${import.meta.env.BASE_URL}models/little_astronaut.glb`;
useGLTF.preload(MODEL_URL);

interface Props {
  reducedMotion?: boolean;
  isWarping?: boolean;
  /** angolo cumulativo dell'anello mini-pianeti: i suoi delta diventano
   *  impulsi random di rotazione → astronauta che va "alla deriva" */
  rotation?: number;
}

// Astronauta GLB seduto sul polo. Due layer di trasformazione:
//  · groupRef (esterno): position + bobbing-seduto + scale/warp fade
//  · driftRef (interno): accumula angular velocity casuale agli impulsi
//    della rotella, decade esponenzialmente
// Le luci dedicate stanno fuori dal driftRef così non ruotano con lui.
export default function Astronaut({
  reducedMotion = false,
  isWarping = false,
  rotation = 0,
}: Props) {
  const groupRef = useRef<THREE.Group>(null);
  const driftRef = useRef<THREE.Group>(null);
  const driftVel = useRef(new THREE.Vector3(0, 0, 0));
  const prevRotation = useRef(rotation);

  const { scene } = useGLTF(MODEL_URL);
  // clone the scene and compute its bounding-box center so we can
  // position a rotation pivot at the mesh center while keeping the
  // mesh base aligned with the parent's BASE_Y.
  const { cloned, center } = useMemo(() => {
    const clonedScene = scene.clone(true) as THREE.Group;
    const bbox = new THREE.Box3().setFromObject(clonedScene);
    const c = new THREE.Vector3();
    bbox.getCenter(c);
    return { cloned: clonedScene, center: c };
  }, [scene]);

  useFrame((_state, delta) => {
    if (!groupRef.current) return;

    // posizione e orientamento del padre FISSI: niente up/down, niente sway.
    // Tutta la rotazione vive nel driftRef sotto.
    groupRef.current.position.y = BASE_Y;
    groupRef.current.rotation.set(0, 0, 0);

    if (driftRef.current && !reducedMotion) {
      // ── impulse dallo scroll: pitch / yaw / roll random ────────────────
      // ogni tick di rotella ci aggiunge un kick casuale sui tre assi locali
      // → quando giri i pianeti, l'astronauta perde controllo
      const scrollDelta = rotation - prevRotation.current;
      if (Math.abs(scrollDelta) > 0.001) {
        const k = 7;
        driftVel.current.x += (Math.random() - 0.5) * scrollDelta * k;
        driftVel.current.y += (Math.random() - 0.5) * scrollDelta * k;
        driftVel.current.z += (Math.random() - 0.5) * scrollDelta * k;
        driftVel.current.clampLength(0, 6);
      }

      // applica la velocity angolare alle 3 rotazioni (pitch X, yaw Y, roll Z)
      driftRef.current.rotation.x += driftVel.current.x * delta;
      driftRef.current.rotation.y += driftVel.current.y * delta;
      driftRef.current.rotation.z += driftVel.current.z * delta;

      // drag morbido nello spazio: 0.65^delta → ~65%/s
      // → dopo l'ultimo scroll continua a roteare per ~4-5 s prima di fermarsi
      driftVel.current.multiplyScalar(Math.pow(0.65, delta));
    }
    prevRotation.current = rotation;

    // fade-out warp
    const targetScale = isWarping ? 0.001 : BASE_SCALE;
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      0.18,
    );
    groupRef.current.visible = groupRef.current.scale.x > 0.005;
  });

  return (
    <group ref={groupRef} position={[0, BASE_Y, 0]} scale={BASE_SCALE}>
      {/* sub-group per la deriva rotativa (disaccoppiata dal bobbing del padre) */}
      {/* pivot the drift around the mesh center while keeping the mesh
          positioned so its base remains at the parent's origin (BASE_Y) */}
      <group ref={driftRef} position={[center.x, center.y, center.z]}>
        <primitive object={cloned} position={[-center.x, -center.y, -center.z]} />
      </group>

      {/* key light frontale-destra */}
      <pointLight
        position={[0.6, 1.4, 1.5]}
        intensity={6}
        distance={4}
        decay={1.5}
        color="#ffffff"
      />
      {/* fill light viola da dietro-sinistra-basso */}
      <pointLight
        position={[-1.2, 0.6, -1.0]}
        intensity={2.5}
        distance={3.5}
        decay={1.6}
        color="#a78bfa"
      />
    </group>
  );
}

const BASE_SCALE = 0.4;
// 1.28 → appoggiato sulla calotta del pianeta (raggio nominale 1.3)
const BASE_Y = 1.28;
