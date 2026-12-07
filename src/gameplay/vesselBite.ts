/**
 * Microsurgical bite geometry (roadmap, 2026-11-28): each vessel bite should sit about twice the
 * wall thickness from the cut edge, equal on both sides. Distances in scene units from the entry
 * and exit points of each saved vessel stitch. With a size mismatch each side is measured in its own end's
 * wall thickness, so the large end takes the longer bite. Approximate.
 */
export const BITE_TO_WALL = { min: 1.5, max: 2.5 } as const;
/** Sides may differ by this share of the larger bite. */
export const SIDE_MATCH = 0.2;

/**
 * `wallAt(x)`: the wall thickness of the end at x (vessel size mismatch, gameplay/vesselMismatch.ts); each side's
 * bite is measured in its own end's walls. Defaults to `wall` on both ends.
 */
export function vesselBite(entryX: number, exitX: number, gap: number, wall: number, wallAt: (x: number) => number = () => wall) {
  const entrySide = (Math.abs(entryX) - gap / 2) / wallAt(entryX);
  const exitSide = (Math.abs(exitX) - gap / 2) / wallAt(exitX);
  const ratio = (entrySide + exitSide) / 2;
  const matched = Math.abs(entrySide - exitSide) <= SIDE_MATCH * Math.max(entrySide, exitSide);
  return { ratio, matched, good: ratio >= BITE_TO_WALL.min && ratio <= BITE_TO_WALL.max && matched };
}

export function describeVesselBites(bites: ReadonlyArray<{ ratio: number; matched: boolean; good: boolean }>) {
  if (!bites.length) return '';
  const good = bites.filter((b) => b.good).length;
  const last = bites[bites.length - 1];
  return `Bites: ${good}/${bites.length} at ~2× wall, both sides equal · last ${last.ratio.toFixed(1)}× wall${last.matched ? '' : ', sides unequal'}`;
}
