/**
 * Complex wounds as data (Lance, 2026-12-06: stellate, jagged and curved first; random by default, hand-designed
 * cases too; ~6 cm). A wound is a set of cut lines ("limbs") on the skin, in mm, with the wound centre at the
 * origin, x across and z along the standard wound. Each limb is a polyline; both skin edges of a limb are the
 * same line (a tear interlocks: the bumps on one edge fit the hollows on the other), so matching them is scored
 * against this line. Shapes are generated, not measured from real wounds.
 *
 * Step 1 of the complex-wound rework: geometry only. Cutting the pad and stitching along limbs come next.
 */
import { caseLayout, straightLayout, woundCase } from './woundCases';
import { woundHalfLength } from '../gameplay/woundLength';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';

export type WoundKind = 'stellate' | 'jagged' | 'curved';

export interface WoundLimb {
  /** Points along the cut, mm on the skin ([x, z]), from the centre (or one end) outwards. */
  points: ReadonlyArray<readonly [number, number]>;
}

export interface WoundLayout {
  kind: WoundKind;
  seed: number;
  /** Set for a hand-designed case (tissue/woundCases.ts); generated wounds have none. */
  caseId?: string;
  /** The default straight wound built as one cut skin surface (`woundSurface=cut`), not a generated shape. */
  straight?: boolean;
  limbs: readonly WoundLimb[];
}

/** Overall wound size to start with (mm, end to end); Lance: about 6 cm, bigger later. */
export const WOUND_SPAN_MM = 60;
/** Spacing of points along a limb (mm). */
export const LIMB_STEP_MM = 1;
/** Largest sideways wander of a jagged edge (mm); real lacerations tear a few mm off line. */
export const JAGGED_WANDER_MM = 2.5;
/** Stellate wounds have this many limbs (inclusive range; any number in it, chosen by the seed). */
export const STELLATE_LIMB_RANGE = { min: 3, max: 8 } as const;
/** Bend of a curved wound: the sagitta (mm) of its arc over WOUND_SPAN_MM, range. */
export const CURVE_SAGITTA_RANGE_MM = { min: 8, max: 18 } as const;

/**
 * Stellate gape at the centre, × a single cut's largest gape (Lance 2026-12-07: the centre opens wider as the
 * flaps retract; the limbs narrow towards their tips). Illustrative.
 */
export const STELLATE_CENTRE_GAPE = 1;
/**
 * How much a limb gapes at fraction `along` of its length, × a single cut's largest gape. A single cut is closed at
 * both ends and widest in the middle; a stellate limb is widest at the centre and closes at its tip.
 */
export function gapeShapeFor(kind: WoundKind): (along: number) => number {
  if (kind === 'stellate') return (along) => STELLATE_CENTRE_GAPE * Math.cos((Math.PI / 2) * Math.min(1, Math.max(0, along)));
  return (along) => Math.sin(Math.PI * Math.min(1, Math.max(0, along)));
}

/** Small, fast deterministic generator (mulberry32) so a seed always gives the same wound. */
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sideways wander along a jagged tear: a few random sine waves, zero at the limb's start. */
function wander(random: () => number, amplitude: number) {
  const waves = [0, 1, 2].map((i) => ({ wavelength: 6 + random() * 10 / (i + 1), phase: random() * Math.PI * 2, weight: 1 / (i + 1) }));
  const total = waves.reduce((sum, wave) => sum + wave.weight, 0);
  return (distance: number) => {
    let value = 0;
    for (const wave of waves) value += wave.weight * (Math.sin((2 * Math.PI * distance) / wave.wavelength + wave.phase) - Math.sin(wave.phase));
    return (amplitude * value) / (2 * total);
  };
}

/** A straight-ish limb from `start` in direction `angle` (radians from +z towards +x), `length` mm, with jagged wander. */
function limb(start: readonly [number, number], angle: number, length: number, jag: (distance: number) => number): WoundLimb {
  const along = [Math.sin(angle), Math.cos(angle)] as const;
  const across = [along[1], -along[0]] as const;
  const points: [number, number][] = [];
  const steps = Math.max(1, Math.round(length / LIMB_STEP_MM));
  for (let i = 0; i <= steps; i++) {
    const distance = (length * i) / steps;
    const side = jag(distance);
    points.push([start[0] + along[0] * distance + across[0] * side, start[1] + along[1] * distance + across[1] * side]);
  }
  return { points };
}

export function generateWound(kind: WoundKind, seed: number): WoundLayout {
  const random = seededRandom(seed);
  const half = WOUND_SPAN_MM / 2;
  if (kind === 'stellate') {
    const count = STELLATE_LIMB_RANGE.min + Math.floor(random() * (STELLATE_LIMB_RANGE.max - STELLATE_LIMB_RANGE.min + 1));
    const limbs: WoundLimb[] = [];
    const offset = random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      // Spread limbs round the centre with some irregularity, each 50–100% of the half span.
      const angle = offset + (2 * Math.PI * (i + (random() - 0.5) * 0.5)) / count;
      const length = half * (0.5 + random() * 0.5);
      limbs.push(limb([0, 0], angle, length, wander(random, JAGGED_WANDER_MM * 0.6)));
    }
    return { kind, seed, limbs };
  }
  if (kind === 'jagged') {
    return { kind, seed, limbs: [limb([0, -half], 0, WOUND_SPAN_MM, wander(random, JAGGED_WANDER_MM))] };
  }
  const sagitta = CURVE_SAGITTA_RANGE_MM.min + random() * (CURVE_SAGITTA_RANGE_MM.max - CURVE_SAGITTA_RANGE_MM.min);
  const bend = random() < 0.5 ? -1 : 1;
  const points: [number, number][] = [];
  const steps = Math.round(WOUND_SPAN_MM / LIMB_STEP_MM);
  for (let i = 0; i <= steps; i++) {
    const z = -half + (WOUND_SPAN_MM * i) / steps;
    // Centred across the wound: the ends sit half the sagitta to one side, the middle half to the other.
    points.push([bend * sagitta * (0.5 - (z / half) ** 2), z]);
  }
  return { kind, seed, limbs: [{ points }] };
}

/** Total cut length (mm) of a wound. */
export function cutLengthMm(layout: WoundLayout) {
  let total = 0;
  for (const { points } of layout.limbs) for (let i = 1; i < points.length; i++) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return total;
}

/**
 * The nearest point on any limb to (x, z) mm, with that limb's direction there: the local frame a stitch uses
 * (along = tangent, across = perpendicular). Returns the limb index, the distance (mm) and the unit tangent.
 */
export function nearestCut(layout: WoundLayout, x: number, z: number) {
  let best = { limb: -1, distance: Infinity, point: [0, 0] as [number, number], tangent: [0, 1] as [number, number], along: 0, atEnd: true };
  layout.limbs.forEach(({ points }, index) => {
    let total = 0;
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    let travelled = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const dx = bx - ax;
      const dz = bz - az;
      const lengthSquared = dx * dx + dz * dz || 1;
      const length = Math.sqrt(lengthSquared);
      const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / lengthSquared));
      const px = ax + dx * t;
      const pz = az + dz * t;
      const distance = Math.hypot(x - px, z - pz);
      if (distance < best.distance) {
        // along: fraction of the limb's length; atEnd: the nearest point is one of the limb's two ends.
        const atEnd = (i === 1 && t === 0) || (i === points.length - 1 && t === 1);
        best = { limb: index, distance, point: [px, pz], tangent: [dx / length, dz / length], along: (travelled + t * length) / (total || 1), atEnd };
      }
      travelled += length;
    }
  });
  return best;
}

/** Wound setting from the address: `woundShape=stellate|jagged|curved|random`, `woundSeed=<n>` (random when absent). Separate from the older `wound=` exercises, which stay as they were. */
/** One random seed per page, so every module asking for the wound gets the same one. */
let pageSeed: number | undefined;
const pageRandomSeed = () => (pageSeed ??= Math.floor(Math.random() * 1e9));

export function woundLayoutRequested(search: string, randomSeed: () => number = pageRandomSeed): WoundLayout | null {
  const params = new URLSearchParams(search);
  // A hand-designed case (woundCase=<id>) wins over a generated shape, so a case link works on the default scene.
  const fixed = woundCase(params.get('woundCase'));
  if (fixed) return caseLayout(fixed);
  const requested = params.get('woundShape');
  const seedParam = Number(params.get('woundSeed'));
  const seed = params.has('woundSeed') && Number.isFinite(seedParam) ? Math.floor(seedParam) : randomSeed();
  const kinds: WoundKind[] = ['stellate', 'jagged', 'curved'];
  const kind = requested === 'random' ? kinds[seed % kinds.length] : requested;
  if (kind !== 'stellate' && kind !== 'jagged' && kind !== 'curved') {
    // Switch (roadmap 2026-12-07): the straight wound as one cut skin surface instead of the two-block pad.
    return params.get('woundSurface') === 'cut' ? straightLayout(woundHalfLength(search) * SCENE_MM_PER_UNIT) : null;
  }
  return generateWound(kind, seed);
}

/**
 * The wound a session used, for results and exports (Lance 2026-12-07: training and research; scores only compare
 * like with like). `model` is the wound model switch (unified `chart` by default; `woundModel=simple` for the earlier one).
 */
export interface WoundRecord { kind: WoundKind | 'straight'; seed: number | null; model: 'chart' | 'simple'; caseId?: string }

export function woundRecord(search: string, randomSeed: () => number = pageRandomSeed): WoundRecord {
  const layout = woundLayoutRequested(search, randomSeed);
  const model = new URLSearchParams(search).get('woundModel') === 'simple' ? 'simple' : 'chart';
  if (layout?.straight) return { kind: 'straight', seed: null, model };
  if (layout?.caseId) return { kind: layout.kind, seed: null, model, caseId: layout.caseId };
  return layout ? { kind: layout.kind, seed: layout.seed, model } : { kind: 'straight', seed: null, model };
}

/** Short text for a CSV column, e.g. "stellate seed 4 (chart)" or "straight". */
export function woundRecordLabel(record: WoundRecord) {
  if (record.caseId) return `case ${record.caseId} (${record.model})`;
  return record.kind === 'straight' ? 'straight' : `${record.kind} seed ${record.seed} (${record.model})`;
}
