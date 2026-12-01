/**
 * Vessel knot placement (roadmap: "Knot placement check", 2026-12-01): a microvascular knot must sit
 * outside the lumen, on the adventitia; a knot inside the vessel is thrombogenic. The knot is located
 * where the strands cross (knotPlacement.ts) and compared with the vessel's inner radius about its
 * axis (along x at the vessel's centre height, z = 0). Approximate, from the thread simulation.
 */
export type VesselKnotSide = 'outside' | 'inside the lumen';

export function vesselKnotSide(point: { y: number; z: number }, vessel: { centerY: number; innerRadius: number }): VesselKnotSide {
  return Math.hypot(point.y - vessel.centerY, point.z) > vessel.innerRadius ? 'outside' : 'inside the lumen';
}

export function describeVesselKnots(sides: readonly VesselKnotSide[]) {
  if (!sides.length) return '';
  const inside = sides.filter((s) => s === 'inside the lumen').length;
  return inside
    ? `Vessel knots: ${inside}/${sides.length} inside the lumen · tie on the outside of the wall (clot risk)`
    : `Vessel knots: all ${sides.length} outside the lumen ✓`;
}
