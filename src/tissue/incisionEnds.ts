/**
 * Closed incision ends (case builder, Lance 2026-12-05: "making the incision have 2 ends"). The pad is
 * two halves split along its whole length; with the case builder the cut stops at the wound's ends
 * and the skin beyond is whole. `incisionClosure` is 0 along the open wound, rises over the last
 * `END_TAPER` of each end, and is 1 past the ends, where the pad is drawn undeformed with the gap shut.
 * Display only: the wound physics are unchanged. Taper length is illustrative.
 */
import { WOUND_EDGE_X } from './woundEdgeTint';

/** Length over which the cut closes at each end (scene units, about 7 mm). */
export const END_TAPER = 0.25;

export function incisionClosure(z: number, halfLength: number) {
  const t = (Math.abs(z) - (halfLength - END_TAPER)) / END_TAPER;
  const clamped = Math.min(1, Math.max(0, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/**
 * Distance from the centre with the gap between the halves shut: the inner face (|x| = WOUND_EDGE_X)
 * moves to 0, the outer edge (|x| = padHalfWidth) stays put, linearly in between.
 */
export function closedAbsX(absX: number, padHalfWidth: number) {
  const across = (absX - WOUND_EDGE_X) / (padHalfWidth - WOUND_EDGE_X);
  return Math.max(0, absX - WOUND_EDGE_X * (1 - Math.min(1, Math.max(0, across))));
}
