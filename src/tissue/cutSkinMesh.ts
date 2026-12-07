/**
 * One continuous skin surface with a wound of any shape cut into it (complex wounds, step 2; Lance 2026-12-06).
 * The surface is a grid over the practice strip. Grid points close to a cut are snapped onto it and split, one
 * copy per side, so the skin parts cleanly along the cut and stays whole past its ends (no seam). The two sides
 * gape apart, most in the middle of each limb and not at all at its ends, and walls run down from each edge to
 * the bottom of the cut, coloured by layer (epidermis, dermis, fat) so the layers show.
 *
 * Geometry only, in scene units with x across and z along the standard wound; `surfaceY` gives the skin height.
 * Opening widths and depth are illustrative, not measured.
 */
import type { WoundLayout } from './woundLayout';

/** Grid spacing (scene units, ~0.8 mm). */
export const CUT_GRID_STEP = 0.03;
/** Grid points closer than this to a cut (in grid steps) snap onto it. */
const SNAP_FRACTION = 0.75;
/** Half the gape at the middle of a limb (scene units, ~2.2 mm), tapering to 0 at its ends. */
export const CUT_GAPE_HALF = 0.08;
/** Skin within this distance of the cut is pulled along with the gaping edge (scene units, ~8 mm). */
const GAPE_FALLOFF = 0.3;
/** Rows of wall from the skin down to the bottom of the cut. */
const WALL_ROWS = 6;

export interface CutLayer { depth: number; color: readonly [number, number, number] }

export interface CutSkinOptions {
  halfWidth: number;
  halfLength: number;
  /** Cut lines in scene units ([x, z] points). */
  limbs: ReadonlyArray<ReadonlyArray<readonly [number, number]>>;
  surfaceY: (x: number, z: number) => number;
  /** Depth of the cut below the skin (scene units). */
  depth: number;
  /** Wall colour bands from the skin down: each applies until its depth below the skin. */
  layers: readonly CutLayer[];
  step?: number;
  /** Texture coordinates for a skin point (default: x and z mapped over the strip). */
  uvAt?: (x: number, z: number) => readonly [number, number];
  /** Closure (0 open … 1 closed) at a point on the cut, where stitches pull the edges together (default open). */
  closureAt?: (x: number, z: number) => number;
  /** Gape along a limb (fraction of its length → × CUT_GAPE_HALF); default: closed at both ends, widest mid-limb. */
  gapeShape?: (along: number) => number;
}

export interface CutSkinGeometry {
  /** Skin surface: positions, uvs (x, z mapped over the strip), triangle indices. */
  skin: { positions: Float32Array; uvs: Float32Array; indices: Uint32Array };
  /** Walls of the cut: positions, vertex colours, triangle indices. */
  walls: { positions: Float32Array; colors: Float32Array; indices: Uint32Array };
  /** Number of grid points that were split along the cut. */
  splitCount: number;
}

/** Converts a generated layout (mm) to scene-unit limbs. */
export function layoutLimbs(layout: WoundLayout, mmPerUnit: number) {
  return layout.limbs.map(({ points }) => points.map(([x, z]) => [x / mmPerUnit, z / mmPerUnit] as const));
}

interface Nearest { limb: number; distance: number; px: number; pz: number; tx: number; tz: number; along: number; atEnd: boolean }

function nearestOnLimbs(limbs: CutSkinOptions['limbs'], x: number, z: number, lengths: number[], sharedCentre = false): Nearest {
  let best: Nearest = { limb: -1, distance: Infinity, px: 0, pz: 0, tx: 0, tz: 1, along: 0, atEnd: true };
  limbs.forEach((points, limb) => {
    let travelled = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const dx = bx - ax;
      const dz = bz - az;
      const segment = Math.hypot(dx, dz) || 1e-9;
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (segment * segment)));
      const px = ax + dx * t;
      const pz = az + dz * t;
      const distance = Math.hypot(x - px, z - pz);
      if (distance < best.distance) {
        const along = (travelled + t * segment) / (lengths[limb] || 1);
        best = { limb, distance, px, pz, tx: dx / segment, tz: dz / segment, along, atEnd: (!sharedCentre && i === 1 && t === 0) || (i === points.length - 1 && t === 1) };
      }
      travelled += segment;
    }
  });
  return best;
}

/** How far a limb gapes at fraction `along` of its length (0 at both ends, CUT_GAPE_HALF in the middle). */
export function gapeAt(along: number) {
  return CUT_GAPE_HALF * Math.sin(Math.PI * Math.min(1, Math.max(0, along)));
}

export function buildCutSkin(options: CutSkinOptions): CutSkinGeometry {
  const step = options.step ?? CUT_GRID_STEP;
  const { halfWidth, halfLength, limbs, surfaceY } = options;
  const lengths = limbs.map((points) => {
    let total = 0;
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    return total;
  });
  // Stellate limbs all start at one centre: a side of one limb is shared with its neighbour, so sides are
  // numbered by wedge (between consecutive limbs by angle) instead of by limb.
  const starts = limbs.map((points) => points[0]);
  const sharedCentre = limbs.length > 1 && starts.every(([x, z]) => Math.hypot(x - starts[0][0], z - starts[0][1]) < 1e-6);
  const order = limbs.map((points, index) => ({ index, angle: Math.atan2(points[Math.min(3, points.length - 1)][0] - points[0][0], points[Math.min(3, points.length - 1)][1] - points[0][1]) }))
    .sort((a, b) => a.angle - b.angle).map((entry) => entry.index);
  const rank = new Map(order.map((limb, position) => [limb, position]));
  const sortedAngles = order.map((limb) => { const points = limbs[limb]; const probe = points[Math.min(3, points.length - 1)]; return Math.atan2(probe[0] - points[0][0], probe[1] - points[0][1]); });
  const sideKey = (near: Nearest, x: number, z: number) => {
    const cross = near.tx * (z - near.pz) - near.tz * (x - near.px);
    const left = cross > 0;
    if (!sharedCentre) return `${near.limb}:${left ? 'l' : 'r'}`;
    // Nearest to the shared centre itself: the wedge is found by the direction from the centre.
    if (near.along === 0) {
      const angle = Math.atan2(x - near.px, z - near.pz);
      let wedge = limbs.length - 1;
      sortedAngles.forEach((limbAngle, k) => { if (angle >= limbAngle) wedge = k; });
      return `w${wedge}`;
    }
    const position = rank.get(near.limb)!;
    // With limbs ordered by angle measured from +z towards +x, the wedge after a limb is on its right (cross < 0).
    return `w${left ? (position - 1 + limbs.length) % limbs.length : position}`;
  };

  const columns = Math.round((2 * halfWidth) / step) + 1;
  const rows = Math.round((2 * halfLength) / step) + 1;
  const dx = (2 * halfWidth) / (columns - 1);
  const dz = (2 * halfLength) / (rows - 1);
  const base: { x: number; z: number; near: Nearest; onCut: boolean }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      let x = -halfWidth + column * dx;
      let z = -halfLength + row * dz;
      const near = limbs.length ? nearestOnLimbs(limbs, x, z, lengths, sharedCentre) : { limb: -1, distance: Infinity } as Nearest;
      const onCut = near.distance < SNAP_FRACTION * step && !near.atEnd;
      if (onCut) { x = near.px; z = near.pz; }
      base.push({ x, z, near, onCut });
    }
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const copies = new Map<string, number>();
  // Opening: each vertex moves away from the cuts near it; a split vertex to the side of the triangle using it.
  /** `sideX`, `sideZ`: for a split point, the centre of the triangle using this copy. */
  const vertexFor = (gridIndex: number, key: string, sideX: number, sideZ: number) => {
    const id = `${gridIndex}|${key}`;
    const existing = copies.get(id);
    if (existing !== undefined) return existing;
    const point = base[gridIndex];
    let x = point.x;
    let z = point.z;
    // Every limb within reach pushes the skin away from itself, and the pushes add up: continuous across the skin
    // (no jump where the nearest limb changes), and between two stellate limbs the flap retracts from the centre.
    limbs.forEach((points, limb) => {
      const near = nearestOnLimbs([points], point.x, point.z, [lengths[limb]], sharedCentre);
      if (near.distance >= GAPE_FALLOFF) return;
      // A split point lies on a cut: each copy moves as the triangle using it (seen from its centre), so the
      // copies on the two sides part. Other points move by their own position.
      const fromX = point.onCut ? sideX : point.x;
      const fromZ = point.onCut ? sideZ : point.z;
      const nearFrom = point.onCut ? nearestOnLimbs([points], fromX, fromZ, [lengths[limb]], sharedCentre) : near;
      const dirX = fromX - nearFrom.px;
      const dirZ = fromZ - nearFrom.pz;
      const length = Math.hypot(dirX, dirZ);
      if (length < 1e-9) return;
      const falloff = 1 - near.distance / GAPE_FALLOFF;
      const closure = options.closureAt ? Math.min(1, Math.max(0, options.closureAt(near.px, near.pz))) : 0;
      const push = (options.gapeShape ? CUT_GAPE_HALF * options.gapeShape(near.along) : gapeAt(near.along)) * (1 - closure) * falloff * falloff;
      x += (dirX / length) * push;
      z += (dirZ / length) * push;
    });
    const index = positions.length / 3;
    positions.push(x, surfaceY(x, z), z);
    uvs.push(...(options.uvAt ? options.uvAt(x, z) : [(x + halfWidth) / (2 * halfWidth), (z + halfLength) / (2 * halfLength)]));
    copies.set(id, index);
    return index;
  };
  const splitPoints = new Set<number>();
  const triangle = (a: number, b: number, c: number) => {
    const cx = (base[a].x + base[b].x + base[c].x) / 3;
    const cz = (base[a].z + base[b].z + base[c].z) / 3;
    const near = limbs.length ? nearestOnLimbs(limbs, cx, cz, lengths, sharedCentre) : null;
    const key = near && near.distance < GAPE_FALLOFF ? sideKey(near, cx, cz) : 'all';
    // A triangle that straddles a cut without touching a split point would bridge the gape: leave it out.
    // (Past a limb's end the skin is whole: nothing to leave out there.)
    if (near && !near.atEnd && near.distance < step && ![a, b, c].some((i) => base[i].onCut)) {
      const keys = new Set([a, b, c].map((i) => sideKey(near, base[i].x, base[i].z)));
      if (keys.size > 1) return;
    }
    const ids = [a, b, c].map((i) => {
      if (base[i].onCut) splitPoints.add(i);
      // Only points on the cut are split; every other point is one shared vertex and moves away from its own
      // nearest cut (so the skin past a limb's end stays whole, with no crack).
      if (base[i].onCut) return vertexFor(i, key, cx, cz);
      return vertexFor(i, 'all', 0, 0);
    });
    indices.push(ids[0], ids[1], ids[2]);
  };
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const i = row * columns + column;
      // Winding gives +y normals: (x, z) → x right, z down the grid.
      triangle(i, i + columns, i + 1);
      triangle(i + 1, i + columns, i + columns + 1);
    }
  }

  // Walls: skin edges along the cut (an edge between two split points used by only one triangle).
  const edgeUse = new Map<string, { a: number; b: number; count: number }>();
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = indices[t + k];
      const b = indices[t + ((k + 1) % 3)];
      const id = a < b ? `${a},${b}` : `${b},${a}`;
      const entry = edgeUse.get(id);
      if (entry) entry.count++;
      else edgeUse.set(id, { a, b, count: 1 });
    }
  }
  const cutCopies = new Set<number>();
  for (const [id, index] of copies) if (splitPoints.has(Number(id.split('|')[0]))) cutCopies.add(index);
  const wallPositions: number[] = [];
  const wallColors: number[] = [];
  const wallIndices: number[] = [];
  const colorAt = (below: number) => (options.layers.find((layer) => below <= layer.depth) ?? options.layers[options.layers.length - 1]).color;
  const wallColumn = (vertex: number) => {
    const x = positions[vertex * 3];
    const y = positions[vertex * 3 + 1];
    const z = positions[vertex * 3 + 2];
    const near = nearestOnLimbs(limbs, x, z, lengths, sharedCentre);
    const start = wallPositions.length / 3;
    for (let r = 0; r <= WALL_ROWS; r++) {
      const f = r / WALL_ROWS;
      // The two walls lean together and meet on the cut line at the bottom.
      wallPositions.push(x + (near.px - x) * f, y - options.depth * f, z + (near.pz - z) * f);
      wallColors.push(...colorAt(options.depth * f));
    }
    return start;
  };
  for (const { a, b, count } of edgeUse.values()) {
    if (count !== 1 || !cutCopies.has(a) || !cutCopies.has(b)) continue;
    const columnA = wallColumn(a);
    const columnB = wallColumn(b);
    for (let r = 0; r < WALL_ROWS; r++) {
      // One winding; the wall material is double-sided.
      wallIndices.push(columnA + r, columnB + r, columnA + r + 1, columnB + r, columnB + r + 1, columnA + r + 1);
    }
  }
  return {
    skin: { positions: Float32Array.from(positions), uvs: Float32Array.from(uvs), indices: Uint32Array.from(indices) },
    walls: { positions: Float32Array.from(wallPositions), colors: Float32Array.from(wallColors), indices: Uint32Array.from(wallIndices) },
    splitCount: splitPoints.size,
  };
}
