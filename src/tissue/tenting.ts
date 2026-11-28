/** Tissue tenting before puncture (roadmap). As the needle tip presses towards the skin, the skin
 * dents under it before the needle goes in. A visual dent: depth grows as the tip comes within
 * TENT_REACH of the surface, falling off over TENT_RADIUS around it. Illustrative constants. */
export const TENT_REACH = 0.04;
export const TENT_RADIUS = 0.25;
export const MAX_TENT = 0.025;

/** Dent depth at a skin point (x, z) for a tip at (tx, ty, tz) above a surface at height `surface`. */
export function tentDepth(x: number, z: number, tip: { x: number; y: number; z: number } | null, surface: number) {
  if (!tip) return 0;
  const above = tip.y - surface;
  if (above > TENT_REACH || above < -0.01) return 0;
  const press = Math.min(1, (TENT_REACH - above) / TENT_REACH);
  const d = Math.hypot(x - tip.x, z - tip.z);
  if (d >= TENT_RADIUS) return 0;
  const falloff = 0.5 * (1 + Math.cos((Math.PI * d) / TENT_RADIUS));
  return MAX_TENT * press * falloff;
}
