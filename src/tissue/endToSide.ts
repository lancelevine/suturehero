/**
 * End-to-side anastomosis (roadmap, step 1 2026-12-07, behind `?endToSide=1`): the left vessel end (the donor)
 * is joined to the side of a recipient vessel that runs across the scene (along z) beside the gap. The recipient
 * has an arteriotomy, an elliptical opening in the wall facing the donor, longer along the recipient
 * (ARTERIOTOMY_LENGTH × the donor radius) as for a bevelled donor; its two ends along the recipient are the heel
 * and toe. Scene units; illustrative proportions, approximate.
 */
export const RECIPIENT_SCALE = 1.2;
/** Half-length of the arteriotomy along the recipient, × the donor's outer radius. */
export const ARTERIOTOMY_LENGTH = 1.4;
/**
 * Half-height of the arteriotomy across the recipient: the donor's lumen radius. It must stay inside the
 * recipient's lumen (RECIPIENT_SCALE × the donor lumen), or the opening's top and bottom cut past the lumen and
 * show the floor through the wall (Lance, 2026-12-07: "blue in the side hole" when it was the donor's outer radius).
 */
export function openingHalfHeight(donor: DonorProfile) {
  return donor.innerRadius;
}
/** Recipient length along z (scene units). */
export const RECIPIENT_LENGTH = 4;

export function endToSideRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('endToSide') === '1';
}

export interface DonorProfile { outerRadius: number; innerRadius: number; centerY: number; gap: number }

/** The recipient: outer and inner radius, and its axis (parallel to z) at (x, centerY). */
export function recipientOf(donor: DonorProfile) {
  const outerRadius = donor.outerRadius * RECIPIENT_SCALE;
  const innerRadius = donor.innerRadius * RECIPIENT_SCALE;
  return { outerRadius, innerRadius, x: donor.gap / 2 + outerRadius, centerY: donor.centerY };
}

/** Whether a point of the recipient's wall (on the side facing the donor, x below its axis) is in the arteriotomy. */
export function inArteriotomy(point: { x: number; y: number; z: number }, donor: DonorProfile) {
  const recipient = recipientOf(donor);
  if (point.x >= recipient.x) return false;
  const along = point.z / (donor.outerRadius * ARTERIOTOMY_LENGTH);
  const across = (point.y - donor.centerY) / openingHalfHeight(donor);
  return along * along + across * across < 1;
}

/** Heel and toe of the arteriotomy: its two ends along the recipient (z), on the wall facing the donor. */
export function heelAndToe(donor: DonorProfile) {
  const recipient = recipientOf(donor);
  const half = donor.outerRadius * ARTERIOTOMY_LENGTH;
  // The wall facing the donor (the opening's edge sits on it near the axis height).
  const x = recipient.x - recipient.outerRadius;
  return { heel: { x, y: donor.centerY, z: -half }, toe: { x, y: donor.centerY, z: half } };
}

/**
 * Removes the arteriotomy from an indexed recipient tube: keeps only triangles whose centre lies outside it.
 * `positions` are world-placed vertices, `index` the triangle list; returns the kept triangle list.
 */
export function cutArteriotomy(positions: ArrayLike<number>, index: ArrayLike<number>, donor: DonorProfile): number[] {
  const kept: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const centre = { x: 0, y: 0, z: 0 };
    for (let k = 0; k < 3; k++) {
      const v = index[t + k] * 3;
      centre.x += positions[v] / 3;
      centre.y += positions[v + 1] / 3;
      centre.z += positions[v + 2] / 3;
    }
    if (!inArteriotomy(centre, donor)) kept.push(index[t], index[t + 1], index[t + 2]);
  }
  return kept;
}

/**
 * Points around the arteriotomy's edge (a closed loop, heel → toe → heel), on the recipient's outer wall, or on
 * its lumen with `surface` 'inner' (same y and z, nearer the axis): the two edges of the cut wall.
 */
export function arteriotomyEdge(donor: DonorProfile, samples = 64, surface: 'outer' | 'inner' = 'outer'): { x: number; y: number; z: number }[] {
  const recipient = recipientOf(donor);
  const radius = surface === 'outer' ? recipient.outerRadius : recipient.innerRadius;
  const half = donor.outerRadius * ARTERIOTOMY_LENGTH;
  return Array.from({ length: samples }, (_, i) => {
    const angle = (i / samples) * Math.PI * 2;
    const y = donor.centerY + openingHalfHeight(donor) * Math.sin(angle);
    const fromAxis = y - recipient.centerY;
    const x = recipient.x - Math.sqrt(Math.max(0, radius ** 2 - fromAxis * fromAxis));
    return { x, y, z: half * Math.cos(angle) };
  });
}

/**
 * The cut wall around the opening, closing the gap between the outer wall and the lumen (Lance, 2026-12-07: the
 * floor showed through the bottom of the hole, seen between the two one-sided shells): a ribbon of triangles from
 * the outer edge to the lumen edge, as positions and a triangle index.
 */
export function arteriotomyWall(donor: DonorProfile, samples = 128) {
  const outer = arteriotomyEdge(donor, samples, 'outer');
  const inner = arteriotomyEdge(donor, samples, 'inner');
  const positions = [...outer, ...inner].flatMap((p) => [p.x, p.y, p.z]);
  const index: number[] = [];
  for (let i = 0; i < samples; i++) {
    const next = (i + 1) % samples;
    index.push(i, next, samples + i, next, samples + next, samples + i);
  }
  return { positions, index };
}
