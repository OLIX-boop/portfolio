import { useRef, useMemo, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text, Html } from '@react-three/drei';
import * as THREE from 'three';
import {
  ABSTRACT_VERTEX_SHADER,
  ABSTRACT_FRAGMENT_SHADER,
} from '../shaders/abstractShader';
import type { PortfolioLink } from '../data/links';

interface Props {
  links: PortfolioLink[];
  rotation: number;
  onFocusChange: (index: number) => void;
  focusedIndex: number;
  onWarpTo: (index: number) => void;
  isWarping: boolean;
}

const ORBIT_RADIUS = 3.4;
// la geometry resta di raggio 1.3 (come la sfera principale) → il pattern
// di noise dello shader è identico al main. Il mesh viene poi scalato a
// MINI_SCALE → visivamente piccolo, ma "respira" come la sfera grande.
const MAIN_RADIUS = 1.3;
const MINI_SCALE = 0.2;

export default function OrbitingCubes({
  links,
  rotation,
  onFocusChange,
  focusedIndex,
  onWarpTo,
  isWarping,
}: Props) {
  const groupRef = useRef<THREE.Group>(null);
  const currentRotationRef = useRef(0);

  const angleStep = (Math.PI * 2) / links.length;

  useFrame(() => {
    if (!groupRef.current) return;
    currentRotationRef.current += (rotation - currentRotationRef.current) * 0.1;
    groupRef.current.rotation.y = currentRotationRef.current;

    const targetScale = isWarping ? 0.001 : 1;
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      0.18,
    );
    groupRef.current.visible = groupRef.current.scale.x > 0.02;

    if (!isWarping) {
      const normalized =
        ((-currentRotationRef.current / angleStep) % links.length +
          links.length) %
        links.length;
      const newIndex = Math.round(normalized) % links.length;
      if (newIndex !== focusedIndex) onFocusChange(newIndex);
    }
  });

  return (
    <group ref={groupRef}>
      {links.map((link, i) => {
        const angle = i * angleStep;
        const x = Math.sin(angle) * ORBIT_RADIUS;
        const z = Math.cos(angle) * ORBIT_RADIUS;
        return (
          <ShapeNode
            key={link.id}
            link={link}
            seed={i * 2.31}
            position={[x, 0, z]}
            lookAtAngle={angle}
            isFocused={i === focusedIndex}
            isWarping={isWarping}
            onActivate={() => onWarpTo(i)}
          />
        );
      })}
    </group>
  );
}

interface ShapeNodeProps {
  link: PortfolioLink;
  seed: number;
  position: [number, number, number];
  lookAtAngle: number;
  isFocused: boolean;
  isWarping: boolean;
  onActivate: () => void;
}

// Deriva 3 colori per il gradient shader a partire dal singolo link.color:
// stesso hue per A, +8% di hue per B, -15% per C, con luminance progressiva.
// Risultato: una palette iridescente coerente per pianeta, ma sempre figlia
// del color di marca del link.
function deriveColors(hex: string) {
  const base = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  return {
    a: base.clone(),
    b: new THREE.Color().setHSL(
      (hsl.h + 0.08) % 1,
      Math.min(1, hsl.s + 0.05),
      Math.min(1, hsl.l + 0.12),
    ),
    c: new THREE.Color().setHSL(
      (hsl.h + 1 - 0.15) % 1,
      Math.max(0, hsl.s - 0.1),
      Math.min(1, hsl.l + 0.22),
    ),
  };
}

function ShapeNode({
  link,
  seed,
  position,
  lookAtAngle,
  isFocused,
  isWarping,
  onActivate,
}: ShapeNodeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const [hovered, setHovered] = useState(false);

  const colors = useMemo(() => deriveColors(link.color), [link.color]);

  const uniforms = useMemo(
    () => ({
      // tempo iniziale sfasato per pianeta: niente animazione in sincrono
      uTime: { value: seed * 2.7 },
      uIntensity: { value: 0.35 },
      uSpin: { value: 0 },
      uColorA: { value: colors.a.clone() },
      uColorB: { value: colors.b.clone() },
      uColorC: { value: colors.c.clone() },
    }),
    [],
  );

  useEffect(() => {
    if (!materialRef.current) return;
    materialRef.current.uniforms.uColorA.value.copy(colors.a);
    materialRef.current.uniforms.uColorB.value.copy(colors.b);
    materialRef.current.uniforms.uColorC.value.copy(colors.c);
  }, [colors]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // floating verticale
    groupRef.current.position.y =
      Math.sin(state.clock.elapsedTime * 1.2 + position[0]) * 0.15;

    // scala su hover / focus (oltre alla MINI_SCALE applicata al mesh)
    const targetScale = hovered ? 1.25 : isFocused ? 1.15 : 1.0;
    groupRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      0.12,
    );

    // rotazione passiva (stessa filosofia della sfera principale, più rapida
    // perché su scala piccola è meno percepibile)
    if (meshRef.current) {
      const spinSpeed = hovered ? 0.45 : isFocused ? 0.3 : 0.15;
      meshRef.current.rotation.y += delta * spinSpeed;
      meshRef.current.rotation.x =
        Math.sin(state.clock.elapsedTime * 0.25 + seed) * 0.12;
    }

    // shader uTime + uIntensity reattiva (più "viva" su focus/hover)
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value += delta;
      const targetIntensity = isFocused ? 0.45 : hovered ? 0.4 : 0.32;
      const cur = materialRef.current.uniforms.uIntensity.value;
      materialRef.current.uniforms.uIntensity.value =
        cur + (targetIntensity - cur) * 0.1;
    }
  });

  const handleClick = (e: any) => {
    e.stopPropagation();
    onActivate();
  };

  return (
    <group ref={groupRef} position={position} rotation={[0, lookAtAngle, 0]}>
      {/* la mesh è scalata; la geometry resta a R=1.3 come il main → il
          noise shader vede esattamente lo stesso range di posizioni */}
      <mesh
        ref={meshRef}
        scale={MINI_SCALE}
        onClick={handleClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
      >
        <icosahedronGeometry args={[MAIN_RADIUS, 32]} />
        <shaderMaterial
          ref={materialRef}
          uniforms={uniforms}
          vertexShader={ABSTRACT_VERTEX_SHADER}
          fragmentShader={ABSTRACT_FRAGMENT_SHADER}
        />
      </mesh>

      {/* tooltip al hover (skip in warp) */}
      {!isWarping && (
        <Html
          position={[0, MAIN_RADIUS * MINI_SCALE * 1.7, 0]}
          center
          distanceFactor={7}
          zIndexRange={[100, 0]}
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          <div
            className={`cube-tooltip ${hovered ? 'visible' : ''}`}
            style={{ borderColor: hovered ? link.color : 'transparent' }}
          >
            <strong style={{ color: link.color }}>{link.label}</strong>
            <span>{link.description}</span>
          </div>
        </Html>
      )}

      {/* label sotto */}
      <Text
        position={[0, -MAIN_RADIUS * MINI_SCALE * 1.5, 0]}
        fontSize={0.11}
        color={isFocused ? '#ffffff' : '#c4b5fd'}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.005}
        outlineColor="#0a0118"
        letterSpacing={0.1}
      >
        {link.label}
      </Text>

      {/* anello-piedistallo in focus */}
      {isFocused && (
        <mesh
          rotation={[Math.PI / 2, 0, 0]}
          position={[0, -MAIN_RADIUS * MINI_SCALE * 1.1, 0]}
          raycast={() => null}
        >
          <ringGeometry
            args={[
              MAIN_RADIUS * MINI_SCALE * 0.85,
              MAIN_RADIUS * MINI_SCALE * 1.0,
              32,
            ]}
          />
          <meshBasicMaterial
            color={link.color}
            transparent
            opacity={0.6}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}
