/**
 * Stitches along a generated complex wound (tissue/woundLayout.ts; Lance 2026-12-06): which limb each stitch
 * closes, the gap to the next stitch on that limb, how square it sits across the cut, and how far it shifts
 * the two edges along the cut (an interlocking tear only fits back when the stitch does not shift it). Limbs
 * with no stitch are listed. Millimetres on the skin from the 3D scene; approximate practice feedback, not
 * validated against expert grading.
 */
import { nearestCut, type WoundLayout } from '../tissue/woundLayout';
import type { Finding } from './scorecard';

/** A stitch more than this far off square across the cut is called slanted (degrees). */
export const LIMB_SLANT_LIMIT_DEG = 20;
/** A stitch that shifts one edge along the cut by more than this misaligns an interlocking tear (mm). */
export const EDGE_SHIFT_LIMIT_MM = 1.5;
/** Neighbouring stitches on a limb further apart than this leave a gap (mm). */
export const LIMB_GAP_LIMIT_MM = 10;

export interface LimbStitch {
  /** 1-based number among the stitches given. */
  stitch: number;
  limb: number;
  /** Position along the limb (mm from its start). */
  alongMm: number;
  slantDeg: number;
  /** How far the stitch moves one edge along the cut relative to the other (mm). */
  edgeShiftMm: number;
}

export interface LimbStitchSummary {
  stitches: LimbStitch[];
  /** Limbs (0-based) with no stitch yet. */
  open: number[];
  /** Largest gap between neighbouring stitches (or a stitch and the limb's end) on each limb, mm; null when open. */
  largestGapMm: (number | null)[];
}

function limbLength(points: ReadonlyArray<readonly [number, number]>) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  return total;
}

/** `stitches`: completed stitches that cross the wound, entry and exit in mm ([x, z]) on the wound's frame. */
export function limbStitches(layout: WoundLayout, stitches: ReadonlyArray<{ entry: readonly [number, number]; exit: readonly [number, number] }>): LimbStitchSummary {
  const lengths = layout.limbs.map(({ points }) => limbLength(points));
  const starts = layout.limbs.map(({ points }) => points[0]);
  const sharedCentre = layout.limbs.length > 1 && starts.every(([x, z]) => Math.hypot(x - starts[0][0], z - starts[0][1]) < 1e-6);
  const result: LimbStitch[] = stitches.map(({ entry, exit }, index) => {
    const midX = (entry[0] + exit[0]) / 2;
    const midZ = (entry[1] + exit[1]) / 2;
    const near = nearestCut(layout, midX, midZ);
    const dx = exit[0] - entry[0];
    const dz = exit[1] - entry[1];
    const length = Math.hypot(dx, dz) || 1e-9;
    const alongCut = dx * near.tangent[0] + dz * near.tangent[1];
    const slantDeg = (Math.asin(Math.min(1, Math.abs(alongCut) / length)) * 180) / Math.PI;
    return { stitch: index + 1, limb: near.limb, alongMm: near.along * lengths[near.limb], slantDeg, edgeShiftMm: Math.abs(alongCut) };
  });
  const open: number[] = [];
  const largestGapMm = layout.limbs.map((_, limb) => {
    const positions = result.filter((s) => s.limb === limb).map((s) => s.alongMm).sort((a, b) => a - b);
    if (!positions.length) { open.push(limb); return null; }
    // Stellate limbs share their start at the centre, so only the outer end counts as an end there.
    const ends = sharedCentre ? [...positions, lengths[limb]] : [0, ...positions, lengths[limb]];
    let largest = 0;
    for (let i = 1; i < ends.length; i++) largest = Math.max(largest, ends[i] - ends[i - 1]);
    return largest;
  });
  return { stitches: result, open, largestGapMm };
}

export function describeLimbStitches(summary: LimbStitchSummary, limbCount: number) {
  const parts: string[] = [];
  const closed = limbCount - summary.open.length;
  parts.push(`${closed}/${limbCount} limb${limbCount === 1 ? '' : 's'} stitched`);
  const last = summary.stitches.at(-1);
  if (last) {
    if (last.edgeShiftMm > EDGE_SHIFT_LIMIT_MM) parts.push(`last stitch shifts the edges ${last.edgeShiftMm.toFixed(1)} mm along the cut · cross straight so the jagged edges fit back`);
    else if (last.slantDeg > LIMB_SLANT_LIMIT_DEG) parts.push(`last stitch ${Math.round(last.slantDeg)}° off square to the cut`);
  }
  const gaps = summary.largestGapMm.map((gap, limb) => ({ gap, limb })).filter(({ gap }) => gap !== null && gap > LIMB_GAP_LIMIT_MM);
  if (gaps.length) parts.push(`gap over ${LIMB_GAP_LIMIT_MM} mm on limb ${gaps.map(({ limb }) => limb + 1).join(', ')}`);
  return parts.join(' · ');
}

/**
 * Scorecard finding for a generated or fixed wound (Closure result): poor while a limb has no stitch, fair when a
 * limb has a gap over LIMB_GAP_LIMIT_MM or a stitch is slanted or shifts the edges, good otherwise. Null before the
 * first stitch. Practice targets in this sim, not validated standards.
 */
export function limbClosureFinding(summary: LimbStitchSummary, limbCount: number): Finding | null {
  if (!summary.stitches.length) return null;
  const gaps = summary.largestGapMm.filter((gap) => gap !== null && gap > LIMB_GAP_LIMIT_MM).length;
  const slanted = summary.stitches.filter((s) => s.slantDeg > LIMB_SLANT_LIMIT_DEG).length;
  const shifted = summary.stitches.filter((s) => s.edgeShiftMm > EDGE_SHIFT_LIMIT_MM).length;
  if (summary.open.length) {
    return { metric: 'limbClosure', level: 'poor', text: `Wound limbs: ${summary.open.length} of ${limbCount} without a stitch` };
  }
  const issues = [
    gaps ? `${gaps} limb${gaps === 1 ? '' : 's'} with a gap over ${LIMB_GAP_LIMIT_MM} mm` : '',
    slanted ? `${slanted} slanted stitch${slanted === 1 ? '' : 'es'}` : '',
    shifted ? `${shifted} stitch${shifted === 1 ? '' : 'es'} shifting the edges` : '',
  ].filter(Boolean);
  return issues.length
    ? { metric: 'limbClosure', level: 'fair', text: `Wound limbs: all stitched · ${issues.join(' · ')}` }
    : { metric: 'limbClosure', level: 'good', text: `Wound limbs: all ${limbCount} closed, square and evenly spaced` };
}
