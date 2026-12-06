/**
 * Case builder, `?caseBuilder=1&bodyModel=mesh`: a real body-part mesh (MakeHuman base mesh, CC0;
 * extracted to `public/models/<site>.json`) instead of the primitive shapes in BodyPartModel.ts.
 *
 * The mesh is at true size (27 mm per scene unit). Its dorsal ridge at the middle of the pad is moved
 * to the pad's top centre, and the pad shows only a strip `STRIP_HALF_WIDTH` either side of the
 * wound; the body part's own skin shows beyond. Display only: physics still uses the full pad.
 * The fitted curvature (`ridge.k`) bends the pad strip to follow the body part's surface.
 */
import * as THREE from 'three';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { woundSpec } from '../gameplay/woundLength';
import { PAD_HALF_BOX_WIDTH, PAD_HALF_LENGTH, PAD_LENGTH } from '../tissue/padGeometry';

/** Half-width of the visible pad strip either side of the wound (case setting `stripMm`, standard 20 mm). */
export const STRIP_HALF_WIDTH = woundSpec().stripHalfWidthMm / SCENE_MM_PER_UNIT;
/** The mesh sits this far below the pad's top so the pad strip is never hidden by it (0.5 mm). */
export const MESH_SINK = 0.5 / SCENE_MM_PER_UNIT;
/** The pad strip's edges end this far under the body's skin, hiding the strip's cut layers (0.7 mm). */
export const EDGE_TUCK = 0.7 / SCENE_MM_PER_UNIT;
/** The body mesh is cut cleanly this far from the pad's centre toward the elbow (scene units, ≈ 105 mm). */
export const ELBOW_CUT_Z = -3.9;
/** Colour of the body mesh's cut end (raw muscle). */
const CUT_FACE_COLOR = 0x9e3b32;
/** Vertices within this distance of z = 0 are used to find the ridge. */
const RIDGE_SLICE_HALF = 0.4;
/** Sites that have an extracted mesh. */
export const MESH_SITES: readonly string[] = ['forearm'];

export interface BodyMeshData { positions: number[]; indices: number[] }
export interface Ridge { x: number; y: number; k: number }



/** Highest y among vertices within RIDGE_SLICE_HALF of z. */
function ridgeHeightAt(positions: ArrayLike<number>, z: number) {
  let top = -Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    if (Math.abs(positions[i + 2] - z) <= RIDGE_SLICE_HALF && positions[i + 1] > top) top = positions[i + 1];
  }
  return top;
}

/** Slope dy/dz of the ridge over the pad's length; the mesh is tilted by −slope so the pad sits level on it. */
export function ridgeSlope(positions: ArrayLike<number>) {
  const near = ridgeHeightAt(positions, -PAD_HALF_LENGTH);
  const far = ridgeHeightAt(positions, PAD_HALF_LENGTH);
  return (far - near) / (2 * PAD_HALF_LENGTH);
}

export function meshBodyRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('bodyModel') === 'mesh';
}

/** Highest surface y of the triangle mesh straight below/above (x, z), or −Infinity if none covers it. */
export function surfaceHeightAt(positions: ArrayLike<number>, indices: ArrayLike<number>, x: number, z: number) {
  let height = -Infinity;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    const ax = positions[a], az = positions[a + 2], bx = positions[b], bz = positions[b + 2], cx = positions[c], cz = positions[c + 2];
    const area = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(area) < 1e-12) continue;
    const u = ((bx - x) * (cz - z) - (cx - x) * (bz - z)) / area;
    const v = ((cx - x) * (az - z) - (ax - x) * (cz - z)) / area;
    const w = 1 - u - v;
    if (u < 0 || v < 0 || w < 0) continue;
    const y = u * positions[a + 1] + v * positions[b + 1] + w * positions[c + 1];
    if (y > height) height = y;
  }
  return height;
}

/** z positions along the pad where the strip's edges are checked against the body's surface. */
const EDGE_SAMPLE_COUNT = 17;

/**
 * Ridge (highest point near z = 0) and the curvature k (y = top − k·x²) that keeps both strip edges
 * at or under the body's surface along the whole pad length, plus EDGE_TUCK.
 */
export function fitRidge(positions: ArrayLike<number>, indices: ArrayLike<number>): Ridge {
  let top = -Infinity;
  let ridgeX = 0;
  for (let i = 0; i < positions.length; i += 3) {
    if (Math.abs(positions[i + 2]) <= RIDGE_SLICE_HALF && positions[i + 1] > top) {
      top = positions[i + 1];
      ridgeX = positions[i];
    }
  }
  top = Math.max(top, surfaceHeightAt(positions, indices, ridgeX, 0));
  let edgeDrop = 0;
  for (let n = 0; n < EDGE_SAMPLE_COUNT; n++) {
    const z = -PAD_HALF_LENGTH + (2 * PAD_HALF_LENGTH * n) / (EDGE_SAMPLE_COUNT - 1);
    for (const side of [-1, 1]) {
      const surface = surfaceHeightAt(positions, indices, ridgeX + side * STRIP_HALF_WIDTH, z);
      if (Number.isFinite(surface)) edgeDrop = Math.max(edgeDrop, top - surface);
    }
  }
  return { x: ridgeX, y: top, k: (edgeDrop + EDGE_TUCK) / (STRIP_HALF_WIDTH * STRIP_HALF_WIDTH) };
}

/** Rotates the points about the z axis (radians, in place). */
export function rollAboutZ(positions: Float32Array, angle: number) {
  const cos = Math.cos(angle), sin = Math.sin(angle);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], y = positions[i + 1];
    positions[i] = x * cos - y * sin;
    positions[i + 1] = x * sin + y * cos;
  }
}

/** Search range and step for the roll that evens out the two sides (radians). */
const MAX_ROLL = 0.6;
const ROLL_STEP = 0.02;

/** Roll about z that makes the skin fall away equally on both sides of the ridge at z = 0. */
export function balancedRoll(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  let bestAngle = 0;
  let bestImbalance = Infinity;
  const trial = new Float32Array(positions.length);
  for (let angle = -MAX_ROLL; angle <= MAX_ROLL + 1e-9; angle += ROLL_STEP) {
    trial.set(positions);
    rollAboutZ(trial, angle);
    let top = -Infinity, ridgeX = 0;
    for (let i = 0; i < trial.length; i += 3) {
      if (Math.abs(trial[i + 2]) <= RIDGE_SLICE_HALF && trial[i + 1] > top) { top = trial[i + 1]; ridgeX = trial[i]; }
    }
    const left = surfaceHeightAt(trial, indices, ridgeX - STRIP_HALF_WIDTH, 0);
    const right = surfaceHeightAt(trial, indices, ridgeX + STRIP_HALF_WIDTH, 0);
    const imbalance = Math.abs(left - right);
    if (Number.isFinite(imbalance) && imbalance < bestImbalance) { bestImbalance = imbalance; bestAngle = angle; }
  }
  return bestAngle;
}

/** Length of one texture tile across the arm (scene units): the pad half's width, as on the pad. */
const TEXTURE_TILE_WIDTH = PAD_HALF_BOX_WIDTH;
/** Slice thickness along z for finding the arm's axis when wrapping the texture (scene units). */
const WRAP_SLICE = 0.25;

/**
 * Texture u as arc length around the arm (about each z slice's centre), so the skin texture wraps
 * the sides instead of streaking. On top of the ridge (x ≈ 0) it matches the pad's planar u = x / tile.
 */
export function wrapUs(positions: ArrayLike<number>, uvs: Float32Array) {
  const sums = new Map<number, { x: number; y: number; n: number }>();
  const sliceOf = (z: number) => Math.round(z / WRAP_SLICE);
  for (let i = 0; i < positions.length; i += 3) {
    const key = sliceOf(positions[i + 2]);
    const sum = sums.get(key) ?? { x: 0, y: 0, n: 0 };
    sum.x += positions[i]; sum.y += positions[i + 1]; sum.n++;
    sums.set(key, sum);
  }
  for (let i = 0; i < positions.length / 3; i++) {
    const sum = sums.get(sliceOf(positions[i * 3 + 2]))!;
    const dx = positions[i * 3] - sum.x / sum.n;
    const dy = positions[i * 3 + 1] - sum.y / sum.n;
    uvs[i * 2] = (Math.atan2(dx, dy) * Math.hypot(dx, dy)) / TEXTURE_TILE_WIDTH;
  }
}

/** Half-width of the hole cut in the body mesh along the wound (8 mm). */
export const WOUND_HOLE_HALF_WIDTH = 8 / SCENE_MM_PER_UNIT;
/** Triangles within this margin of the strip are split (scene units) so the hole's edge is fine-grained. */
const SPLIT_MARGIN = 0.4;
/** Times the triangles near the strip are split into four. */
const SPLIT_LEVELS = 2;

/** Splits each triangle with a vertex near the pad strip into four (midpoints), SPLIT_LEVELS times. */
export function splitNearStrip(positions: number[], indices: number[]) {
  const near = (v: number) => Math.abs(positions[v * 3]) <= STRIP_HALF_WIDTH + SPLIT_MARGIN && Math.abs(positions[v * 3 + 2]) <= PAD_HALF_LENGTH + SPLIT_MARGIN;
  let current = indices;
  for (let level = 0; level < SPLIT_LEVELS; level++) {
    const midpoints = new Map<string, number>();
    const midpoint = (a: number, b: number) => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      let index = midpoints.get(key);
      if (index === undefined) {
        index = positions.length / 3;
        for (let c = 0; c < 3; c++) positions.push((positions[a * 3 + c] + positions[b * 3 + c]) / 2);
        midpoints.set(key, index);
      }
      return index;
    };
    const next: number[] = [];
    for (let t = 0; t < current.length; t += 3) {
      const [a, b, c] = [current[t], current[t + 1], current[t + 2]];
      if (!near(a) && !near(b) && !near(c)) { next.push(a, b, c); continue; }
      const ab = midpoint(a, b), bc = midpoint(b, c), ca = midpoint(c, a);
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    current = next;
  }
  return current;
}

/**
 * Triangles of the body mesh except those touching the band |x| ≤ WOUND_HOLE_HALF_WIDTH, |z| ≤ pad half
 * length and lying wholly under the pad strip. The body's skin lies just under the pad, so without the
 * hole it would fill the open wound instead of the pad's layers; the strip covers the hole.
 */
export function outsidePadStrip(positions: ArrayLike<number>, indices: ArrayLike<number>) {
  const inBand = (v: number) => Math.abs(positions[v * 3]) <= WOUND_HOLE_HALF_WIDTH && Math.abs(positions[v * 3 + 2]) <= PAD_HALF_LENGTH;
  const underStrip = (v: number) => Math.abs(positions[v * 3]) <= STRIP_HALF_WIDTH && Math.abs(positions[v * 3 + 2]) <= PAD_HALF_LENGTH;
  const kept: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
    if ((inBand(a) || inBand(b) || inBand(c)) && underStrip(a) && underStrip(b) && underStrip(c)) continue;
    kept.push(a, b, c);
  }
  return kept;
}

/** Geometry with the ridge moved to (0, padTop − MESH_SINK), planar texture coordinates matching the pad's. */
export function placedGeometry(data: BodyMeshData, padTop: number) {
  const positions = Float32Array.from(data.positions);
  rollAboutZ(positions, balancedRoll(positions, data.indices));
  const slope = ridgeSlope(positions);
  for (let i = 0; i < positions.length; i += 3) positions[i + 1] -= slope * positions[i + 2];
  const ridge = fitRidge(positions, data.indices);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] -= ridge.x;
    positions[i + 1] += padTop - MESH_SINK - ridge.y;
  }
  const grown = Array.from(positions);
  const indices = outsidePadStrip(grown, splitNearStrip(grown, data.indices));
  const placed = Float32Array.from(grown);
  const uvs = new Float32Array((placed.length / 3) * 2);
  for (let i = 0; i < placed.length / 3; i++) uvs[i * 2 + 1] = (PAD_HALF_LENGTH - placed[i * 3 + 2]) / PAD_LENGTH;
  wrapUs(placed, uvs);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(placed, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(placed.length).fill(1), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, ridge };
}

/** Planes that keep only |x| ≤ STRIP_HALF_WIDTH of the pad visible. */
export function stripClippingPlanes() {
  return [new THREE.Plane(new THREE.Vector3(1, 0, 0), STRIP_HALF_WIDTH), new THREE.Plane(new THREE.Vector3(-1, 0, 0), STRIP_HALF_WIDTH)];
}

export async function loadMeshBodyPart(siteId: string, padTop: number, skin: THREE.Material) {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  const response = await fetch(`${base}models/${siteId}.json`);
  if (!response.ok) throw new Error(`body mesh ${siteId}: HTTP ${response.status}`);
  const { geometry, ridge } = placedGeometry(await response.json() as BodyMeshData, padTop);
  const mesh = new THREE.Mesh(geometry, skin);
  mesh.name = `body-mesh-${siteId}`;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return { mesh, ridge };
}

/**
 * Adds the mesh to `root` (the tissue patch), clips the pad's materials to the strip and reports the
 * fitted curvature. Returns false (and does nothing) when the site has no mesh.
 */
export function mountMeshBody(root: THREE.Object3D, siteId: string, padTop: number, skin: THREE.Material, setCurvature: (k: number) => void) {
  if (!MESH_SITES.includes(siteId)) return false;
  const planes = stripClippingPlanes();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of [object.material].flat() as THREE.Material[]) material.clippingPlanes = planes;
  });
  loadMeshBodyPart(siteId, padTop, skin.clone()).then(({ mesh, ridge }) => {
    // A clean cut just below the elbow instead of the extraction's ragged edge.
    (mesh.material as THREE.Material).clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 0, 1), -ELBOW_CUT_Z)];
    root.add(mesh);
    // Looking into the cut end shows the mesh's back faces: draw them as a flat flesh-coloured cut face.
    const cutFace = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: CUT_FACE_COLOR, side: THREE.BackSide, clippingPlanes: (mesh.material as THREE.Material).clippingPlanes }));
    cutFace.name = `${mesh.name}-cut`;
    root.add(cutFace);
    setCurvature(ridge.k);
  }).catch(error => console.warn('[bodyModel=mesh]', error));
  return true;
}
