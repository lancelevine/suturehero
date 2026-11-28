/** Stitches that share the load (roadmap). Each tied stitch carries part of the wound's pull, and
 * neighbours close by take some of it: the first stitch on a tight wound eases as others are added.
 * A share factor per stitch from how many neighbours sit within SHARE_RADIUS along the wound.
 * Illustrative constants. */
/** Neighbours within this distance along the wound share the load (scene units, about 11 mm). */
export const SHARE_RADIUS = 0.4;
/** Load taken off per nearby neighbour (weighted by closeness), down to MIN_SHARE. */
export const SHARE_PER_NEIGHBOUR = 0.2;
export const MIN_SHARE = 0.6;

export function loadShares(siteZs: readonly number[]) {
  return siteZs.map((z, i) => {
    let relief = 0;
    siteZs.forEach((other, j) => {
      if (i === j) return;
      const d = Math.abs(other - z);
      if (d < SHARE_RADIUS) relief += SHARE_PER_NEIGHBOUR * (1 - d / SHARE_RADIUS);
    });
    return Math.max(MIN_SHARE, 1 - relief);
  });
}
