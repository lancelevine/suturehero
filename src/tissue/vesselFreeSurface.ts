/**
 * Free vessel passes, stage 1 (Lance 2026-12-21, build 0.548; `?freeVesselPass=1`, off by default).
 * The vessel stitch was one guided pass whose path the sim set, so needle direction, needle angle and
 * a continuous anastomosis could not be graded. With this switch the Sandbox's free needle pass
 * (tissue/FreeNeedlePass.ts) meets the vessel: the tissue surface is the top of the outer vessel wall
 * on both ends, the gap between the ends (x = 0, the same frame as the skin wound) is empty space,
 * and the tray is not tissue. Grading by wall layer, direction and angle come in later stages; until
 * then the pass feedback still uses the skin wording. Geometry only, not validated against real vessels.
 */
import type * as THREE from 'three';
import type { MicroTargetProfile } from '../environments/MicroTargets';

/** The vessel's outer surface lies this far above the geometric wall (matches the environment's thread surface, scene units). */
const SURFACE_OFFSET = 0.013;

export function freeVesselPassRequested(search: string = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('freeVesselPass') === '1';
}

type VesselShape = Pick<MicroTargetProfile, 'outerRadius' | 'centerY' | 'gap' | 'length'>;

/** Over either vessel end (not over the gap or the tray). */
export function overVessel(shape: VesselShape, x: number, z: number): boolean {
  const along = Math.abs(x);
  return along >= shape.gap / 2 && along <= shape.gap / 2 + shape.length && Math.abs(z) < shape.outerRadius;
}

/** Height of the top of the outer wall at (x, z), or null where there is no vessel. */
export function vesselTopAt(shape: VesselShape, x: number, z: number): number | null {
  if (!overVessel(shape, x, z)) return null;
  return shape.centerY + Math.sqrt(shape.outerRadius ** 2 - z ** 2) + SURFACE_OFFSET;
}

/** Where the free pass looks for vessel: the ends plus the gap between them (the needle crosses it). */
export function vesselArea(shape: VesselShape): (p: THREE.Vector3) => boolean {
  return (p) => Math.abs(p.x) <= shape.gap / 2 + shape.length && Math.abs(p.z) < shape.outerRadius;
}
