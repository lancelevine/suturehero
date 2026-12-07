/**
 * Where the Acland double clamp grips each vessel end, and how it squeezes it (Lance 2026-12-07: the clamp should
 * visibly squeeze the vessel and sit a little further from the anastomosis). Shared by scene/AclandClamp.ts (jaw
 * height and position) and tissue/ArteryTissue.ts (the vessel flattened under the jaws). Scene units; the squeeze
 * is a visual approximation, not a pressure model.
 */
/** Distance from each vessel's cut end to the middle of its clamp jaws (scene units). */
export const CLAMP_INSET = 0.75;
/** Vessel height under the jaws, as a share of its radius (the jaws close to here). */
export const CLAMP_PINCH = 0.55;
/** Half the jaw width along the vessel where the squeeze is full, and the taper either side of it (scene units). */
export const PINCH_HALF_WIDTH = 0.12;
export const PINCH_TAPER = 0.14;
/** A flattened tube bulges sideways: extra width per unit of height lost. */
export const PINCH_BULGE = 0.45;

/** How much of the vessel's height is kept at x (1 away from the clamps, CLAMP_PINCH under the jaws). */
export function pinchAt(x: number, gap: number) {
  const fromJaw = Math.abs(Math.abs(x) - (gap / 2 + CLAMP_INSET));
  if (fromJaw <= PINCH_HALF_WIDTH) return CLAMP_PINCH;
  const t = Math.min(1, (fromJaw - PINCH_HALF_WIDTH) / PINCH_TAPER);
  const smooth = t * t * (3 - 2 * t);
  return CLAMP_PINCH + (1 - CLAMP_PINCH) * smooth;
}

/** Flattens a vessel tube's vertices (x along the vessel, axis at y = centerY, z = 0) under the clamp jaws. */
export function pinchVessel(positions: Float32Array | number[], centerY: number, gap: number) {
  for (let i = 0; i < positions.length; i += 3) {
    const keep = pinchAt(positions[i], gap);
    if (keep === 1) continue;
    positions[i + 1] = centerY + (positions[i + 1] - centerY) * keep;
    positions[i + 2] *= 1 + (1 - keep) * PINCH_BULGE;
  }
}
