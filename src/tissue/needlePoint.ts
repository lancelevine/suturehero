/**
 * Needle point and tissue (roadmap: "Needle type and curve", needle drag per point type, 2026-12-01).
 * Skin: a taper point has to push its way through, so it tears out with less forcing (since 2026-11-28).
 * Vessel wall: a cutting point slices the thin wall, which is why vessels are sutured with taper
 * points; with `?needleDrag=1` it tears out with less forcing there too. Practice-scene factors only.
 */
/** Forcing tolerated by a taper point in skin, as a share of a cutting point's. */
export const TAPER_IN_SKIN_TEAR_FACTOR = 0.85;
/** Forcing tolerated by a cutting point in a vessel wall, as a share of a taper point's. */
export const CUTTING_IN_VESSEL_TEAR_FACTOR = 0.7;

export function needleDragRequested(search: string = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('needleDrag') === '1';
}

/** Tear-limit factor for a needle point in an environment. */
export function pointTearFactor(environment: string, tip: string, vesselRule = needleDragRequested()) {
  if (environment === 'skin' && tip === 'taper') return TAPER_IN_SKIN_TEAR_FACTOR;
  if (vesselRule && environment === 'microsurgery' && tip !== 'taper') return CUTTING_IN_VESSEL_TEAR_FACTOR;
  return 1;
}
