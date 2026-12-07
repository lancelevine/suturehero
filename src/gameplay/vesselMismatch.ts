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

/** Length over which each end tapers toward the shared join size as the anastomosis closes (scene units). */
export const JOIN_TAPER = 0.35;
/** The small end's lumen counts as matched at this share of the large end's. */
export const LUMEN_MATCHED = 0.9;

/**
 * Radial scale for a vessel point at `x` on an end of size `endSize` as the join closes (closure 0–1): at the cut
 * end both ends meet at the mean of the two sizes, easing back to the end's own size over JOIN_TAPER.
 */
export function joinTaper(x: number, gap: number, closure: number, endSize: number, otherSize: number) {
  if (endSize === otherSize || closure <= 0) return 1;
  const fromCut = Math.max(0, Math.abs(x) - gap / 2);
  const t = Math.min(1, fromCut / JOIN_TAPER);
  const weight = closure * (1 - t * t * (3 - 2 * t));
  const meet = (endSize + otherSize) / 2 / endSize;
  return 1 + (meet - 1) * weight;
}

/** Size mismatch note from each end's lumen (size × dilation): the small end's opening as a share of the large end's. */
export function describeLumenMatch(large: number, small: number) {
  const share = small / large;
  const pct = Math.round(share * 100);
  if (share >= LUMEN_MATCHED) return `Size mismatch: small end opens to ${pct}% of the large end ✓`;
  return `Size mismatch: small end opens to ${pct}% of the large end · dilate the small end (within the safe range) to close the gap`;
}
