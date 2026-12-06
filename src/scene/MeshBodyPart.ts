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

/** Half-width of the visible pad strip either side of the wound: 20 mm. */
export const STRIP_HALF_WIDTH = 20 / SCENE_MM_PER_UNIT;
/** The mesh sits this far below the pad's top so the pad strip is never hidden by it (0.5 mm). */
export const MESH_SINK = 0.5 / SCENE_MM_PER_UNIT;
/** The pad strip's edges end this far under the body's skin, hiding the strip's cut layers (0.7 mm). */
export const EDGE_TUCK = 0.7 / SCENE_MM_PER_UNIT;
/** The body mesh is cut cleanly this far from the pad's centre toward the elbow (scene units, ≈ 105 mm). */
export const ELBOW_CUT_Z = -3.9;
/** Vertices within this distance of z = 0 are used to find the ridge. */
const RIDGE_SLICE_HALF = 0.4;
/** Sites that have an extracted mesh. */
export const MESH_SITES: readonly string[] = ['forearm'];

export interface BodyMeshData { positions: number[]; indices: number[] }
export interface Ridge { x: number; y: number; k: number }

/** Half the pad's length (scene units): the ridge is levelled between z = ±PAD_HALF_LENGTH. */
const PAD_HALF_LENGTH = 1.675;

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

/** Highest surface point near z = 0, and the curvature k (y = top − k·x²) through the strip's edges. */
export function fitRidge(positions: ArrayLike<number>): Ridge {
  let top = -Infinity;
  let ridgeX = 0;
  for (let i = 0; i < positions.length; i += 3) {
    if (Math.abs(positions[i + 2]) <= RIDGE_SLICE_HALF && positions[i + 1] > top) {
      top = positions[i + 1];
      ridgeX = positions[i];
    }
  }
  const drops: number[] = [];
  for (const side of [-1, 1]) {
    const edgeX = ridgeX + side * STRIP_HALF_WIDTH;
    let best = Infinity;
    let edgeY = top;
    for (let i = 0; i < positions.length; i += 3) {
      if (Math.abs(positions[i + 2]) > RIDGE_SLICE_HALF || positions[i + 1] < top - 2 * STRIP_HALF_WIDTH) continue;
      const distance = Math.abs(positions[i] - edgeX);
      if (distance < best) { best = distance; edgeY = positions[i + 1]; }
    }
    drops.push(top - edgeY);
  }
  // The steeper side sets k, plus EDGE_TUCK, so both strip edges end just under the body's skin.
  const edgeDrop = Math.max(0, drops[0], drops[1]) + EDGE_TUCK;
  return { x: ridgeX, y: top, k: edgeDrop / (STRIP_HALF_WIDTH * STRIP_HALF_WIDTH) };
}

/** Geometry with the ridge moved to (0, padTop − MESH_SINK), planar texture coordinates matching the pad's. */
export function placedGeometry(data: BodyMeshData, padTop: number) {
  const positions = Float32Array.from(data.positions);
  const slope = ridgeSlope(positions);
  for (let i = 0; i < positions.length; i += 3) positions[i + 1] -= slope * positions[i + 2];
  const ridge = fitRidge(positions);
  const uvs = new Float32Array((positions.length / 3) * 2);
  for (let i = 0; i < positions.length / 3; i++) {
    positions[i * 3] -= ridge.x;
    positions[i * 3 + 1] += padTop - MESH_SINK - ridge.y;
    uvs[i * 2] = positions[i * 3] / 2.62;
    uvs[i * 2 + 1] = (1.675 - positions[i * 3 + 2]) / 3.35;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(positions.length).fill(1), 3));
  geometry.setIndex(data.indices);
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
    (mesh.material as THREE.Material).side = THREE.DoubleSide;
    root.add(mesh);
    setCurvature(ridge.k);
  }).catch(error => console.warn('[bodyModel=mesh]', error));
  return true;
}
