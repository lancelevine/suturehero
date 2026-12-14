/**
 * Thread loop topology for the locked running stitch (2026-12-14, slack-thread rework).
 *
 * A running stitch is locked when, after a bite, the needle is passed through the loop of thread
 * at that bite's exit before the next bite. Seen from above, the thread then crosses itself near
 * the exit: the part nearer the needle passes UNDER the part that leaves the exit. This module
 * finds that crossing in the simulated thread itself, instead of watching the needle tip move
 * through a zone above the exit (src/gameplay/runningLock.ts, the older geometric detector).
 *
 * The strand runs from the needle eye (index 0) to the tail; the newest exit is where the strand
 * leaves the skin, so the "exit side" has higher indices than the "needle side".
 * Positions are scene units (about 27 mm per unit). Approximate: it is a geometric test on the
 * simulated thread, not a full knot-theory invariant, and it counts any under-crossing near the exit.
 */

type Point = { x: number; y: number; z: number };

/** Only crossings within this horizontal distance of the exit count (scene units, about 8 mm). */
export const LOOP_CROSSING_RADIUS = 0.3;
/** The needle-side strand must pass at least this far below the exit-side strand (scene units, about 0.3 mm). */
export const MIN_UNDER_GAP = 0.01;
/** Segments this close in index are neighbours along the thread and never count as a crossing. */
const MIN_INDEX_GAP = 2;

/** Index of the strand point nearest the exit (where the strand leaves the skin). */
export function exitIndex(points: readonly Point[], exit: Point): number {
  let best = -1;
  let bestDistance = Infinity;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const distance = Math.hypot(p.x - exit.x, p.y - exit.y, p.z - exit.z);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  }
  return best;
}

/** Where two segments cross seen from above (x-z plane): the fractions along each, or null. */
function crossingFractions(a0: Point, a1: Point, b0: Point, b1: Point): [number, number] | null {
  const ax = a1.x - a0.x;
  const az = a1.z - a0.z;
  const bx = b1.x - b0.x;
  const bz = b1.z - b0.z;
  const denominator = ax * bz - az * bx;
  if (Math.abs(denominator) < 1e-12) return null;
  const dx = b0.x - a0.x;
  const dz = b0.z - a0.z;
  const s = (dx * bz - dz * bx) / denominator;
  const t = (dx * az - dz * ax) / denominator;
  if (s < 0 || s > 1 || t < 0 || t > 1) return null;
  return [s, t];
}

/**
 * Whether the thread between the needle and the exit passes under its own span near the exit,
 * i.e. the needle was taken through the loop at that exit.
 */
export function threadLockedAtExit(points: readonly Point[], exit: Point, radius = LOOP_CROSSING_RADIUS): boolean {
  const end = exitIndex(points, exit);
  if (end < MIN_INDEX_GAP + 1) return false;
  const near = (p: Point) => Math.hypot(p.x - exit.x, p.z - exit.z) <= radius;
  for (let needleSide = 0; needleSide < end; needleSide++) {
    const n0 = points[needleSide];
    const n1 = points[needleSide + 1];
    if (!near(n0) && !near(n1)) continue;
    for (let exitSide = needleSide + MIN_INDEX_GAP; exitSide < end; exitSide++) {
      const e0 = points[exitSide];
      const e1 = points[exitSide + 1];
      if (!near(e0) && !near(e1)) continue;
      const crossing = crossingFractions(n0, n1, e0, e1);
      if (!crossing) continue;
      const [s, t] = crossing;
      const needleHeight = n0.y + (n1.y - n0.y) * s;
      const exitHeight = e0.y + (e1.y - e0.y) * t;
      if (exitHeight - needleHeight >= MIN_UNDER_GAP) return true;
    }
  }
  return false;
}
