import { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  ABSTRACT_VERTEX_SHADER,
  ABSTRACT_FRAGMENT_SHADER,
} from '../shaders/abstractShader';

interface Props {
  spin: number;
  reducedMotion?: boolean;
  colors?: { a: string; b: string; c: string };
}

export default function AestheticSphere({
  spin,
  reducedMotion = false,
  colors,
}: Props) {
  const meshRef = useRef<THREE.Mesh>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0.35 },
      uSpin: { value: 0 },
      uColorA: { value: new THREE.Color(colors?.a ?? '#a78bfa') },
      uColorB: { value: new THREE.Color(colors?.b ?? '#ec4899') },
      uColorC: { value: new THREE.Color(colors?.c ?? '#22d3ee') },
    }),
    [],
  );

  useEffect(() => {
    if (!materialRef.current || !colors) return;
    materialRef.current.uniforms.uColorA.value.set(colors.a);
    materialRef.current.uniforms.uColorB.value.set(colors.b);
    materialRef.current.uniforms.uColorC.value.set(colors.c);
  }, [colors]);

  useFrame((state, delta) => {
    if (!materialRef.current || !meshRef.current) return;
    const scale = reducedMotion ? 0.18 : 1;

    materialRef.current.uniforms.uTime.value += delta * scale;
    const target = spin * 0.6;
    materialRef.current.uniforms.uSpin.value +=
      (target - materialRef.current.uniforms.uSpin.value) * 0.08;

    meshRef.current.rotation.y += delta * 0.05 * scale;
    meshRef.current.rotation.x =
      Math.sin(state.clock.elapsedTime * 0.2 * scale) *
      (reducedMotion ? 0.03 : 0.1);
  });

  return (
    <mesh ref={meshRef}>
      <icosahedronGeometry args={[1.3, 64]} />
      <shaderMaterial
        ref={materialRef}
        uniforms={uniforms}
        vertexShader={ABSTRACT_VERTEX_SHADER}
        fragmentShader={ABSTRACT_FRAGMENT_SHADER}
      />
    </mesh>
  );
}
