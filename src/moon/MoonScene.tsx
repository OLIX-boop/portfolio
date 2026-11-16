import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { REST, buildAstronaut } from './astronaut';
import type { Pose } from './astronaut';
import {
  CRATER_FLOOR, CRATER_RIM, R, STRIDE, avoidObstacles, height, nearestSite, siteById, stepToward, surface, surfaceColor, world,
} from './world';
import Structures from './Structures';

const MODEL_URL = `${import.meta.env.BASE_URL}models/little_astronaut.glb`;
useGLTF.preload(MODEL_URL);

export type MoonStatus = { nearest: string | null; hops: number };

interface Props {
  /** richiesta di viaggio verso un progetto (dall'indice o da un'etichetta) */
  travel: { id: string; n: number } | null;
  activeId: string | null;
  /** true quando un pannello ha il focus: la tastiera non muove l'astronauta */
  locked: boolean;
  reducedMotion: boolean;
  accent: string;
  /** arrivato davanti a un progetto (id) oppure ripartito (null) */
  onArrive: (id: string | null) => void;
  onStatus: (status: MoonStatus) => void;
}

// ── parametri del salto ─────────────────────────────────────────────────
const ASTRO_HEIGHT = 0.82;
const HOP_TIME = 0.74; // secondi in aria: lento, da gravità lunare
const HOP_TIME_FAST = 0.56; // nei tragitti lunghi accelera un po'
const HOP_HEIGHT = 0.62;
const CROUCH_TIME = 0.16;
const DUST_COUNT = 28;
/** entro questa distanza dal punto davanti a una struttura si apre la scheda */
const ARRIVE_RADIUS = 0.75;

// ── camera ──────────────────────────────────────────────────────────────
const CAM_PITCH = 0.62;
const CAM_DIST = 8.4;
const CAM_LOOK_DROP = 0.5;

const UP = new THREE.Vector3(0, 1, 0);
const FRONT = new THREE.Vector3(0, 0, 1);
const MOVE_KEYS: Record<string, [number, number]> = {
  w: [1, 0], arrowup: [1, 0],
  s: [-1, 0], arrowdown: [-1, 0],
  d: [0, 1], arrowright: [0, 1],
  a: [0, -1], arrowleft: [0, -1],
};

type Phase = 'idle' | 'crouch' | 'air' | 'land';

const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();
const v3 = new THREE.Vector3();
const vx = new THREE.Vector3();
const q1 = new THREE.Quaternion();
const qI = new THREE.Quaternion();
const m1 = new THREE.Matrix4();
const dummy = new THREE.Object3D();
const color = new THREE.Color();

/** sfera modellata con `height()` e colorata con `surfaceColor()` */
function buildMoon() {
  const geometry = mergeVertices(new THREE.IcosahedronGeometry(1, 76));
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const d = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.fromBufferAttribute(pos, i).normalize();
    const r = R + height(d);
    pos.setXYZ(i, d.x * r, d.y * r, d.z * r);
    surfaceColor(d, color);
    colors.set([color.r, color.g, color.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** I crateri sono disegnati nello shader, pixel per pixel: fondo scuro,
 *  bordo chiaro, contorni netti. Il rilievo vero sta nella geometria. */
function craterShader(shader: { uniforms: Record<string, { value: unknown }>; vertexShader: string; fragmentShader: string }) {
  const list = world.craters;
  shader.uniforms.uCraters = {
    value: list.map((c) => new THREE.Vector4(c.dir.x, c.dir.y, c.dir.z, c.r)),
  };
  shader.uniforms.uFloor = { value: new THREE.Color(CRATER_FLOOR) };
  shader.uniforms.uRim = { value: new THREE.Color(CRATER_RIM) };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vMoonDir;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMoonDir = normalize(position);');
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      #define CRATERS ${list.length}
      uniform vec4 uCraters[CRATERS];
      uniform vec3 uFloor;
      uniform vec3 uRim;
      varying vec3 vMoonDir;`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec3 moonDir = normalize(vMoonDir);
      for (int i = 0; i < CRATERS; i++) {
        float t = acos(clamp(dot(moonDir, uCraters[i].xyz), -1.0, 1.0)) / uCraters[i].w;
        float edge = 0.012 / uCraters[i].w;
        float inside = 1.0 - smoothstep(0.84 - edge, 0.84 + edge, t);
        float rim = smoothstep(0.84 - edge, 0.84 + edge, t) * (1.0 - smoothstep(1.12 - edge, 1.12 + edge, t));
        // fondo un po' più scuro verso il centro
        diffuseColor.rgb = mix(diffuseColor.rgb, uFloor, inside * (0.72 + 0.28 * (1.0 - smoothstep(0.35, 0.4, t))));
        diffuseColor.rgb = mix(diffuseColor.rgb, uRim, rim * 0.9);
      }`,
    );
}

/** sfumatura a gradini per l'ombreggiatura cartoon */
function toonRamp() {
  const steps = new Uint8Array([85, 85, 85, 255, 150, 150, 150, 255, 205, 205, 205, 255, 240, 240, 240, 255]);
  const tex = new THREE.DataTexture(steps, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export default function MoonScene({
  travel,
  activeId,
  locked,
  reducedMotion,
  accent,
  onArrive,
  onStatus,
}: Props) {
  const { camera, gl, size } = useThree();

  const moonGeometry = useMemo(buildMoon, []);
  const moonMaterial = useMemo(() => {
    const material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
    material.onBeforeCompile = craterShader;
    return material;
  }, []);

  const { scene } = useGLTF(MODEL_URL);
  const astro = useMemo(() => buildAstronaut(scene, ASTRO_HEIGHT), [scene]);

  const moonRef = useRef<THREE.Group>(null);
  const astroRef = useRef<THREE.Group>(null);
  const squashRef = useRef<THREE.Group>(null);
  const leanRef = useRef<THREE.Group>(null);
  const dustRef = useRef<THREE.InstancedMesh>(null);
  const markerRef = useRef<THREE.Mesh>(null);
  const cursorRef = useRef<THREE.Mesh>(null);

  // tutto lo stato "di gioco" vive in un ref: cambia a ogni frame e non
  // deve far ri-renderizzare React
  const S = useRef({
    /** posizione attuale (direzione dal centro della luna) */
    pos: world.spawn.clone(),
    from: world.spawn.clone(),
    to: world.spawn.clone(),
    /** destinazione scelta con un click, se c'è */
    target: null as THREE.Vector3 | null,
    targetSite: null as string | null,
    phase: 'idle' as Phase,
    pt: 0,
    dur: HOP_TIME,
    height: HOP_HEIGHT,
    inPlace: false,
    hops: 0,
    /** orientamento della luna: la luna ruota sotto l'astronauta */
    Q: new THREE.Quaternion().setFromUnitVectors(world.spawn, UP),
    /** direzione in cui guarda l'astronauta, in coordinate della luna */
    facing: new THREE.Vector3(),
    squash: 1,
    squashV: 0,
    squashTarget: 1,
    lean: 0,
    roll: 0,
    pose: { ...REST } as Pose,
    want: { ...REST } as Pose,
    /** secondi di saluto rimasti (alza il braccio quando arriva) */
    wave: 0,
    near: null as string | null,
    yaw: 0.35,
    yawTarget: 0,
    dist: CAM_DIST * 1.7,
    distTarget: CAM_DIST,
    keys: new Set<string>(),
    /** tasti premuti e già rilasciati prima del frame: un tocco veloce
     *  deve comunque valere un salto */
    taps: new Set<string>(),
    hover: null as THREE.Vector3 | null,
    dust: Array.from({ length: DUST_COUNT }, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      up: new THREE.Vector3(),
      age: 1,
      life: 1,
      size: 0,
    })),
    dustNext: 0,
  }).current;

  // callback e prop letti dentro il loop di rendering
  const live = useRef({ activeId, locked, reducedMotion, onArrive, onStatus });
  live.current = { activeId, locked, reducedMotion, onArrive, onStatus };

  const reportStatus = () => {
    const near = nearestSite(S.pos);
    live.current.onStatus({ nearest: near?.site.id ?? null, hops: near?.hops ?? 0 });
  };

  /** imposta una destinazione: l'astronauta ci arriva a salti */
  const goTo = (dir: THREE.Vector3, siteId: string | null = null) => {
    S.target = siteId ? dir.clone() : avoidObstacles(dir.clone());
    S.targetSite = siteId;
  };

  const goToSite = (id: string) => {
    const site = siteById(id);
    if (!site) return;
    const here = S.phase === 'air' ? S.to : S.pos;
    if (here.angleTo(site.pad) * R < ARRIVE_RADIUS && S.phase !== 'air') {
      arrive(id); // è già lì: riapre solo la scheda
      return;
    }
    goTo(site.pad, id);
  };

  /** davanti a una struttura: si gira a guardarla, saluta, apre la scheda */
  const arrive = (id: string) => {
    const site = siteById(id);
    if (!site) return;
    S.facing.copy(site.dir).addScaledVector(S.pos, -site.dir.dot(S.pos)).normalize();
    // la camera passa alle spalle, così la struttura non copre l'astronauta
    const w = v1.copy(S.facing).applyQuaternion(S.Q);
    const want = Math.atan2(-w.x, -w.z);
    S.yawTarget += THREE.MathUtils.euclideanModulo(want - S.yawTarget + Math.PI, Math.PI * 2) - Math.PI;
    if (S.near !== id) S.wave = 2.2;
    S.near = id;
    live.current.onArrive(id);
  };

  // stato iniziale: guarda verso la camera
  useEffect(() => {
    S.facing.set(0.45, 0, 1).normalize().applyQuaternion(q1.copy(S.Q).invert());
    reportStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (travel) goToSite(travel.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [travel]);

  // ── input: tastiera, trascinamento (ruota la camera), rotella (zoom) ──
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    };
    const onDown = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k in MOVE_KEYS || k === ' ') {
        if (live.current.locked) return;
        e.preventDefault();
        S.keys.add(k);
        S.taps.add(k);
        if (k !== ' ') {
          S.target = null;
          S.targetSite = null;
        }
      }
    };
    const onUp = (e: KeyboardEvent) => S.keys.delete(e.key.toLowerCase());
    const onBlur = () => S.keys.clear();

    const el = gl.domElement;
    let dragging = false;
    let lastX = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      S.yawTarget -= (e.clientX - lastX) * 0.006;
      lastX = e.clientX;
    };
    const onPointerUp = () => {
      dragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      S.distTarget = THREE.MathUtils.clamp(S.distTarget + e.deltaY * 0.007, 3.2, 17);
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    el.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      el.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
    };
  }, [gl, S]);

  const spawnDust = (at: THREE.Vector3, count: number, power: number) => {
    if (live.current.reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const p = S.dust[S.dustNext];
      S.dustNext = (S.dustNext + 1) % DUST_COUNT;
      const a = (i / count) * Math.PI * 2 + Math.random();
      v1.crossVectors(at, Math.abs(at.y) < 0.9 ? UP : vx.set(1, 0, 0)).normalize();
      v2.crossVectors(at, v1);
      p.up.copy(at);
      surface(at, p.pos).addScaledVector(at, 0.03);
      p.vel
        .copy(v1)
        .multiplyScalar(Math.cos(a))
        .addScaledVector(v2, Math.sin(a))
        .multiplyScalar(power * (0.55 + Math.random() * 0.6))
        .addScaledVector(at, 0.25 + Math.random() * 0.35);
      p.pos.addScaledVector(p.vel, 0.08);
      p.age = 0;
      p.life = 0.9 + Math.random() * 0.7;
      p.size = 0.02 + Math.random() * 0.03;
    }
  };

  /** direzione (in coordinate della luna) dei tasti premuti, o null */
  const keyDirection = () => {
    let f = 0;
    let r = 0;
    new Set([...S.keys, ...S.taps]).forEach((k) => {
      const m = MOVE_KEYS[k];
      if (m) {
        f += m[0];
        r += m[1];
      }
    });
    if (f === 0 && r === 0) return null;
    const sin = Math.sin(S.yaw);
    const cos = Math.cos(S.yaw);
    // direzione sullo schermo → mondo → luna
    return v3
      .set(-sin * f + cos * r, 0, -cos * f - sin * r)
      .normalize()
      .applyQuaternion(q1.copy(S.Q).invert());
  };

  /** decide dove atterra il prossimo salto; false = resta fermo */
  const planHop = () => {
    S.inPlace = false;
    if (!live.current.locked && (S.keys.has(' ') || S.taps.has(' '))) {
      S.taps.clear();
      S.target = null;
      S.to.copy(S.pos);
      S.inPlace = true;
      return true;
    }
    const dir = live.current.locked ? null : keyDirection();
    S.taps.clear();
    if (dir) {
      // la tastiera ha la precedenza e annulla la destinazione del click
      S.target = null;
      S.targetSite = null;
      S.to.copy(S.pos).addScaledVector(dir, Math.tan(STRIDE / R)).normalize();
      avoidObstacles(S.to);
      return S.to.angleTo(S.pos) * R > 0.25;
    }
    if (S.target) {
      const left = S.pos.angleTo(S.target) * R;
      if (left < 0.12) {
        S.target = null;
        return false;
      }
      if (left <= STRIDE * 1.35) S.to.copy(S.target);
      else {
        // divide il tragitto in salti uguali, così l'ultimo non è un passettino
        const hops = Math.ceil(left / STRIDE);
        stepToward(S.pos, S.target, left / hops, S.to);
        avoidObstacles(S.to);
      }
      if (S.to.angleTo(S.pos) * R < 0.1) {
        S.target = null; // bloccato da un ostacolo
        return false;
      }
      return true;
    }
    return false;
  };

  const takeoff = () => {
    S.from.copy(S.pos);
    S.phase = 'air';
    S.pt = 0;
    S.hops++;
    const far = S.target ? S.pos.angleTo(S.target) * R > STRIDE * 4 : false;
    const stride = S.from.angleTo(S.to) * R;
    S.dur = (S.inPlace ? HOP_TIME * 1.1 : far ? HOP_TIME_FAST : HOP_TIME) * (0.75 + 0.25 * Math.min(1, stride / STRIDE));
    const climb = Math.max(0, height(S.to) - height(S.from));
    S.height = (S.inPlace ? HOP_HEIGHT * 1.5 : HOP_HEIGHT * (0.6 + 0.4 * Math.min(1, stride / STRIDE))) + climb * 0.8;
    S.squashTarget = 1.1;
    S.squashV += 1.6;
    spawnDust(S.from, 4, 0.5);
    if (S.near && !S.inPlace) {
      S.near = null;
      S.wave = 0;
      if (live.current.activeId) live.current.onArrive(null);
    }
  };

  const land = () => {
    S.pos.copy(S.to);
    S.phase = 'land';
    S.pt = 0;
    S.squashTarget = 1;
    S.squashV = -3.6; // l'impatto schiaccia, la molla fa il rimbalzo
    spawnDust(S.pos, 8, 0.9);
    window.dispatchEvent(new CustomEvent('moon:land'));
    if (S.target && S.pos.angleTo(S.target) * R < 0.12) {
      S.target = null;
      const site = S.targetSite;
      S.targetSite = null;
      if (site) arrive(site);
    }
    if (!S.target) {
      // anche a piedi: se si ferma davanti a una struttura, la scheda si apre
      const near = nearestSite(S.pos);
      if (near && S.pos.angleTo(near.site.pad) * R < ARRIVE_RADIUS && S.near !== near.site.id) {
        if (S.keys.size === 0) arrive(near.site.id);
      }
      reportStatus();
    }
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const calm = live.current.reducedMotion;
    const ease = (rate: number) => 1 - Math.exp(-rate * dt);

    // ── 1. macchina a stati del salto ─────────────────────────────────
    if (S.phase === 'idle') {
      if (planHop()) {
        S.phase = 'crouch';
        S.pt = 0;
        S.squashTarget = 0.9;
      }
    } else if (S.phase === 'crouch') {
      S.pt += dt;
      if (S.pt >= CROUCH_TIME) takeoff();
    } else if (S.phase === 'air') {
      S.pt += dt / S.dur;
      if (S.pt >= 1) land();
    } else {
      S.pt += dt;
      // salti in catena: l'atterraggio fa già da caricamento per il prossimo
      if (S.pt >= 0.1 && planHop()) takeoff();
      else if (S.pt >= 0.3) S.phase = 'idle';
    }

    // ── 2. posizione lungo l'arco (in coordinate della luna) ──────────
    const air = S.phase === 'air';
    const e = air ? S.pt : 0;
    const dirL = air ? v1.copy(S.from).lerp(S.to, e).normalize() : v1.copy(S.pos);
    const ground = air
      ? THREE.MathUtils.lerp(height(S.from), height(S.to), e)
      : height(S.pos);
    const radius = R + ground + (air ? S.height * 4 * e * (1 - e) : 0);
    const vy = air ? (S.height * 4 * (1 - 2 * e)) / S.dur : 0;

    // ── 3. la luna ruota per tenere l'astronauta in cima ──────────────
    const dW = v2.copy(dirL).applyQuaternion(S.Q);
    q1.setFromUnitVectors(dW, UP);
    S.Q.premultiply(qI.identity().slerp(q1, calm ? 1 : ease(4.5))).normalize();
    moonRef.current?.quaternion.copy(S.Q);

    // ── 4. direzione dello sguardo ────────────────────────────────────
    if ((S.phase === 'crouch' || air) && !S.inPlace) {
      const want = v3.copy(S.to).addScaledVector(dirL, -S.to.dot(dirL));
      if (want.lengthSq() > 1e-6) S.facing.lerp(want.normalize(), ease(12));
    }
    S.facing.addScaledVector(dirL, -S.facing.dot(dirL)).normalize();

    // ── 5. posa di braccia e gambe ────────────────────────────────────
    const W = S.want;
    Object.assign(W, REST);
    const lead = S.hops % 2 === 0; // gamba che va avanti: alterna a ogni salto
    if (S.phase === 'crouch') {
      // caricamento: ginocchia piegate, braccia indietro
      W.hipA = W.hipB = 0.8;
      W.kneeA = W.kneeB = 1.45;
      W.armA = W.armB = -0.85;
      W.elbowA = W.elbowB = 0.5;
      W.torso = 0.32;
    } else if (air && S.inPlace) {
      // salto sul posto: braccia in alto, gambe raccolte in cima
      const tuck = Math.sin(e * Math.PI);
      W.hipA = W.hipB = 0.9 * tuck;
      W.kneeA = W.kneeB = 1.5 * tuck;
      W.rollA = W.rollB = 2.5;
      W.elbowA = W.elbowB = 0.3;
    } else if (air) {
      if (e < 0.55) {
        // spinta e salita: una gamba avanti e una indietro, braccia opposte
        const fwd = { hip: 1.0, knee: 1.05, arm: -0.85, elbow: 0.45 };
        const back = { hip: -0.6, knee: 0.3, arm: 1.05, elbow: 1.1 };
        const a = lead ? fwd : back;
        const b = lead ? back : fwd;
        W.hipA = a.hip; W.kneeA = a.knee; W.armA = a.arm; W.elbowA = a.elbow;
        W.hipB = b.hip; W.kneeB = b.knee; W.armB = b.arm; W.elbowB = b.elbow;
        W.torso = 0.28;
      } else {
        // discesa: le gambe si allungano verso terra, braccia larghe
        W.hipA = lead ? 0.6 : 0.3;
        W.hipB = lead ? 0.3 : 0.6;
        W.kneeA = W.kneeB = 0.35;
        W.rollA = W.rollB = 0.95;
        W.armA = W.armB = 0.25;
        W.elbowA = W.elbowB = 0.35;
        W.torso = -0.06;
      }
    } else if (S.phase === 'land') {
      // le ginocchia assorbono l'atterraggio
      const k = 1 - Math.min(1, S.pt / 0.3);
      W.hipA = W.hipB = 0.75 * k;
      W.kneeA = W.kneeB = 1.35 * k;
      W.armA = W.armB = 0.5 * k;
      W.elbowA = W.elbowB = 0.25 + 0.5 * k;
      W.torso = 0.3 * k;
    } else {
      // fermo: respira, dondola le braccia, si guarda intorno
      W.armA = Math.sin(t * 1.4) * 0.07;
      W.armB = -Math.sin(t * 1.4) * 0.07;
      W.rollA = W.rollB = 0.2 + Math.sin(t * 2.1) * 0.03;
      W.look = Math.sin(t * 0.55) * 0.4;
      W.nod = Math.sin(t * 0.9) * 0.04;
      if (S.wave > 0) {
        // saluto: braccio in alto che oscilla
        S.wave -= dt;
        W.rollA = 2.55;
        W.armA = 0.15;
        W.elbowA = 0.7 + Math.sin(t * 9) * 0.5;
        W.look = 0;
      }
    }
    // la testa resta indietro rispetto al corpo e tiene lo sguardo dritto
    if (S.phase !== 'idle') W.nod = -W.torso * 0.6 + THREE.MathUtils.clamp(vy * 0.06, -0.25, 0.25);

    const P = S.pose;
    const k = calm ? 1 : ease(air ? 11 : 16);
    (Object.keys(P) as (keyof Pose)[]).forEach((key) => {
      P[key] += (W[key] - P[key]) * k;
    });
    astro.apply(P, !air);

    // ── 6. corpo: schiacciamento, inclinazione ────────────────────────
    if (air) S.squashTarget = e < 0.22 ? 1.1 : e > 0.8 ? 1.05 : 1;
    else if (S.phase === 'idle') S.squashTarget = 1 + Math.sin(t * 2.1) * 0.012;
    S.squashV += (-230 * (S.squash - S.squashTarget) - 19 * S.squashV) * dt;
    S.squash = THREE.MathUtils.clamp(S.squash + S.squashV * dt, 0.75, 1.25);

    const smooth = e * e * (3 - 2 * e);
    const leanTarget = air && !S.inPlace ? THREE.MathUtils.lerp(0.22, -0.16, smooth) : 0;
    S.lean += (leanTarget - S.lean) * ease(10);
    const rollTarget = air && !S.inPlace ? Math.sin(e * Math.PI) * 0.07 * (lead ? 1 : -1) : 0;
    S.roll += (rollTarget - S.roll) * ease(9);

    if (astroRef.current && squashRef.current && leanRef.current) {
      const posW = astroRef.current.position.copy(dirL).multiplyScalar(radius).applyQuaternion(S.Q);
      const up = v2.copy(posW).normalize();
      const fwd = v3.copy(S.facing).applyQuaternion(S.Q);
      fwd.addScaledVector(up, -fwd.dot(up)).normalize();
      vx.crossVectors(up, fwd);
      astroRef.current.quaternion.setFromRotationMatrix(m1.makeBasis(vx, up, fwd));

      const s = calm ? 1 : S.squash;
      const wide = 1 / Math.sqrt(s);
      squashRef.current.scale.set(wide, s, wide);
      leanRef.current.rotation.set(calm ? 0 : S.lean, 0, calm ? 0 : S.roll);
    }

    // ── 7. polvere ────────────────────────────────────────────────────
    if (dustRef.current) {
      for (let i = 0; i < DUST_COUNT; i++) {
        const p = S.dust[i];
        if (p.age < p.life) {
          p.age += dt;
          p.vel.addScaledVector(p.up, -0.55 * dt); // gravità bassa: ricade piano
          p.vel.multiplyScalar(1 - 0.6 * dt);
          p.pos.addScaledVector(p.vel, dt);
          const life = Math.min(p.age / p.life, 1);
          dummy.position.copy(p.pos);
          dummy.scale.setScalar(p.size * Math.sin(Math.PI * Math.sqrt(life)));
        } else {
          dummy.scale.setScalar(0);
        }
        dummy.updateMatrix();
        dustRef.current.setMatrixAt(i, dummy.matrix);
      }
      dustRef.current.instanceMatrix.needsUpdate = true;
    }

    // ── 8. segnalini: destinazione e punto sotto il cursore ───────────
    const place = (mesh: THREE.Mesh | null, at: THREE.Vector3 | null, pulse: number) => {
      if (!mesh) return;
      mesh.visible = !!at;
      if (!at) return;
      surface(at, mesh.position).addScaledVector(at, 0.04);
      mesh.quaternion.setFromUnitVectors(FRONT, at);
      mesh.scale.setScalar(pulse);
    };
    place(markerRef.current, S.target && !S.targetSite ? S.target : null, 1 + Math.sin(t * 6) * 0.12);
    place(cursorRef.current, S.hover, 1);

    // ── 9. camera ─────────────────────────────────────────────────────
    S.yaw += (S.yawTarget - S.yaw) * ease(calm ? 30 : 5);
    S.dist += (S.distTarget - S.dist) * ease(3.2);
    const portrait = size.width / size.height < 0.8 ? 1.9 : 1;
    const d = S.dist * portrait;
    const back = d * Math.cos(CAM_PITCH);
    camera.position.set(Math.sin(S.yaw) * back, R + d * Math.sin(CAM_PITCH), Math.cos(S.yaw) * back);
    // da lontano si inquadra la luna, da vicino l'astronauta (e il suo salto)
    const close = 1 - THREE.MathUtils.smoothstep(S.dist, 3.2, CAM_DIST);
    const lift = air && !calm ? S.height * 4 * e * (1 - e) * (0.25 + 0.5 * close) : 0;
    camera.lookAt(0, R - CAM_LOOK_DROP + close * (CAM_LOOK_DROP + 0.45) + lift, 0);
  });

  /** punto cliccato → direzione in coordinate della luna */
  const localDir = (ev: ThreeEvent<MouseEvent>) =>
    ev.point.clone().applyQuaternion(q1.copy(S.Q).invert()).normalize();

  const pivot = ASTRO_HEIGHT * 0.34;

  return (
    <>
      <group ref={moonRef}>
        <mesh
          geometry={moonGeometry}
          material={moonMaterial}
          receiveShadow
          onClick={(ev) => {
            ev.stopPropagation();
            if (ev.delta > 6) return; // era un trascinamento della camera
            goTo(localDir(ev));
          }}
          onPointerMove={(ev) => {
            S.hover = localDir(ev);
          }}
          onPointerOut={() => {
            S.hover = null;
          }}
        >
        </mesh>

        <Structures activeId={activeId} onSelect={goToSite} />

        {/* destinazione del click */}
        <mesh ref={markerRef} visible={false}>
          <ringGeometry args={[0.2, 0.27, 28]} />
          <meshBasicMaterial color={accent} transparent opacity={0.95} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        {/* punto sotto il cursore */}
        <mesh ref={cursorRef} visible={false}>
          <ringGeometry args={[0.13, 0.16, 24]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>

        <instancedMesh ref={dustRef} args={[undefined, undefined, DUST_COUNT]} frustumCulled={false}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#e2deef" roughness={1} />
        </instancedMesh>
      </group>

      <group ref={astroRef}>
        <group ref={squashRef}>
          {/* il perno dell'inclinazione è all'altezza delle anche */}
          <group ref={leanRef} position={[0, pivot, 0]}>
            <group position={[0, -pivot, 0]}>
              <primitive object={astro.root} />
            </group>
          </group>
        </group>
      </group>
    </>
  );
}
