import * as THREE from 'three';
import { projects } from '../data/projects';

// ─────────────────────────────────────────────────────────────────────────
// Il mondo: una luna liscia con crateri veri (rilievo) e movimento libero.
//
// Non c'è più una griglia visibile: la superficie è descritta da una
// funzione `height(direzione)`, usata sia per modellare la sfera sia per
// far appoggiare astronauta, strutture e rocce. Tutto è deterministico
// (RNG con seed), quindi la luna è identica a ogni visita.
// ─────────────────────────────────────────────────────────────────────────

/** raggio della luna al livello 0 */
export const R = 6.2;
/** lunghezza di un salto, in unità di mondo */
export const STRIDE = 1.25;

const UP = new THREE.Vector3(0, 1, 0);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ── rumore 3D (value noise) per mari e ondulazioni ──────────────────────
const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const fade = (t: number) => t * t * (3 - 2 * t);
function noise(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const l = THREE.MathUtils.lerp;
  return l(
    l(l(hash(xi, yi, zi), hash(xi + 1, yi, zi), xf), l(hash(xi, yi + 1, zi), hash(xi + 1, yi + 1, zi), xf), yf),
    l(l(hash(xi, yi, zi + 1), hash(xi + 1, yi, zi + 1), xf), l(hash(xi, yi + 1, zi + 1), hash(xi + 1, yi + 1, zi + 1), xf), yf),
    zf,
  );
}
const fbm = (d: THREE.Vector3, f: number, o: number) =>
  noise(d.x * f + o, d.y * f + o, d.z * f + o) * 0.6 +
  noise(d.x * f * 2.1 + o, d.y * f * 2.1 + o, d.z * f * 2.1 + o) * 0.3 +
  noise(d.x * f * 4.3 + o, d.y * f * 4.3 + o, d.z * f * 4.3 + o) * 0.1;

/** direzione sulla sfera: polar = gradi dal punto di partenza, azimuth =
 *  gradi in senso orario visti dall'alto (0 = lontano dalla camera) */
export function siteDirection(polar: number, azimuth: number) {
  const t = THREE.MathUtils.degToRad(polar);
  const p = THREE.MathUtils.degToRad(azimuth);
  return new THREE.Vector3(Math.sin(t) * Math.sin(p), Math.cos(t), -Math.sin(t) * Math.cos(p));
}

/** sposta `from` verso `toward` lungo la superficie di `dist` unità */
export function stepToward(from: THREE.Vector3, toward: THREE.Vector3, dist: number, out = new THREE.Vector3()) {
  const tangent = out.copy(toward).addScaledVector(from, -toward.dot(from));
  if (tangent.lengthSq() < 1e-10) return out.copy(from);
  tangent.normalize();
  const a = dist / R;
  return out.multiplyScalar(Math.sin(a)).addScaledVector(from, Math.cos(a)).normalize();
}

export type Site = {
  id: string;
  /** dove sta la struttura */
  dir: THREE.Vector3;
  /** dove si ferma l'astronauta per guardarla */
  pad: THREE.Vector3;
};
type Crater = { dir: THREE.Vector3; r: number; depth: number };
export type Rock = { dir: THREE.Vector3; size: number; spin: number };
type Obstacle = { dir: THREE.Vector3; r: number };

function build() {
  const rand = mulberry32(20261116);
  const randomDir = () => {
    for (;;) {
      const d = new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (d.lengthSq() > 0.05 && d.lengthSq() < 1) return d.normalize();
    }
  };

  const spawn = new THREE.Vector3(0, 1, 0);

  const sites: Site[] = projects.map((p) => {
    const dir = siteDirection(p.site.polar, p.site.azimuth);
    return { id: p.id, dir, pad: stepToward(dir, UP, 1.35) };
  });

  // zone tenute piatte: partenza, strutture e i punti davanti a esse
  const flats: Obstacle[] = [
    { dir: spawn, r: 0.1 },
    ...sites.flatMap((s) => [
      { dir: s.dir, r: 0.11 },
      { dir: s.pad, r: 0.06 },
    ]),
  ];

  // crateri grandi: sono rilievo vero, l'astronauta ci scende dentro
  const craters: Crater[] = [];
  for (let guard = 0; craters.length < 16 && guard < 3000; guard++) {
    const dir = randomDir();
    const rw = 0.55 + rand() * rand() * 1.5; // raggio in unità di mondo
    const r = rw / R;
    if (flats.some((f) => f.dir.angleTo(dir) < f.r + r + 0.02)) continue;
    if (craters.some((c) => c.dir.angleTo(dir) < (c.r + r) * 0.9)) continue;
    craters.push({ dir, r, depth: Math.min(0.42, rw * 0.3) });
  }

  // crateri medi: più piccoli ma sempre in rilievo e ben definiti
  for (let guard = 0, added = 0; added < 40 && guard < 8000; guard++) {
    // metà vengono cercati vicino alla zona di partenza, dove le strutture
    // lasciano poco spazio: altrimenti lì la luna resterebbe liscia
    const dir = randomDir();
    if (guard % 2 === 0) dir.multiplyScalar(0.95).add(UP).normalize();
    const rw = 0.3 + rand() * 0.22;
    const r = rw / R;
    if (flats.some((f) => f.dir.angleTo(dir) < f.r + r + 0.02)) continue;
    if (craters.some((c) => c.dir.angleTo(dir) < (c.r + r) * 1.15)) continue;
    craters.push({ dir, r, depth: rw * 0.34 });
    added++;
  }

  const rocks: Rock[] = [];
  for (let guard = 0; rocks.length < 26 && guard < 3000; guard++) {
    const dir = randomDir();
    if (flats.some((f) => f.dir.angleTo(dir) < f.r + 0.14)) continue;
    if (rocks.some((k) => k.dir.angleTo(dir) < 0.2)) continue;
    rocks.push({ dir, size: 0.2 + rand() * 0.26, spin: rand() * 6 });
  }

  const obstacles: Obstacle[] = [
    ...sites.map((s) => ({ dir: s.dir, r: 0.72 })),
    ...rocks.map((k) => ({ dir: k.dir, r: k.size + 0.12 })),
  ];

  return { spawn, sites, flats, craters, rocks, obstacles };
}

export const world = build();

export const siteById = (id: string) => world.sites.find((s) => s.id === id) ?? null;

/** rilievo: quanto la superficie sta sopra (o sotto) il raggio R */
export function height(d: THREE.Vector3) {
  let h = (fbm(d, 1.7, 3.1) - 0.5) * 0.3;
  for (const c of world.craters) {
    const dot = d.dot(c.dir);
    if (dot < 0.5) continue;
    const t = Math.acos(Math.min(1, dot)) / c.r;
    if (t > 1.9) continue;
    if (t < 1) h -= c.depth * Math.pow(1 - t * t, 1.4);
    h += c.depth * 0.32 * Math.exp(-(((t - 1) / 0.24) ** 2)); // bordo rialzato
  }
  for (const f of world.flats) {
    const dot = d.dot(f.dir);
    if (dot < 0.8) continue;
    const a = Math.acos(Math.min(1, dot));
    h *= THREE.MathUtils.smoothstep(a, f.r * 0.75, f.r + 0.1);
  }
  return h;
}

/** punto sulla superficie (coordinate locali della luna) */
export const surface = (d: THREE.Vector3, out = new THREE.Vector3()) =>
  out.copy(d).multiplyScalar(R + height(d));

const BASE = new THREE.Color('#c9c4de');
const MARE = new THREE.Color('#a59fc6');
/** fondo e bordo dei crateri, usati dallo shader della luna */
export const CRATER_FLOOR = '#8882ad';
export const CRATER_RIM = '#f1eefc';

/** colore di base della superficie: chiaro, con i "mari" più scuri */
export function surfaceColor(d: THREE.Vector3, out = new THREE.Color()) {
  out.copy(BASE);
  const mare = THREE.MathUtils.smoothstep(fbm(d, 1.15, 11.5), 0.5, 0.58);
  return out.lerp(MARE, mare * 0.9);
}

const tmp = new THREE.Vector3();

/** sposta un punto d'arrivo fuori dagli ostacoli (strutture e rocce) */
export function avoidObstacles(d: THREE.Vector3, margin = 0.3) {
  for (let pass = 0; pass < 2; pass++) {
    for (const o of world.obstacles) {
      const min = (o.r + margin) / R;
      const dot = d.dot(o.dir);
      if (dot < Math.cos(min)) continue;
      tmp.copy(d).addScaledVector(o.dir, -dot);
      if (tmp.lengthSq() < 1e-8) tmp.set(o.dir.y, o.dir.z, o.dir.x).addScaledVector(o.dir, -tmp.dot(o.dir));
      tmp.normalize();
      d.copy(o.dir).multiplyScalar(Math.cos(min)).addScaledVector(tmp, Math.sin(min)).normalize();
    }
  }
  return d;
}

/** progetto più vicino a un punto, con la distanza in salti */
export function nearestSite(d: THREE.Vector3) {
  let best: Site | null = null;
  let bestAngle = Infinity;
  for (const s of world.sites) {
    const a = d.angleTo(s.pad);
    if (a < bestAngle) {
      bestAngle = a;
      best = s;
    }
  }
  return best ? { site: best, hops: Math.round((bestAngle * R) / STRIDE) } : null;
}
