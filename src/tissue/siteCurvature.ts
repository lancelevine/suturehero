/**
 * Body sites with shape (roadmap: "Body sites with different skin", curvature; Lance chose this
 * rework 2026-12-02). Many sites are not flat: across a finger, the back of the hand or the scalp the
 * skin falls away from the wound line. The practice pad bends as y -= k·x² (x across the wound),
 * every layer together, and bite depth is measured from the curved surface. Off unless
 * `?siteCurvature=1`. Coefficients are illustrative, not measured anatomy.
 */
/** Curvature coefficient k per body site (scene units⁻¹): drop = k·x². */
export const SITE_CURVATURE: Readonly<Record<string, number>> = {
  forearm: 0.04,
  face: 0.05,
  scalp: 0.035,
  hand: 0.09,
  fragile: 0.04,
  back: 0,
};

export function siteCurvatureRequested(search: string = typeof location === 'undefined' ? '' : location.search) {
  // The case builder's body parts follow the pad's curve, so it turns curvature on too (2026-12-05).
  const params = new URLSearchParams(search);
  return params.get('siteCurvature') === '1' || params.get('caseBuilder') === '1';
}

/** The curvature for a site, or 0 when the switch is off or the site is unknown. */
export function curvatureFor(siteId: string | undefined, enabled = siteCurvatureRequested()) {
  if (enabled && fittedCurvature !== undefined) return fittedCurvature;
  return enabled && siteId ? SITE_CURVATURE[siteId] ?? 0 : 0;
}

/** Curvature fitted to a loaded body mesh (scene/MeshBodyPart.ts); replaces the site preset for display and scoring. */
let fittedCurvature: number | undefined;
/** Along-the-wound bend fitted to a body mesh (0 = level along the wound, the only case without one). */
let fittedAlong = 0;
export function setFittedCurvature(k: number | undefined, kAlong = 0) {
  fittedCurvature = k;
  fittedAlong = k === undefined ? 0 : kAlong;
}

/** How far the skin has fallen at distance `z` along the wound from its centre (body meshes only). */
export function alongDrop(z: number) {
  return fittedAlong * z * z;
}

/** How far the skin has fallen at distance `x` across the wound (scene units). */
export function curvatureDrop(x: number, k: number) {
  return k * x * x;
}

/** Measured skin shape from a body mesh (tissue/skinHeightField.ts, `skinShape=field`); replaces the curves when set. */
let fittedField: { drop(x: number, z: number): number } | undefined;
export function setFittedField(field: typeof fittedField) {
  fittedField = field;
  skinShapeVersion++;
}
/** Changes whenever the shown skin shape changes, so views built on it know to rebuild. */
export let skinShapeVersion = 0;

/** How far the skin has fallen at (x across, z along the wound): the measured field, or the curves. */
export function skinDrop(x: number, z: number, k: number) {
  return fittedField ? fittedField.drop(x, z) : curvatureDrop(x, k) + alongDrop(z);
}

/** The pad's current curvature (TissuePatch.setCurvature), so contact code without a site id follows the shown skin. */
let activeCurvature = 0;
export function setActiveCurvature(k: number) {
  activeCurvature = Number.isFinite(k) ? k : 0;
  skinShapeVersion++;
}

/** How far the shown skin has fallen at (x, z): thread and knot contact and the target rings use this (0 on a flat pad). */
export function activeSkinDrop(x: number, z: number) {
  return skinDrop(x, z, activeCurvature);
}
