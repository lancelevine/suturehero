import { WOUND_GAP_HALF } from './padGeometry';
/**
 * Wound edge tint (2026-11-30, visual pass toward the mockup): fresh laceration edges look redder than the
 * surrounding skin. Per-vertex colours on the epidermis fade from EDGE_TINT at the cut to white (no change) over
 * EDGE_TINT_WIDTH; the skin texture is multiplied by them, so away from the wound nothing changes. Visual only.
 */
export const EDGE_TINT: readonly [number, number, number] = [0.98, 0.46, 0.42];
/** Distance from the wound line (scene units, ~8 mm) over which the tint fades out. */
export const EDGE_TINT_WIDTH = 0.3;
/** The wound line is at x = 0; the pad's cut faces sit at about ±0.05. */
export const WOUND_EDGE_X = WOUND_GAP_HALF;

/** Tint strength (0–1) at a world x position. */
export function edgeTintStrength(worldX: number) {
  const distance = Math.max(0, Math.abs(worldX) - WOUND_EDGE_X);
  const t = Math.min(1, distance / EDGE_TINT_WIDTH);
  return (1 - t) * (1 - t);
}

/** RGB vertex colours for vertex x positions (local), given the mesh's world x offset. */
export function edgeTintColors(localX: ArrayLike<number>, meshX: number): Float32Array {
  const colors = new Float32Array(localX.length * 3);
  for (let i = 0; i < localX.length; i++) {
    const strength = edgeTintStrength(localX[i] + meshX);
    for (let c = 0; c < 3; c++) colors[i * 3 + c] = 1 + (EDGE_TINT[c] - 1) * strength;
  }
  return colors;
}
