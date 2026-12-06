import * as THREE from 'three';
import { BASE_LOOK } from '../environments/siteBase';
import { PAD_HALF_LENGTH, PAD_HALF_WIDTH } from '../tissue/padGeometry';

/**
 * The body part the practice pad sits in (case builder, Lance 2026-12-05: "the suturing pad should
 * be integrated a little better and should just look like an incision of that body part"). Each site
 * is one cross-section profile extruded along the wound (z): its top follows the pad's own curvature
 * (y = top − k·x², the same k as the pad), then rounds down the sides. Along the pad the skin shell has
 * a pad-shaped notch, so the pad sits flush in it and its box edges are hidden; beyond the pad the
 * shell is whole. The shell uses the pad's skin material, so pad and body part read as one surface.
 * At the cut ends of the body part the nested layers (skin, fat, muscle, bone) stand slightly proud.
 * Display only: the needle, thread and wound physics still use the pad. Shapes are illustrative.
 */
export interface BodyPartSpec {
  /** Half-width of the body part across the wound (scene units). */
  halfWidth: number;
  /** How far the sides round down below the pad's edge before the underside (scene units). */
  sideDrop: number;
  /** Depth of the underside below the sides (scene units). */
  underside: number;
  /** Length along the wound (scene units). */
  length: number;
  /** Layer thicknesses at this site (scene units, 27 mm per unit; illustrative). */
  layers: LayerThickness;
  /** Hand only: finger stubs past the far end. */
  fingers?: boolean;
}

/** Layer thicknesses from the outside in (scene units); bone fills the rest. */
export interface LayerThickness {
  skin: number;
  fat: number;
  muscle: number;
}

// Thin skin and fat on the hand and face, a thick fat layer on the back, a thin scalp over the skull.
// Relative, illustrative values, not measurements.
export const BODY_PARTS: Readonly<Record<string, BodyPartSpec>> = {
  forearm: { halfWidth: 3.6, sideDrop: 1.6, underside: 2.2, length: 8, layers: { skin: 0.3, fat: 0.55, muscle: 1.0 } },
  fragile: { halfWidth: 3.6, sideDrop: 1.6, underside: 2.2, length: 8, layers: { skin: 0.18, fat: 0.35, muscle: 0.9 } },
  hand: { halfWidth: 3.3, sideDrop: 0.7, underside: 0.9, length: 5, layers: { skin: 0.2, fat: 0.15, muscle: 0.3 }, fingers: true },
  scalp: { halfWidth: 5.5, sideDrop: 2.5, underside: 3, length: 9, layers: { skin: 0.35, fat: 0.25, muscle: 0.15 } },
  face: { halfWidth: 4.2, sideDrop: 1.8, underside: 2, length: 7, layers: { skin: 0.2, fat: 0.45, muscle: 0.35 } },
  back: { halfWidth: 6, sideDrop: 1.2, underside: 1.5, length: 9, layers: { skin: 0.5, fat: 1.1, muscle: 1.3 } },
};

/** The practice pad's footprint (TissuePatch): half-width across, half-length along the wound, bottom. */
export const PAD = { halfWidth: PAD_HALF_WIDTH, halfLength: PAD_HALF_LENGTH, bottom: 0.02 } as const;

const LAYER_COLORS = { fat: 0xf0d58c, muscle: BASE_LOOK.muscle.color, bone: BASE_LOOK.bone.color } as const;
/** How far each inner layer stands proud of the one outside it at the cut ends (scene units). */
const END_STEP = 0.12;
/** How far the notch's rim reaches under the pad's edge, and how far below the pad's top (scene units). */
const RIM_TUCK = 0.03;
const RIM_SINK = 0.004;
/** Points along each curved part of the outline. */
const CURVE_POINTS = 24;
/** Finger stubs on the hand: count, radius, length (scene units). */
const FINGER_COUNT = 4;
const FINGER_RADIUS = 0.3;
const FINGER_LENGTH = 2.2;

export function bodyPartFor(siteId: string | undefined): BodyPartSpec {
  return (siteId && BODY_PARTS[siteId]) || BODY_PARTS.forearm;
}

/**
 * The cross-section outline (counter-clockwise), with the top at `top − k·x²` over the pad.
 * `notch` cuts the pad's footprint out of the top (down to the pad's bottom); `inset` shrinks the
 * outline toward the body part's centre for the inner layers.
 */
export function bodyOutline(spec: BodyPartSpec, top: number, k: number, notch: boolean, inset = 0) {
  const W = PAD.halfWidth;
  const A = spec.halfWidth;
  const edgeY = top - k * W * W;
  const sideY = edgeY - spec.sideDrop;
  const points: THREE.Vector2[] = [];
  // Underside: half-ellipse from the right side round to the left.
  for (let i = 0; i <= CURVE_POINTS; i++) {
    const t = (i / CURVE_POINTS) * Math.PI;
    points.push(new THREE.Vector2(A * Math.cos(t), sideY - spec.underside * Math.sin(t)));
  }
  // Left side: quarter-ellipse up from (−A, sideY) to the pad's edge (−W, edgeY).
  for (let i = 1; i <= CURVE_POINTS; i++) {
    const t = (i / CURVE_POINTS) * (Math.PI / 2);
    points.push(new THREE.Vector2(-W - (A - W) * Math.cos(t), sideY + spec.sideDrop * Math.sin(t)));
  }
  // Top across the pad: the pad's curved surface, or the notch the pad sits in.
  const surfaceY = notch ? PAD.bottom : top;
  // The notch's rim tucks just under the pad's edge (RIM_TUCK wide, RIM_SINK down) so no hairline
  // gap shows between the pad and the surrounding skin.
  const tuck = W - RIM_TUCK;
  if (notch) points.push(new THREE.Vector2(-tuck, top - RIM_SINK - k * tuck * tuck), new THREE.Vector2(-tuck, PAD.bottom - k * W * W));
  for (let i = 1; i < CURVE_POINTS; i++) {
    const x = (notch ? -tuck : -W) + (2 * (notch ? tuck : W) * i) / CURVE_POINTS;
    points.push(new THREE.Vector2(x, surfaceY - k * x * x));
  }
  if (notch) points.push(new THREE.Vector2(tuck, PAD.bottom - k * W * W), new THREE.Vector2(tuck, top - RIM_SINK - k * tuck * tuck));
  // Right side: quarter-ellipse down from (W, edgeY) to (A, sideY).
  for (let i = 0; i < CURVE_POINTS; i++) {
    const t = (i / CURVE_POINTS) * (Math.PI / 2);
    points.push(new THREE.Vector2(W + (A - W) * Math.sin(t), sideY + spec.sideDrop * Math.cos(t)));
  }
  if (inset <= 0) return points;
  // Inner layers: shrink toward the centre of the cross-section.
  const centre = new THREE.Vector2(0, sideY - spec.underside / 2);
  const height = top - (sideY - spec.underside);
  const scale = Math.max(0.15, 1 - (2 * inset) / height);
  return points.map((p) => p.clone().sub(centre).multiplyScalar(scale).add(centre));
}

function extrude(outline: THREE.Vector2[], z0: number, z1: number, material: THREE.Material, name: string) {
  const geometry = new THREE.ExtrudeGeometry(new THREE.Shape(outline), { depth: z1 - z0, bevelEnabled: false, curveSegments: 1 });
  geometry.translate(0, 0, z0);
  whiteVertexColors(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

/**
 * Builds the body part around a pad whose skin surface is at `top` with curvature `k`. `skin` is
 * the pad's skin material, reused so the two read as one surface.
 */
export function buildBodyPart(spec: BodyPartSpec, top: number, k: number, skin: THREE.Material) {
  const root = new THREE.Group();
  root.name = 'body-part';
  const half = spec.length / 2;
  // Skin shell: whole beyond the pad, notched along it so the pad sits flush.
  const whole = bodyOutline(spec, top, k, false);
  root.add(padAlignedUvs(extrude(whole, -half, -PAD.halfLength, skin, 'body-skin')));
  root.add(padAlignedUvs(extrude(bodyOutline(spec, top, k, true), -PAD.halfLength, PAD.halfLength, skin, 'body-skin-notched')));
  root.add(padAlignedUvs(extrude(whole, PAD.halfLength, half, skin, 'body-skin')));
  // Inner layers, shown at the cut ends (each a little proud of the one outside it).
  const t = spec.layers;
  const insets = { fat: t.skin, muscle: t.skin + t.fat, bone: t.skin + t.fat + t.muscle } as const;
  (['fat', 'muscle', 'bone'] as const).forEach((name, i) => {
    const step = (i + 1) * END_STEP;
    const material = new THREE.MeshStandardMaterial({ color: LAYER_COLORS[name], roughness: name === 'bone' ? 0.75 : 0.6 });
    root.add(extrude(bodyOutline(spec, top, k, false, insets[name]), -half - step, half + step, material, `body-${name}`));
  });
  if (spec.fingers) root.add(buildFingers(spec, top, skin));
  return root;
}

/** Finger stubs past the hand's far end (+z), slightly curled down. Illustrative. */
function buildFingers(spec: BodyPartSpec, top: number, skin: THREE.Material) {
  const group = new THREE.Group();
  group.name = 'body-fingers';
  const spread = (spec.halfWidth * 1.5) / FINGER_COUNT;
  for (let i = 0; i < FINGER_COUNT; i++) {
    const finger = new THREE.Mesh(whiteVertexColors(new THREE.CapsuleGeometry(FINGER_RADIUS, FINGER_LENGTH, 6, 16)), skin);
    finger.rotation.x = Math.PI / 2 + 0.25;
    finger.position.set((i - (FINGER_COUNT - 1) / 2) * spread, top - spec.sideDrop * 0.4, spec.length / 2 + FINGER_LENGTH / 2);
    finger.name = 'body-finger';
    group.add(finger);
  }
  return group;
}

/** The pad's skin material tints by vertex colour (fresh wound edges); the body part stays untinted. */
function whiteVertexColors<G extends THREE.BufferGeometry>(geometry: G) {
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  return geometry;
}

/** Gap between the pad's two halves at the wound (TissuePatch boxes start 0.05 from the centre). */
const PAD_HALF_GAP = 0.05;

/**
 * Texture coordinates continuing the pad's own (each half's top face runs u 0→1 across its width and
 * v 1→0 along z), so the skin pattern carries on across the join instead of changing scale there.
 */
export function padAlignedUvs(mesh: THREE.Mesh) {
  const position = mesh.geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  const halfWidth = PAD.halfWidth - PAD_HALF_GAP;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    uv[i * 2] = x >= 0 ? (x - PAD_HALF_GAP) / halfWidth : (x + PAD.halfWidth) / halfWidth;
    uv[i * 2 + 1] = (PAD.halfLength - position.getZ(i)) / (2 * PAD.halfLength);
  }
  mesh.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  smoothSideNormals(mesh.geometry);
  return mesh;
}

/**
 * ExtrudeGeometry shades each strip of the outline flat, which showed a shading line where the shell
 * meets the pad's smooth top. Average the side faces' normals over vertices at the same position;
 * the flat end caps (ExtrudeGeometry's first group) keep their own normals.
 */
function smoothSideNormals(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const sides = geometry.groups[1];
  if (!sides) return;
  const key = (i: number) => `${position.getX(i).toFixed(4)},${position.getY(i).toFixed(4)},${position.getZ(i).toFixed(4)}`;
  const sums = new Map<string, THREE.Vector3>();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = sides.start; i < sides.start + sides.count; i += 3) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1);
    c.fromBufferAttribute(position, i + 2);
    const face = c.clone().sub(b).cross(a.clone().sub(b)).normalize();
    for (let j = i; j < i + 3; j++) {
      const k = key(j);
      sums.set(k, (sums.get(k) ?? new THREE.Vector3()).add(face));
    }
  }
  for (let i = sides.start; i < sides.start + sides.count; i++) {
    const n = sums.get(key(i))!.clone().normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  normal.needsUpdate = true;
}
