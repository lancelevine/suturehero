import type { MarkerObservation } from './arucoTracking';

/**
 * All faces of one ring tracker lie within about one ring diameter (≈4 marker sides for the 8-face
 * ring) of each other in an image. A marker further than MAX_CLUSTER_SIDES sides from the median
 * centre of the other markers of that tracker cannot belong to it: in Lance's 12/18 9:06 PM
 * recording a misread "marker 7" sat ~170 px (7 sides) from the needle-driver ring and broke the
 * stereo fit.
 */
export const MAX_CLUSTER_SIDES = 6;

const centre = (m: MarkerObservation) => ({
  x: m.corners.reduce((s, p) => s + p.x, 0) / m.corners.length,
  y: m.corners.reduce((s, p) => s + p.y, 0) / m.corners.length,
});
const side = (m: MarkerObservation) =>
  m.corners.reduce((s, p, i) => {
    const next = m.corners[(i + 1) % m.corners.length];
    return s + Math.hypot(p.x - next.x, p.y - next.y);
  }, 0) / m.corners.length;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

/** One camera's markers of one tracker, without markers far from the rest. Needs at least three markers to judge. */
export function dropMarkersOutsideRing<T extends MarkerObservation>(markers: T[]): T[] {
  if (markers.length < 3) return markers;
  const centres = markers.map(centre);
  const sides = markers.map(side);
  const kept = markers.filter((_, i) => {
    const others = centres.filter((_, j) => j !== i);
    const middle = { x: median(others.map((c) => c.x)), y: median(others.map((c) => c.y)) };
    const otherSide = median(sides.filter((_, j) => j !== i));
    return Math.hypot(centres[i].x - middle.x, centres[i].y - middle.y) <= MAX_CLUSTER_SIDES * otherSide;
  });
  return kept.length ? kept : markers;
}
