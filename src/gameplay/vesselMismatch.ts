/**
 * Vessel size mismatch (roadmap, first step 2026-12-07, behind `?vesselMismatch=1`): the right end is smaller
 * than the left (MISMATCH_SCALE of its radii, about the same axis), as when joining a larger to a smaller vessel.
 * Each end's wall is checked with its own size, by which side of the gap the bite is on. Illustrative sizes,
 * scene units; approximate.
 */
export const MISMATCH_SCALE = 0.7;

export function vesselMismatchRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('vesselMismatch') === '1';
}

export interface VesselProfile { centerY: number; innerRadius: number; outerRadius: number }

/** Scale of the vessel end on `side` (−1 left/large, 1 right/small). */
export function endScale(side: -1 | 1, mismatch: boolean) {
  return mismatch && side === 1 ? MISMATCH_SCALE : 1;
}

/** The wall profile of the end a bite at `x` is on (the gap is centred on x = 0). */
export function endProfile<P extends VesselProfile>(profile: P, x: number, mismatch: boolean): P {
  const scale = endScale(x > 0 ? 1 : -1, mismatch);
  if (scale === 1) return profile;
  return { ...profile, innerRadius: profile.innerRadius * scale, outerRadius: profile.outerRadius * scale };
}
