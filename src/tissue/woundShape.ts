/** Procedural wound variety (roadmap), first step: a jagged laceration instead of a clean cut. The
 * cut edge wanders in and out along the wound (a fixed sum of sines, so it is the same every time).
 * Visual only: the needle still uses the straight edge (the difference is well under a millimetre). */
export const JAGGED_AMPLITUDE = 0.015;
/** Only vertices within this distance of the wound line are moved, fading out away from it. */
export const JAGGED_BAND = 0.12;

export function jaggedOffset(z: number, side: number) {
  const wobble = Math.sin(z * 9.1 + side * 1.7) * 0.6 + Math.sin(z * 23.3 + side * 0.4) * 0.3 + Math.sin(z * 51.7) * 0.1;
  return JAGGED_AMPLITUDE * wobble;
}

/** x offset for a pad vertex at (x, z): pushes the cut edge in and out, fading over JAGGED_BAND. */
export function jaggedShift(x: number, z: number) {
  const distance = Math.abs(x);
  if (distance > JAGGED_BAND) return 0;
  return jaggedOffset(z, Math.sign(x) || 1) * (1 - distance / JAGGED_BAND);
}
