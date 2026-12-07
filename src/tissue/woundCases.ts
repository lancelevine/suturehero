/**
 * Hand-designed wound cases (work order step 3, Lance 2026-12-07: fixed wounds for teaching and research sessions,
 * alongside the randomly generated ones). Chosen with `woundCase=<id>` in the address; every session on a case gets
 * exactly the same wound, so results from different trainees compare directly.
 *
 * Each cut is given as a few corner points (mm on the skin, x across, z along the standard wound) and filled in at
 * LIMB_STEP_MM so the mesh, chart and scoring see the same point spacing as generated wounds. Shapes are
 * illustrative, not taken from real patients.
 */
import { LIMB_STEP_MM, type WoundKind, type WoundLayout } from './woundLayout';

export interface WoundCase {
  id: string;
  title: string;
  /** What the case teaches, shown to the trainee. */
  note: string;
  /** Decides how the cut gapes (stellate: widest at the centre; others: widest mid-limb). */
  kind: WoundKind;
  /** Each limb's corner points (mm); stellate limbs all start at the shared centre. */
  limbs: ReadonlyArray<ReadonlyArray<readonly [number, number]>>;
}

/** A straight limb of `length` mm from the centre at `degrees` (measured from +z towards +x). */
const ray = (degrees: number, length: number): (readonly [number, number])[] => {
  const angle = (degrees * Math.PI) / 180;
  return [[0, 0], [Math.sin(angle) * length, Math.cos(angle) * length]];
};

export const WOUND_CASES: readonly WoundCase[] = [
  {
    id: 'y-stellate',
    title: 'Three-limbed stellate (Y)',
    note: 'Place the corner (tip) stitch first to bring the three flaps together, then close each limb from the centre out.',
    kind: 'stellate',
    limbs: [ray(0, 22), ray(125, 18), ray(235, 18)],
  },
  {
    id: 'zigzag',
    title: 'Zigzag laceration',
    note: 'Match each point of the zigzag to its notch on the other side before placing stitches between them.',
    kind: 'jagged',
    limbs: [[[0, -28], [4, -18], [-4, -8], [4, 2], [-4, 12], [4, 22], [0, 28]]],
  },
  {
    id: 'c-curve',
    title: 'C-shaped curve',
    note: 'Keep each stitch square to the cut as it turns: the direction across changes along the wound.',
    kind: 'curved',
    limbs: [[[-6, -26], [6, -18], [12, -8], [13, 0], [12, 8], [6, 18], [-6, 26]]],
  },
  {
    id: 'short-straight',
    title: 'Short straight cut (3 cm)',
    note: 'A short simple laceration: aim for even bites and spacing with three or four stitches.',
    kind: 'curved',
    limbs: [[[0, -15], [0, 15]]],
  },
];

/** The default straight wound along z (half-length in mm) as a layout, for the single cut skin surface. */
export function straightLayout(halfLengthMm: number): WoundLayout {
  return { kind: 'curved', seed: 0, straight: true, limbs: [{ points: fillIn([[0, -halfLengthMm], [0, halfLengthMm]]) }] };
}

/** Corner points filled in every LIMB_STEP_MM (or closer), keeping the corners. */
function fillIn(corners: ReadonlyArray<readonly [number, number]>): [number, number][] {
  const points: [number, number][] = [[corners[0][0], corners[0][1]]];
  for (let i = 1; i < corners.length; i++) {
    const [ax, az] = corners[i - 1];
    const [bx, bz] = corners[i];
    const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / LIMB_STEP_MM));
    for (let k = 1; k <= steps; k++) points.push([ax + ((bx - ax) * k) / steps, az + ((bz - az) * k) / steps]);
  }
  return points;
}

export function woundCase(id: string | null): WoundCase | null {
  return WOUND_CASES.find((entry) => entry.id === id) ?? null;
}

/** The layout of a case, in the same form as a generated wound (seed 0: cases are not random). */
export function caseLayout(entry: WoundCase): WoundLayout {
  return { kind: entry.kind, seed: 0, caseId: entry.id, limbs: entry.limbs.map((corners) => ({ points: fillIn(corners) })) };
}
