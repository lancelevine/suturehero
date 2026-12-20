/**
 * Case builder, `?caseBuilder=1&bodyModel=mesh`: a real body-part mesh (MakeHuman base mesh, CC0;
 * extracted to `public/models/<site>.json`) instead of the primitive shapes in BodyPartModel.ts.
 *
 * Each site with a mesh has a placement in `public/models/sites.json` (`SitePlacement`): the mesh file,
 * the point on its skin where the wound's centre goes, the skin's outward normal there and the wound's
 * direction, all in the mesh's own coordinates. Adding a body part = a mesh file + one manifest entry.
 *
 * The mesh is at true size (27 mm per scene unit). The placement point goes to the pad's top centre,
 * and the pad shows only a strip `STRIP_HALF_WIDTH` either side of the wound; the body part's own skin
 * shows beyond. Physics stays on the pad. The fitted curvature (`ridge.k`) bends the pad strip to follow
 * the body part's surface.
 */
import { nearestCut, woundLayoutRequested, type WoundLayout } from '../tissue/woundLayout';
import { buildSkinField, skinShapeFieldRequested, type SkinField } from '../tissue/skinHeightField';
import * as THREE from 'three';
import { cutCapGeometry } from './cutCap';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { woundSpec } from '../gameplay/woundLength';
import { beginSceneLoad } from './sceneReadiness';
import { PAD_HALF_BOX_WIDTH, PAD_HALF_LENGTH, PAD_LENGTH } from '../tissue/padGeometry';

/** Half-width of the visible pad strip either side of the wound (case setting `stripMm`, standard 20 mm). */
export const STRIP_HALF_WIDTH = woundSpec().stripHalfWidthMm / SCENE_MM_PER_UNIT;
/** The mesh sits this far below the pad's top so the pad strip is never hidden by it (0.5 mm). */
export const MESH_SINK = 0.5 / SCENE_MM_PER_UNIT;
/** With the measured skin field (`skinShape=field`) the body sits this far under the pad top (0.05 mm), so the pad draws over it. */
export const FIELD_SINK = 0.05 / SCENE_MM_PER_UNIT;
/** The pad strip's edges end this far under the body's skin, hiding the strip's cut layers (0.7 mm). */
export const EDGE_TUCK = 0.7 / SCENE_MM_PER_UNIT;
/** Colour of the body mesh's cut end (raw muscle). */
const CUT_FACE_COLOR = 0x9e3b32;
/** The cut face is drawn only this far past the cut plane into the mesh (scene units, ≈ 40 mm). */
const CUT_FACE_DEPTH = 1.5;
/** Colour of the body's inside where it shows through small openings (beside the tucked strip edge, eye sockets, open edges): shaded skin, so they do not show the background as dark seams. */
const INTERIOR_COLOR = 0x8f5f4d;
/** Vertices within this distance of z = 0 are used to find the ridge. */
const RIDGE_SLICE_HALF = 0.4;
export interface BodyMeshData { positions: number[]; indices: number[] }
type Vec3 = [number, number, number];
/** Where the wound goes on a body mesh (public/models/sites.json), in the mesh's own coordinates. */
export interface SitePlacement {
  /** Mesh file in public/models/. */
  mesh: string;
  /** Point on the skin under the wound's centre. */
  anchor: Vec3;
  /** Skin's outward normal at the anchor. */
  normal: Vec3;
  /** Direction the wound runs (projected onto the skin's tangent plane). */
  direction: Vec3;
  /** Optional clean cut across the mesh (its own coordinates): only the side `normal` points to is drawn. */
  cut?: { point: Vec3; normal: Vec3 };
}

/** The wound frame of a placement: maps mesh points (and directions) into it. */
export function placementFrame(placement: SitePlacement) {
  const up = new THREE.Vector3(...placement.normal).normalize();
  const along = new THREE.Vector3(...placement.direction);
  along.addScaledVector(up, -along.dot(up)).normalize();
  const across = new THREE.Vector3().crossVectors(up, along);
  const anchor = new THREE.Vector3(...placement.anchor);
  const direction = (v: THREE.Vector3) => new THREE.Vector3(v.dot(across), v.dot(up), v.dot(along));
  const point = (v: THREE.Vector3) => direction(v.clone().sub(anchor));
  return { point, direction };
}

/** The placement's cut as a plane in the wound frame, or null. */
export function cutPlane(placement: SitePlacement) {
  if (!placement.cut) return null;
  const frame = placementFrame(placement);
  const normal = frame.direction(new THREE.Vector3(...placement.cut.normal).normalize());
  return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, frame.point(new THREE.Vector3(...placement.cut.point)));
}

/**
 * Moves the mesh into the wound's frame, in place: anchor → origin, normal → +y, direction → +z.
 */
export function placeInFrame(positions: Float32Array, placement: SitePlacement) {
  const frame = placementFrame(placement);
  const point = new THREE.Vector3();
  for (let i = 0; i < positions.length; i += 3) {
    const placed = frame.point(point.set(positions[i], positions[i + 1], positions[i + 2]));
    positions[i] = placed.x;
    positions[i + 1] = placed.y;
    positions[i + 2] = placed.z;
  }
}
/** Pad bend: y = y − k·x² − kAlong·z² (across and along the wound). */
export interface Ridge { x: number; y: number; k: number; kAlong: number }

/** Below this drop at the pad's ends (0.5 mm) the skin counts as level along the wound (kAlong = 0). */
const LEVEL_ALONG = 0.5 / SCENE_MM_PER_UNIT;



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
 * Ridge (highest point near z = 0) and the pad bend that keeps the strip at or under the body's
 * surface: kAlong lowers the pad's ends to the skin when it falls away along the wound (a dome such
 * as the scalp), then k bends the strip's edges down under it, each plus EDGE_TUCK.
 */
export function fitRidge(positions: ArrayLike<number>, indices: ArrayLike<number>, fixedX?: number): Ridge {
  let top = -Infinity;
  let ridgeX = fixedX ?? 0;
  if (fixedX === undefined) {
    for (let i = 0; i < positions.length; i += 3) {
      if (Math.abs(positions[i + 2]) <= RIDGE_SLICE_HALF && positions[i + 1] > top) {
        top = positions[i + 1];
        ridgeX = positions[i];
      }
    }
  }
  top = Math.max(top, surfaceHeightAt(positions, indices, ridgeX, 0));
  let endDrop = 0;
  for (const end of [-1, 1]) {
    const surface = surfaceHeightAt(positions, indices, ridgeX, end * PAD_HALF_LENGTH);
    if (Number.isFinite(surface)) endDrop = Math.max(endDrop, top - surface);
  }
  const kAlong = endDrop > LEVEL_ALONG ? (endDrop + EDGE_TUCK) / (PAD_HALF_LENGTH * PAD_HALF_LENGTH) : 0;
  let edgeDrop = 0;
  for (let n = 0; n < EDGE_SAMPLE_COUNT; n++) {
    const z = -PAD_HALF_LENGTH + (2 * PAD_HALF_LENGTH * n) / (EDGE_SAMPLE_COUNT - 1);
    for (const side of [-1, 1]) {
      const surface = surfaceHeightAt(positions, indices, ridgeX + side * STRIP_HALF_WIDTH, z);
      if (Number.isFinite(surface)) edgeDrop = Math.max(edgeDrop, top - kAlong * z * z - surface);
    }
  }
  return { x: ridgeX, y: top, k: (edgeDrop + EDGE_TUCK) / (STRIP_HALF_WIDTH * STRIP_HALF_WIDTH), kAlong };
}

/** Length of one texture tile across the arm (scene units): the pad half's width, as on the pad. */
export const TEXTURE_TILE_WIDTH = PAD_HALF_BOX_WIDTH;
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
/** The standard straight wound's band, opened in the body under the wound. */
function straightWoundBand(x: number, z: number) {
  return Math.abs(x) <= WOUND_HOLE_HALF_WIDTH && Math.abs(z) <= WOUND_HOLE_HALF_LENGTH;
}
/** The complex wound's opening in the body stops this far inside the strip's edges (scene units, 2 mm). */
const COMPLEX_HOLE_MARGIN = 2 / SCENE_MM_PER_UNIT;
/** A generated complex wound's band: within WOUND_HOLE_HALF_WIDTH of any of its cut lines (woundShape=…). */
function complexWoundBand(layout: WoundLayout) {
  // Only under the strip: past its sides the cut skin is clipped away, so an opening there would show.
  const reach = WOUND_HOLE_HALF_WIDTH * SCENE_MM_PER_UNIT;
  return (x: number, z: number) => Math.abs(x) <= STRIP_HALF_WIDTH - COMPLEX_HOLE_MARGIN && Math.abs(z) <= PAD_HALF_LENGTH - COMPLEX_HOLE_MARGIN && nearestCut(layout, x * SCENE_MM_PER_UNIT, z * SCENE_MM_PER_UNIT).distance <= reach;
}
/** The wound band opens only along the wound plus this margin (scene units, 3 mm) at each end, not the whole pad,
 * so the body's skin stays past the wound ends (an opening there showed as a notch in the outline). */
const WOUND_HOLE_END_MARGIN = 3 / SCENE_MM_PER_UNIT;
const WOUND_HOLE_HALF_LENGTH = Math.min(PAD_HALF_LENGTH, woundSpec().halfLength + WOUND_HOLE_END_MARGIN);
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
 * Triangles of the body mesh, minus those under the pad strip that would hide it: any touching the
 * wound band (|x| ≤ WOUND_HOLE_HALF_WIDTH), so the open wound shows the pad's layers, and any lying
 * below the pad's surface `padY(x, z)`, so the hole ends where the skin meets the pad (no crevice).
 * Triangles where the skin is above the pad stay, covering the strip's edges.
 */
export function outsidePadStrip(positions: ArrayLike<number>, indices: ArrayLike<number>, padY: (x: number, z: number) => number = () => Infinity, inWound: (x: number, z: number) => boolean = straightWoundBand) {
  const x = (v: number) => positions[v * 3];
  const z = (v: number) => positions[v * 3 + 2];
  const inBand = (v: number) => inWound(x(v), z(v));
  const underStrip = (v: number) => Math.abs(x(v)) <= STRIP_HALF_WIDTH && Math.abs(z(v)) <= PAD_HALF_LENGTH;
  const belowPad = (v: number) => positions[v * 3 + 1] <= padY(x(v), z(v));
  const kept: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t], indices[t + 1], indices[t + 2]];
    const coveredByStrip = underStrip(a) && underStrip(b) && underStrip(c);
    const hidesStrip = inBand(a) || inBand(b) || inBand(c) || (belowPad(a) && belowPad(b) && belowPad(c));
    if (coveredByStrip && hidesStrip) continue;
    kept.push(a, b, c);
  }
  return kept;
}

/** Skin vertices within this depth (scene units) under the pad, or anywhere above it, count as top skin for sealing. */
const SEAL_DEPTH = 3 * EDGE_TUCK;

/**
 * Closes the slit between the skin and the strip: the skin left at the hole's rim (kept vertices over
 * the strip) stands up to EDGE_TUCK above the tucked strip edge, so from an angle you could look under
 * it. Those rim vertices are lowered onto the pad surface, so the skin slopes down and meets the strip.
 */
export function sealStripEdge(positions: number[], indices: ArrayLike<number>, padY: (x: number, z: number) => number) {
  const rim = new Set<number>();
  for (let t = 0; t < indices.length; t++) rim.add(indices[t]);
  for (const v of rim) {
    const x = positions[v * 3];
    const z = positions[v * 3 + 2];
    // 1 over the strip, fading to 0 SEAL_BLEND outside it, so the skin bevels smoothly instead of stepping.
    const outside = Math.max(Math.abs(x) - STRIP_HALF_WIDTH, Math.abs(z) - PAD_HALF_LENGTH, 0);
    const weight = 1 - outside / SEAL_BLEND;
    if (weight <= 0) continue;
    const edgeX = Math.sign(x) * Math.min(Math.abs(x), STRIP_HALF_WIDTH);
    const edgeZ = Math.sign(z) * Math.min(Math.abs(z), PAD_HALF_LENGTH);
    const target = padY(edgeX, edgeZ) - SEAL_GAP;
    const height = positions[v * 3 + 1] - target;
    if (height <= 0 || height > SEAL_MAX_STEP || (outside === 0 && height < -SEAL_DEPTH)) continue;
    const smooth = weight * weight * (3 - 2 * weight);
    positions[v * 3 + 1] -= smooth * height;
  }
}
/** Width (scene units, 6 mm) of the bevel outside the strip over which the lowered skin blends back to the body. */
const SEAL_BLEND = 6 / SCENE_MM_PER_UNIT;
/** Rim skin more than this (scene units, 6 mm) above the strip is left alone: lowering it would carve a visible pit. */
const SEAL_MAX_STEP = 6 / SCENE_MM_PER_UNIT;
/** How far under the pad surface a sealed rim vertex is put, so the pad draws over it without z-fighting. */
const SEAL_GAP = 0.005;

/** Points across and along the strip where the fit error is measured. */
const FIT_SAMPLES = 9;

/**
 * How far (scene units) the bent pad strip (y = top − k·x²) rises above the body's skin anywhere over
 * the strip (y = top − k·x² − kAlong·z²), with the mesh in the wound frame; where the strip is under the skin it is hidden,
 * so that does not count. The pad bends only across the wound, so a wound
 * that runs around a limb (skin curving away along the wound) fits badly.
 */
export function fitError(positions: ArrayLike<number>, indices: ArrayLike<number>, ridge: Ridge) {
  let worst = 0;
  for (let i = 0; i < FIT_SAMPLES; i++) {
    for (let j = 0; j < FIT_SAMPLES; j++) {
      const x = -STRIP_HALF_WIDTH + (2 * STRIP_HALF_WIDTH * i) / (FIT_SAMPLES - 1);
      const z = -PAD_HALF_LENGTH + (2 * PAD_HALF_LENGTH * j) / (FIT_SAMPLES - 1);
      const surface = surfaceHeightAt(positions, indices, x, z);
      if (Number.isFinite(surface)) worst = Math.max(worst, ridge.y - ridge.k * x * x - ridge.kAlong * z * z - surface);
    }
  }
  return worst;
}

/** Fit of a placement without building geometry: curvature and how far the strip stands proud of the skin (mm). */
export function placementFit(data: BodyMeshData, placement: SitePlacement) {
  const positions = Float32Array.from(data.positions);
  placeInFrame(positions, placement);
  const ridge = fitRidge(positions, data.indices, 0);
  return { k: ridge.k, kAlong: ridge.kAlong, errorMm: fitError(positions, data.indices, ridge) * SCENE_MM_PER_UNIT };
}

/** Geometry placed with the wound's centre at (0, padTop − MESH_SINK, 0), texture wrapped to match the pad's. */
export function placedGeometry(data: BodyMeshData, padTop: number, placement: SitePlacement, seal = true, useField = false) {
  const positions = Float32Array.from(data.positions);
  placeInFrame(positions, placement);
  const ridge = fitRidge(positions, data.indices, 0);
  // With the measured skin field the pad top is the skin itself, so the mesh only sinks by FIELD_SINK.
  const centreSkin = useField ? surfaceHeightAt(positions, data.indices, ridge.x, 0) : ridge.y;
  const sink = useField && Number.isFinite(centreSkin) ? FIELD_SINK : MESH_SINK;
  const lift = padTop - sink - (useField && Number.isFinite(centreSkin) ? centreSkin : ridge.y);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] -= ridge.x;
    positions[i + 1] += lift;
  }
  const field = useField ? buildSkinField((x, z) => surfaceHeightAt(positions, data.indices, x, z), STRIP_HALF_WIDTH, PAD_HALF_LENGTH) : undefined;
  const grown = Array.from(positions);
  const padY = field ? (x: number, z: number) => padTop - field.drop(x, z) : (x: number, z: number) => padTop - ridge.k * x * x - ridge.kAlong * z * z;
  // With the measured field the strip lies on the skin itself, so the body keeps its skin under the strip and
  // only the wound band is opened: no stepped hole rim beside the strip's straight edges.
  const complex = useField ? woundLayoutRequested(globalThis.location?.search ?? '') : null;
  const indices = outsidePadStrip(grown, splitNearStrip(grown, data.indices), field ? () => -Infinity : padY, complex ? complexWoundBand(complex) : straightWoundBand);
  if (seal && !field) sealStripEdge(grown, indices, padY);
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
  return { geometry, ridge, field };
}

/** How far the strip's cut sides lean inwards per unit of depth (1 = 45°), so below the skin they stay inside the body. */
const STRIP_WALL_SLOPE = 1;

/**
 * Planes that keep only |x| ≤ STRIP_HALF_WIDTH of the pad visible at the skin (y = padTop), narrowing with depth.
 * Straight-down sides poked out of the body where its skin curves away steeply (a notch in the outline).
 */
export function stripClippingPlanes(padTop = 0, slope = STRIP_WALL_SLOPE) {
  return [1, -1].map((side) => {
    // Keeps side·x ≤ W − slope·(padTop − y), i.e. −side·x + slope·y + (W − slope·padTop) ≥ 0.
    const normal = new THREE.Vector3(-side, slope, 0);
    const length = normal.length();
    return new THREE.Plane(normal.divideScalar(length), (STRIP_HALF_WIDTH - slope * padTop) / length);
  });
}

/** URL of a file in public/models/ (respects the deployed base path). */
function modelUrl(file: string) {
  const base = (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';
  return `${base}models/${file}`;
}

async function fetchJson<T>(file: string) {
  const response = await fetch(modelUrl(file));
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  return await response.json() as T;
}

/** A placement as a URL value (`placement=`), for trying one from the placement picker before saving it. */
export function encodePlacement(placement: SitePlacement) {
  return JSON.stringify(placement);
}

/** The `placement=` URL override, or null if absent or malformed. */
export function placementOverride(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): SitePlacement | null {
  const value = new URLSearchParams(search).get('placement');
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as SitePlacement;
    const isVector = (v: unknown) => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number' && Number.isFinite(n));
    return typeof parsed.mesh === 'string' && /^[\w.-]+\.json$/.test(parsed.mesh) && isVector(parsed.anchor) && isVector(parsed.normal) && isVector(parsed.direction) ? parsed : null;
  } catch {
    return null;
  }
}

/** The manifest of sites with a body mesh: site id → placement. */
export function loadSitePlacements() {
  return fetchJson<Record<string, SitePlacement>>('sites.json');
}

export async function loadMeshBodyPart(siteId: string, placement: SitePlacement, padTop: number, skin: THREE.Material) {
  const { geometry, ridge, field } = placedGeometry(await fetchJson<BodyMeshData>(placement.mesh), padTop, placement, true, skinShapeFieldRequested());
  const mesh = new THREE.Mesh(geometry, skin);
  mesh.name = `body-mesh-${siteId}`;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return { mesh, ridge, field };
}

/**
 * Loads the site's placement and mesh, adds the mesh to `root` (the tissue patch), clips the pad's
 * materials to the strip and reports the fitted curvature. Calls `onMissing` when the site has no
 * placement (or loading fails), so the caller can show its fallback body part.
 */
export function mountMeshBody(root: THREE.Object3D, siteId: string, padTop: number, skin: THREE.Material, setCurvature: (k: number, kAlong: number, field?: SkinField) => void, onMissing: () => void) {
  const loaded = beginSceneLoad();
  loadSitePlacements().then(async (placements) => {
    const placement = placementOverride() ?? placements[siteId];
    if (!placement) { onMissing(); return; }
    const { mesh, ridge, field } = await loadMeshBodyPart(siteId, placement, padTop, skin.clone());
    const plane = cutPlane(placement);
    const cut = plane ? [plane] : null;
    (mesh.material as THREE.Material).clippingPlanes = cut;
    if (field) {
      // The skin under the strip stays; push it back in depth so the pad, a hair above it, always draws on top.
      Object.assign(mesh.material as THREE.Material, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 });
    }
    root.add(mesh);
    // Looking into the cut end shows the mesh's back faces: draw them as a flat flesh-coloured cut face,
    // but only within CUT_FACE_DEPTH of the cut, so other openings (eye sockets, open edges) stay plain.
    const cutFaceBounds = plane ? [plane, new THREE.Plane(plane.normal.clone().negate(), -plane.constant + CUT_FACE_DEPTH)] : [];
    const cutFace = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: CUT_FACE_COLOR, side: THREE.BackSide, clippingPlanes: cutFaceBounds }));
    cutFace.visible = !!plane;
    cutFace.name = `${mesh.name}-cut`;
    // Everywhere else the inside is shaded skin, pushed back in depth so the cut face wins inside its slab.
    const interior = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: INTERIOR_COLOR, side: THREE.BackSide, clippingPlanes: cut, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    interior.name = `${mesh.name}-inside`;
    root.add(cutFace, interior);
    // A real cap over the cut (cutCap.ts): without it, looking straight down the limb showed through it.
    const capGeometry = plane ? cutCapGeometry(mesh.geometry.getAttribute('position').array, mesh.geometry.getIndex()?.array ?? null, plane) : null;
    if (capGeometry) {
      const cap = new THREE.Mesh(capGeometry, new THREE.MeshBasicMaterial({ color: CUT_FACE_COLOR, side: THREE.DoubleSide }));
      cap.name = `${mesh.name}-cap`;
      root.add(cap);
    }
    const planes = stripClippingPlanes(padTop);
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh) || object === mesh || object === cutFace || object === interior || object.name.endsWith('-cap')) return;
      // clipShadows: the hidden part of the pad must not cast a shadow on the body (it showed as a dark band beside the strip).
      for (const material of [object.material].flat() as THREE.Material[]) { material.clippingPlanes = planes; material.clipShadows = true; }
    });
    setCurvature(ridge.k, ridge.kAlong, field);
  }).catch(error => { console.warn('[bodyModel=mesh]', error); onMissing(); }).finally(loaded);
}
