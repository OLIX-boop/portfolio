import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

const MODEL_URL = `${import.meta.env.BASE_URL}models/little_astronaut.glb`;
useGLTF.preload(MODEL_URL);

interface LaunchDetail {
  originScreen: { x: number; y: number };
  velocityScreen: { x: number; y: number };
}

interface Projectile {
  id: number;
  origin: [number, number, number];
  velocity: THREE.Vector3;
  angularVel: THREE.Vector3;
  spawnedAt: number;
}

const PROJECTILE_SCALE = 0.22;
const MAX_PROJECTILES = 6;
// SPAWN_Z davanti al blob principale (icosaedro di raggio ~1.3 con shader
// che lo espande visivamente fino a ~1.8). z=1.9 → sempre davanti al blob,
// così l'astronauta è ben visibile anche quando attraversa il centro
// dello schermo. Z_DRIFT lento porta gradualmente l'astronauta dietro
// alcuni pianeti che orbitano fra z=-3.4 e +3.4.
const SPAWN_Z = 1.9;
const Z_DRIFT = -0.18;
const TTL_MS = 12000;
const VELOCITY_DECAY_PER_SEC = 0.82; // 18%/s di smorzamento → drift lungo

interface Props {
  isWarping: boolean;
}

export default function FlyingAstronauts({ isWarping }: Props) {
  const { camera, size } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const [projectiles, setProjectiles] = useState<Projectile[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const handleLaunch = (e: Event) => {
      const detail = (e as CustomEvent<LaunchDetail>).detail;
      if (!detail) return;

      // screen → world al piano z = SPAWN_Z
      const ndcX = (detail.originScreen.x / size.width) * 2 - 1;
      const ndcY = -((detail.originScreen.y / size.height) * 2 - 1);
      const near = new THREE.Vector3(ndcX, ndcY, -1).unproject(camera);
      const dir = near.sub(camera.position).normalize();
      const t = (SPAWN_Z - camera.position.z) / dir.z;
      const worldOrigin = camera.position.clone().add(dir.multiplyScalar(t));

      // velocità schermo → mondo, al piano di spawn
      const persp = camera as THREE.PerspectiveCamera;
      const distToPlane = Math.abs(camera.position.z - SPAWN_Z);
      const fovRad = (persp.fov * Math.PI) / 180;
      const worldHeight = 2 * Math.tan(fovRad / 2) * distToPlane;
      const worldPerPx = worldHeight / size.height;
      const velocity = new THREE.Vector3(
        detail.velocityScreen.x * worldPerPx,
        -detail.velocityScreen.y * worldPerPx,
        Z_DRIFT,
      );

      const projectile: Projectile = {
        id: nextId.current++,
        origin: [worldOrigin.x, worldOrigin.y, worldOrigin.z],
        velocity,
        angularVel: new THREE.Vector3(
          (Math.random() - 0.5) * 5,
          (Math.random() - 0.5) * 5,
          (Math.random() - 0.5) * 5,
        ),
        spawnedAt: performance.now(),
      };
      setProjectiles((prev) => {
        const next = [...prev, projectile];
        return next.length > MAX_PROJECTILES
          ? next.slice(-MAX_PROJECTILES)
          : next;
      });
    };

    window.addEventListener('astronaut:launch', handleLaunch);
    return () => window.removeEventListener('astronaut:launch', handleLaunch);
  }, [camera, size]);

  useFrame(() => {
    if (!groupRef.current) return;
    const targetScale = isWarping ? 0.001 : 1;
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      0.18,
    );
    groupRef.current.visible = groupRef.current.scale.x > 0.02;
  });

  // GC periodico: rimuovi proiettili oltre il TTL anche se non sono usciti
  // dallo schermo (paracadute, di norma è il check off-screen che li rimuove)
  useEffect(() => {
    const id = setInterval(() => {
      const now = performance.now();
      setProjectiles((prev) => prev.filter((p) => now - p.spawnedAt < TTL_MS));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <group ref={groupRef}>
      {projectiles.map((p) => (
        <FlyingAstronaut
          key={p.id}
          projectile={p}
          onExpire={() => {
            setProjectiles((prev) => prev.filter((x) => x.id !== p.id));
          }}
        />
      ))}
    </group>
  );
}

interface AstronautProps {
  projectile: Projectile;
  onExpire: () => void;
}

function FlyingAstronaut({ projectile, onExpire }: AstronautProps) {
  const { scene: gltfScene } = useGLTF(MODEL_URL);
  // clone dedicato + bbox center per pivot al centro del corpo
  const { cloned, center } = useMemo(() => {
    const c = gltfScene.clone(true) as THREE.Group;
    const b = new THREE.Box3().setFromObject(c);
    const ctr = new THREE.Vector3();
    b.getCenter(ctr);
    return { cloned: c, center: ctr };
  }, [gltfScene]);

  const groupRef = useRef<THREE.Group>(null);
  const expiredRef = useRef(false);

  useFrame((_, delta) => {
    if (!groupRef.current || expiredRef.current) return;

    groupRef.current.position.x += projectile.velocity.x * delta;
    groupRef.current.position.y += projectile.velocity.y * delta;
    groupRef.current.position.z += projectile.velocity.z * delta;
    projectile.velocity.x *= Math.pow(VELOCITY_DECAY_PER_SEC, delta);
    projectile.velocity.y *= Math.pow(VELOCITY_DECAY_PER_SEC, delta);

    // tumble: rotazione casuale che decade come l'astronauta centrale
    groupRef.current.rotation.x += projectile.angularVel.x * delta;
    groupRef.current.rotation.y += projectile.angularVel.y * delta;
    groupRef.current.rotation.z += projectile.angularVel.z * delta;
    projectile.angularVel.multiplyScalar(Math.pow(0.85, delta));

    const pos = groupRef.current.position;
    if (Math.abs(pos.x) > 14 || Math.abs(pos.y) > 10 || pos.z < -8) {
      expiredRef.current = true;
      onExpire();
    }
  });

  return (
    <group
      ref={groupRef}
      position={projectile.origin}
      scale={PROJECTILE_SCALE}
    >
      <group position={[center.x, center.y, center.z]}>
        <primitive
          object={cloned}
          position={[-center.x, -center.y, -center.z]}
        />
      </group>
      {/* luce locale: il modello sarebbe quasi nero coi soli pointLight della
          scena principale (troppo lontani / decay). Una luce sola tiene il
          costo basso anche con più proiettili in volo. */}
      <pointLight
        position={[1.2, 1.5, 1.5]}
        intensity={3.5}
        distance={6}
        decay={1.2}
        color="#ffffff"
      />
    </group>
  );
}
