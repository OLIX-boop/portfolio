import * as THREE from 'three';

// ─────────────────────────────────────────────────────────────────────────
// Astronauta articolato.
//
// Il modello originale (little_astronaut.glb) non ha scheletro e il corpo è
// un'unica mesh congelata in una posa: non si può piegare. Qui teniamo il
// suo casco e il suo zaino e gli costruiamo un corpo nuovo fatto di
// segmenti con giunture vere: spalle, gomiti, anche, ginocchia.
//
// Convenzioni: Y = su, +Z = avanti. Lato A = +X, lato B = −X.
// ─────────────────────────────────────────────────────────────────────────

/** Angoli (radianti) di tutte le giunture. Positivo = in avanti / piegato. */
export type Pose = {
  hipA: number; hipB: number;
  kneeA: number; kneeB: number;
  armA: number; armB: number;
  /** braccio che si apre verso l'esterno */
  rollA: number; rollB: number;
  elbowA: number; elbowB: number;
  /** busto piegato in avanti */
  torso: number;
  /** testa: annuire e girarsi */
  nod: number; look: number;
};

export const REST: Pose = {
  hipA: 0, hipB: 0, kneeA: 0.06, kneeB: 0.06,
  armA: 0, armB: 0, rollA: 0.2, rollB: 0.2,
  elbowA: 0.25, elbowB: 0.25, torso: 0, nod: 0, look: 0,
};

// misure nello spazio del modello originale
const HIP_Y = 1.95;
const THIGH = 0.44;
const SHIN = 0.44;
const SOLE = 0.11;
const LEG = THIGH + SHIN + SOLE;
/** altezza (sopra il bacino) a cui poggia il fondo del casco */
const HELMET_SEAT = 0.92;
/** inclinazione extra del casco: positivo = guarda più in basso */
const HEAD_LEVEL = 0;

const SUIT = '#eef0f6';
const JOINT = '#b9bccb';
const ACCENT = '#f97316';
const BOOT = '#3a3d52';

/** sfera che passa meglio per un insieme di punti (minimi quadrati) */
function fitSphere(points: THREE.Vector3[]) {
  // x²+y²+z² = 2ax + 2by + 2cz + d  →  sistema lineare 4×4
  const m = Array.from({ length: 4 }, () => new Array<number>(5).fill(0));
  for (const p of points) {
    const row = [2 * p.x, 2 * p.y, 2 * p.z, 1, p.lengthSq()];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) m[i][j] += row[i] * row[j];
  }
  for (let i = 0; i < 4; i++) {
    let pivot = i;
    for (let k = i + 1; k < 4; k++) if (Math.abs(m[k][i]) > Math.abs(m[pivot][i])) pivot = k;
    [m[i], m[pivot]] = [m[pivot], m[i]];
    for (let k = 0; k < 4; k++) {
      if (k === i) continue;
      const f = m[k][i] / m[i][i];
      for (let j = i; j < 5; j++) m[k][j] -= f * m[i][j];
    }
  }
  const [a, b, c, d] = m.map((row, i) => row[4] / row[i]);
  const center = new THREE.Vector3(a, b, c);
  return { center, radius: Math.sqrt(d + center.lengthSq()) };
}

/** Toglie il collo dal casco originale e lo rimette dritto.
 *
 *  Nel modello la testa è inclinata all'indietro, quindi il collo non punta
 *  in giù: lo si trova come la parte che sporge più in basso, e tutti i
 *  vertici attorno a quella direzione vengono riportati sulla sfera del
 *  casco. Resta un fondo tondo e liscio. Poi la geometria viene centrata e
 *  ruotata in modo che il "sotto" del casco guardi davvero in basso. */
function roundHelmet(head: THREE.Object3D) {
  let radius = 0;
  head.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry.clone();
    const pos = geometry.attributes.position;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < pos.count; i++) points.push(new THREE.Vector3().fromBufferAttribute(pos, i));

    // 1. direzione del collo: dal centro verso i vertici più bassi
    const rough = fitSphere(points);
    const lowest = [...points].sort((p, q) => p.y - q.y).slice(0, Math.max(6, Math.floor(points.length * 0.01)));
    const tip = lowest.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(lowest.length);
    const neck = tip.sub(rough.center).normalize();

    // 2. sfera del casco, stimata senza la zona del collo
    const NECK_CONE = Math.cos(THREE.MathUtils.degToRad(48));
    const shell = points.filter((p) => p.clone().sub(rough.center).normalize().dot(neck) < NECK_CONE);
    const { center, radius: r } = fitSphere(shell);
    radius = r;

    // 3. il collo sparisce: i suoi vertici finiscono sulla sfera, con una
    //    transizione morbida verso il resto del casco
    const v = new THREE.Vector3();
    points.forEach((p, i) => {
      v.copy(p).sub(center);
      const len = v.length();
      const along = len > 1e-6 ? v.dot(neck) / len : 1;
      const k = THREE.MathUtils.smoothstep(along, Math.cos(THREE.MathUtils.degToRad(62)), NECK_CONE);
      if (k > 0) {
        if (len < 1e-6) v.copy(neck);
        v.setLength(THREE.MathUtils.lerp(len, r * 0.99, k)).add(center);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
    });

    // 4. centro all'origine e fondo rivolto in giù
    geometry.translate(-center.x, -center.y, -center.z);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(neck, new THREE.Vector3(0, -1, 0)));
    geometry.computeVertexNormals();
    mesh.geometry = geometry;
    mesh.position.set(0, 0, 0);
    mesh.quaternion.identity();
  });
  return radius;
}

export function buildAstronaut(source: THREE.Object3D, targetHeight: number) {
  const root = source.clone(true) as THREE.Group;
  root.updateMatrixWorld(true);

  let head: THREE.Object3D | null = null;
  let body: THREE.Object3D | null = null;
  const pack: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o.name.startsWith('Head')) head = o;
    else if (o.name.startsWith('Body')) body = o;
    else if (o.name.startsWith('Backpack')) pack.push(o);
  });
  const headNode = head as THREE.Object3D | null;
  const bodyNode = body as THREE.Object3D | null;
  const frame = bodyNode?.parent ?? root;
  bodyNode?.removeFromParent();

  const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.05, ...extra });
  const suit = mat(SUIT);
  const joint = mat(JOINT);
  const accent = mat(ACCENT);
  const boot = mat(BOOT);

  const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  // bacino → busto (il busto si piega dal bacino e porta testa, zaino, braccia)
  const hips = group(frame, 0, HIP_Y, 0);
  const torso = group(hips);
  add(torso, new THREE.CapsuleGeometry(0.5, 0.36, 6, 16), suit, 0, 0.5, 0).scale.set(1, 1, 0.86);
  add(torso, new THREE.CylinderGeometry(0.49, 0.47, 0.14, 16), accent, 0, 0.1, 0).scale.set(1, 1, 0.86);
  add(torso, new THREE.BoxGeometry(0.44, 0.3, 0.1), mat('#2b2e44'), 0, 0.62, 0.4);
  add(torso, new THREE.BoxGeometry(0.1, 0.08, 0.03), mat('#22d3ee', { emissive: '#22d3ee', emissiveIntensity: 1.6 }), -0.11, 0.66, 0.46);
  add(torso, new THREE.BoxGeometry(0.1, 0.08, 0.03), mat(ACCENT, { emissive: ACCENT, emissiveIntensity: 1.2 }), 0.11, 0.66, 0.46);
  add(hips, new THREE.SphereGeometry(0.44, 16, 10), suit, 0, 0.02, 0).scale.set(1, 0.6, 0.84);

  // casco e zaino originali: seguono il busto
  if (headNode) {
    torso.attach(headNode);
    const helmetRadius = roundHelmet(headNode) * headNode.scale.y;
    // niente collo: il casco è una sfera appoggiata direttamente sulle spalle
    headNode.quaternion.identity();
    headNode.position.set(0, HELMET_SEAT + helmetRadius, 0.04);
    headNode.rotateX(HEAD_LEVEL);
  }


  pack.forEach((p) => torso.attach(p));

  const arm = (side: number) => {
    const shoulder = group(torso, side * 0.6, 0.84, 0);
    add(shoulder, new THREE.SphereGeometry(0.21, 14, 10), joint);
    add(shoulder, new THREE.CapsuleGeometry(0.16, 0.3, 5, 12), suit, 0, -0.23, 0);
    const elbow = group(shoulder, 0, -0.46, 0);
    add(elbow, new THREE.SphereGeometry(0.16, 12, 8), joint);
    add(elbow, new THREE.CapsuleGeometry(0.15, 0.26, 5, 12), suit, 0, -0.2, 0);
    add(elbow, new THREE.CylinderGeometry(0.165, 0.165, 0.07, 12), accent, 0, -0.36, 0);
    add(elbow, new THREE.SphereGeometry(0.19, 12, 10), joint, 0, -0.48, 0);
    return { shoulder, elbow };
  };
  const leg = (side: number) => {
    const hip = group(hips, side * 0.25, 0, 0);
    add(hip, new THREE.CapsuleGeometry(0.21, 0.22, 5, 12), suit, 0, -0.2, 0);
    const knee = group(hip, 0, -THIGH, 0);
    add(knee, new THREE.SphereGeometry(0.2, 12, 8), joint);
    add(knee, new THREE.CapsuleGeometry(0.19, 0.2, 5, 12), suit, 0, -0.2, 0);
    const foot = add(knee, new THREE.CapsuleGeometry(0.17, 0.26, 5, 12), boot, 0, -SHIN + 0.06, 0.11);
    foot.rotation.x = Math.PI / 2;
    return { hip, knee };
  };
  const A = { ...arm(1), ...leg(1) };
  const B = { ...arm(-1), ...leg(-1) };

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.frustumCulled = false;
    }
  });

  // scala e posizione: piedi all'origine, centrato sul bacino
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const scale = targetHeight / (box.max.y - box.min.y);
  const hipWorld = hips.getWorldPosition(new THREE.Vector3());
  const frameScale = frame.getWorldScale(new THREE.Vector3()).y;
  const ground = hipWorld.y - LEG * frameScale;
  root.scale.setScalar(scale);
  root.position.set(-hipWorld.x * scale, -ground * scale, -hipWorld.z * scale);

  const headRest = headNode ? headNode.quaternion.clone() : new THREE.Quaternion();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();

  /** altezza di un piede sotto il bacino, data la posa della gamba */
  const reach = (hip: number, knee: number) =>
    THIGH * Math.cos(hip) + (SHIN + SOLE) * Math.cos(hip - knee);

  /** applica una posa. `grounded`: i piedi restano a terra, quindi il
   *  bacino si abbassa quando le ginocchia si piegano. */
  const apply = (p: Pose, grounded: boolean) => {
    A.hip.rotation.x = -p.hipA;
    B.hip.rotation.x = -p.hipB;
    A.knee.rotation.x = p.kneeA;
    B.knee.rotation.x = p.kneeB;
    A.shoulder.rotation.set(-p.armA, 0, p.rollA);
    B.shoulder.rotation.set(-p.armB, 0, -p.rollB);
    A.elbow.rotation.x = -p.elbowA;
    B.elbow.rotation.x = -p.elbowB;
    torso.rotation.x = p.torso;
    hips.position.y = grounded
      ? HIP_Y - (LEG - Math.max(reach(p.hipA, p.kneeA), reach(p.hipB, p.kneeB)))
      : HIP_Y;
    if (headNode) {
      headNode.quaternion.copy(headRest).multiply(q.setFromEuler(e.set(p.nod, p.look, 0, 'YXZ')));
    }
  };

  apply(REST, true);
  return { root, apply };
}

export type Astronaut = ReturnType<typeof buildAstronaut>;
