/**
 * More realistic instrument bodies (Lance, 2026-12-06): a Mayo-Hegar needle driver with tungsten-carbide
 * (gold) ring handles and jaw inserts, box lock and ratchet, and Adson tissue forceps with a broad fluted
 * grip and a narrow toothed tip. Off unless `?instruments=realistic`; the simple models stay the default.
 *
 * Only the look changes. Each model keeps the old one's frame (root = working tip, local +Z toward the
 * handle), the driver's jaw pivot at z = DRIVER_PIVOT_Z, the forceps' tip gap formula, and the length up
 * to the tracker collar, so physics, grasping, tracking and checks see the same instrument.
 * Proportions follow real instruments scaled to the existing tool length (about 89 mm here; real
 * Mayo-Hegar ≈ 150 mm, Adson ≈ 120 mm), so they are approximate.
 */
import * as THREE from 'three';

export function realisticInstrumentsRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('instruments') === 'realistic';
}

/** Where the driver's jaws pivot (box lock screw), as in the simple model. */
export const DRIVER_PIVOT_Z = 0.35;
/** Jaw length from the pivot to the tip (the simple model's blade reaches z ≈ −0.07). */
const DRIVER_JAW_LENGTH = 0.4;
/** Plate thickness of the driver (y). */
const DRIVER_THICKNESS = 0.06;
/** Finger ring centre and size, as in the simple model. */
const RING_CENTRE = { x: 0.27, z: 3.28 };
const RING_RADIUS = 0.22;
const RING_TUBE = 0.03;

/** Tungsten-carbide inserts and ring handles read as gold. */
export function goldMaterial() {
  const gold = new THREE.MeshStandardMaterial({ color: 0xd4ad5c, metalness: 1, roughness: 0.3 });
  gold.userData.envMapIntensity = REALISTIC_REFLECTION_INTENSITY;
  return gold;
}

/** Reflection strength for the realistic instruments' metal (the scene default is 0.85, tuned for the simple models). */
export const REALISTIC_REFLECTION_INTENSITY = 1.6;
/** Polished stainless: fully metallic, a little smoother than the simple models' steel. */
export const REALISTIC_STEEL_ROUGHNESS = 0.2;

/** Turns the shared instrument steel into polished stainless for the realistic models. */
export function polishForRealism(steel: THREE.MeshStandardMaterial) {
  steel.metalness = 1;
  steel.roughness = REALISTIC_STEEL_ROUGHNESS;
  steel.userData.envMapIntensity = REALISTIC_REFLECTION_INTENSITY;
}

/** Collar dimensions (scene units): a slim sleeve round the shank where the tracker mounts, instead of a box. */
const COLLAR_RADIUS = 0.075;
const COLLAR_LENGTH = 0.16;
const COLLAR_BAND = 0.025;

/** The tracker mount as a slim coloured sleeve with steel bands at both ends (same place as the old box). */
export function markerCollar(accent: THREE.Material) {
  const collar = new THREE.Group();
  collar.name = 'marker-collar';
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(COLLAR_RADIUS, COLLAR_RADIUS, COLLAR_LENGTH, 24).rotateX(Math.PI / 2), accent);
  collar.add(sleeve);
  const bandMaterial = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 1, roughness: 0.25 });
  bandMaterial.userData.envMapIntensity = REALISTIC_REFLECTION_INTENSITY;
  for (const end of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(COLLAR_RADIUS * 1.12, COLLAR_RADIUS * 1.12, COLLAR_BAND, 24).rotateX(Math.PI / 2), bandMaterial);
    band.position.z = (end * (COLLAR_LENGTH - COLLAR_BAND)) / 2;
    collar.add(band);
  }
  return collar;
}

/** A flat outline (x across, z along the instrument) extruded through ±thickness/2 in y, with rounded edges. */
function plate(outline: [number, number][], thickness: number, material: THREE.Material, bevel = thickness * 0.25) {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, z)));
  const depth = Math.max(0.001, thickness - 2 * bevel);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 2, curveSegments: 6 });
  // Shape y → scene z; extrusion (z) → scene −y, centred on y = 0.
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, depth / 2, 0);
  return new THREE.Mesh(geometry, material);
}

/**
 * Mayo-Hegar needle driver body. Returns the static body (box lock, shanks, ratchet, rings) and the two
 * jaw groups, each pivoting about y at (±0.035, 0, DRIVER_PIVOT_Z) like the simple model's jaws.
 */
export function buildRealisticDriver(steel: THREE.Material, gold: THREE.Material) {
  const body = new THREE.Group();
  body.name = 'mayo-hegar-driver';
  const jaws: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    // Jaw: tapered blunt jaw with a gold serrated insert on its gripping face.
    const jaw = new THREE.Group();
    jaw.position.set(side * 0.035, 0, DRIVER_PIVOT_Z);
    const tipZ = -DRIVER_JAW_LENGTH;
    const outer = (z: number) => side * (0.02 + 0.035 * ((z - tipZ) / DRIVER_JAW_LENGTH));
    const jawOutline: [number, number][] = [[0, tipZ + 0.01], [outer(tipZ) * 0.8, tipZ], [outer(tipZ + 0.1), tipZ + 0.1], [outer(-0.02), -0.02], [side * 0.03, 0.04], [0, 0.04]];
    jaw.add(plate(jawOutline, DRIVER_THICKNESS, steel));
    const insert = new THREE.Mesh(new THREE.BoxGeometry(0.012, DRIVER_THICKNESS * 0.9, DRIVER_JAW_LENGTH * 0.8), gold);
    insert.position.set(-side * 0.004, 0, tipZ + DRIVER_JAW_LENGTH * 0.42);
    jaw.add(insert);
    // Cross-hatched serrations on the insert.
    for (let z = tipZ + 0.03; z < -0.03; z += 0.025) {
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.016, DRIVER_THICKNESS * 0.92, 0.008), gold);
      ridge.position.set(-side * 0.005, 0, z);
      jaw.add(ridge);
    }
    body.add(jaw);
    jaws.push(jaw);

    // Shank: from the box lock, slightly diverging to the ring, rounded-rectangle section.
    const shankOutline: [number, number][] = [
      [side * 0.012, DRIVER_PIVOT_Z + 0.12], [side * 0.075, DRIVER_PIVOT_Z + 0.12],
      [side * 0.105, 1.6], [side * 0.16, 2.7], [side * 0.2, 3.08], [side * 0.14, 3.1],
      [side * 0.1, 2.7], [side * 0.04, 1.6], [side * 0.012, DRIVER_PIVOT_Z + 0.3],
    ];
    body.add(plate(shankOutline, DRIVER_THICKNESS * 0.85, steel));
    // Ratchet: interlocking teeth on the inner edges near the rings.
    for (let i = 0; i < 4; i++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.05, DRIVER_THICKNESS * 0.5, 0.028), steel);
      const z = 2.55 + i * 0.045;
      tooth.position.set(side * (0.1 + 0.04 * ((z - 1.6) / 1.1)) - side * 0.035, side * 0.012, z);
      tooth.rotation.y = side * 0.5;
      body.add(tooth);
    }
    // Gold finger ring.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS, RING_TUBE, 14, 40), gold);
    ring.rotation.x = Math.PI / 2;
    ring.scale.set(0.9, 1.2, 1);
    ring.position.set(side * RING_CENTRE.x, 0, RING_CENTRE.z);
    body.add(ring);
  }
  // Box lock: the boxed joint around the pivot, with its screw.
  const box = plate([[-0.085, DRIVER_PIVOT_Z - 0.05], [0.085, DRIVER_PIVOT_Z - 0.05], [0.09, DRIVER_PIVOT_Z + 0.14], [-0.09, DRIVER_PIVOT_Z + 0.14]], DRIVER_THICKNESS * 1.15, steel);
  body.add(box);
  const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, DRIVER_THICKNESS * 1.25, 20), steel);
  screw.position.set(0, 0, DRIVER_PIVOT_Z + 0.03);
  body.add(screw);
  return { body, jaws };
}

/** Sections along each forceps arm. */
const FORCEPS_SECTIONS = 96;
/** Forceps length (z), as in the simple model. */
export const FORCEPS_LENGTH = 3.1;

/**
 * Half the broad face (y) of an Adson arm at fraction t from the tip: narrow tip (first third), a
 * shoulder, then the broad grip, tapering to the joined heel.
 */
export function adsonHalfBreadth(t: number) {
  if (t < 0.3) return 0.014 + 0.012 * (t / 0.3);
  if (t < 0.38) return 0.026 + 0.05 * THREE.MathUtils.smoothstep(t, 0.3, 0.38);
  return 0.076 - 0.036 * THREE.MathUtils.smoothstep(t, 0.75, 1);
}

/** Opening gap of one arm's inner face at fraction t (same formula as ForcepsArms, so the tip behaves the same). */
export function forcepsGap(openness: number, t: number) {
  return openness * 0.18 * (1 - t) + 0.085 * Math.sin(Math.PI * t);
}

/** Adson tissue forceps: two spring arms whose ends grip; 8-vertex sections so edges read rounded. */
export class RealisticForcepsArms {
  readonly root = new THREE.Group();
  readonly arms: THREE.Mesh[] = [];
  private lastOpenness = NaN;
  constructor(material: THREE.Material) {
    this.root.name = 'adson-forceps';
    const ringSize = 8;
    for (const side of [-1, 1]) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((FORCEPS_SECTIONS + 1) * ringSize * 3), 3));
      const uv = new Float32Array((FORCEPS_SECTIONS + 1) * ringSize * 2);
      for (let i = 0; i <= FORCEPS_SECTIONS; i++) for (let j = 0; j < ringSize; j++) { uv[(i * ringSize + j) * 2] = j / ringSize; uv[(i * ringSize + j) * 2 + 1] = i / FORCEPS_SECTIONS; }
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const indices: number[] = [];
      for (let i = 0; i < FORCEPS_SECTIONS; i++) for (let j = 0; j < ringSize; j++) {
        const a = i * ringSize + j, b = i * ringSize + ((j + 1) % ringSize), c = a + ringSize, d = b + ringSize;
        indices.push(a, c, b, b, c, d);
      }
      for (let j = 1; j < ringSize - 1; j++) indices.push(0, j + 1, j);
      const end = FORCEPS_SECTIONS * ringSize;
      for (let j = 1; j < ringSize - 1; j++) indices.push(end, end + j, end + j + 1);
      if (side === 1) for (let i = 0; i < indices.length; i += 3) [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
      geometry.setIndex(indices);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.arms.push(mesh);
      this.root.add(mesh);
    }
    this.update(0.65);
  }
  update(openness: number) {
    if (openness === this.lastOpenness) return;
    this.lastOpenness = openness;
    this.arms.forEach((arm, index) => {
      const side = index === 0 ? -1 : 1;
      const position = arm.geometry.getAttribute('position');
      for (let i = 0; i <= FORCEPS_SECTIONS; i++) {
        const t = i / FORCEPS_SECTIONS;
        const z = t * FORCEPS_LENGTH;
        // Teeth (1×2) at the very tip and fine serrations behind them on the inner face.
        const tooth = z < 0.05 ? (side < 0 ? 0.012 : 0.006) * Math.sin((z / 0.05) * Math.PI) : 0;
        const serration = z > 0.05 && z < 0.3 ? 0.003 * Math.sin((z / 0.022) * Math.PI) ** 2 : 0;
        const inner = forcepsGap(openness, t) - tooth + serration;
        // Plate thickness (x): thin at the tip, thicker towards the heel; flutes cut across the grip.
        const flute = t > 0.42 && t < 0.72 ? 0.008 * Math.sin(((t - 0.42) / 0.3) * Math.PI * 9) ** 2 : 0;
        const thick = 0.022 + 0.018 * t - flute;
        const half = adsonHalfBreadth(t);
        const r = Math.min(0.008, half * 0.4, thick * 0.4);
        // Rounded-rectangle section (x from the inner face outward, y across the broad face).
        const corners: [number, number][] = [
          [inner, -half + r], [inner + r, -half], [inner + thick - r, -half], [inner + thick, -half + r],
          [inner + thick, half - r], [inner + thick - r, half], [inner + r, half], [inner, half - r],
        ];
        corners.forEach(([x, y], j) => position.setXYZ(i * 8 + j, side * x, y, z));
      }
      position.needsUpdate = true;
      arm.geometry.computeVertexNormals();
      arm.geometry.computeBoundingSphere();
    });
  }
}
