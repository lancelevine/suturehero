/**
 * Free vessel bite grading, stage 2 of free vessel passes (2026-12-21, build 0.549; `?freeVesselPass=1`).
 * The guided vessel pass is a circle in the vessel's cross-section, so vesselLayers.ts and
 * backWallCatch.ts grade it from its centre height and radius. A free pass can be tilted or taken off
 * the vessel's top line, so this takes the deepest point of the actual needle path and measures its
 * distance from the vessel axis: inside the inner radius it went through the full near wall; between the
 * radii it stopped in a wall layer (same shares and notes as vesselLayers.ts); below the back wall's
 * inner surface it caught the back wall (as backWallCatch.ts). Scene units; approximate, illustrative.
 */
import type * as THREE from 'three';
import type { FreeTract } from '../tissue/FreeNeedlePass';
import { tractPoints } from '../tissue/tractSlice';
import { BACK_WALL_WARNING } from './backWallCatch';
import { LAYER_NOTES, vesselLayers, type LayerVerdict } from './vesselLayers';
import { microProfile, type MicroTarget } from '../environments/MicroTargets';
import { freeVesselPassRequested } from '../tissue/vesselFreeSurface';
import { describeEntryAngle } from '../tissue/freePassFeedback';

export interface VesselShape {
  centerY: number;
  innerRadius: number;
  outerRadius: number;
}

export interface FreeVesselBite {
  backWall: boolean;
  verdict: LayerVerdict;
  /** Deepest point's distance from the vessel axis (scene units). */
  radialDepth: number;
  text: string;
}

/** Deepest point of a pass's path from entry to exit (or to `endAngle` before it has come out). */
export function deepestTractPoint(tract: FreeTract, endAngle: number): THREE.Vector3 {
  return tractPoints(tract, tract.exitAngle ?? endAngle, 48).reduce((low, point) => (point.y < low.y ? point : low));
}

export function gradeFreeVesselBite(tract: FreeTract, endAngle: number, vessel: VesselShape, lumenHeight = 1): FreeVesselBite {
  const deepest = deepestTractPoint(tract, endAngle);
  const radialDepth = Math.hypot(deepest.y - vessel.centerY, deepest.z);
  if (deepest.y <= vessel.centerY - vessel.innerRadius * lumenHeight) {
    return { backWall: true, verdict: 'full thickness', radialDepth, text: BACK_WALL_WARNING };
  }
  // vesselLayers compares a height with the top wall; the radial depth puts any bite on that scale.
  const verdict = vesselLayers({ centreY: vessel.centerY + radialDepth, radius: 0 }, vessel).verdict;
  return { backWall: false, verdict, radialDepth, text: LAYER_NOTES[verdict] };
}

/** Readout text for a finished free vessel pass, e.g. "Vessel bite: full thickness, intima caught ✓ · entered at 82° (near perpendicular)".
 * The entry angle is measured against the curved vessel surface (FreeNeedlePass entryAngleDeg; 90 = perpendicular to the wall). */
export function describeFreeVesselBite(record: { tract: FreeTract; entryAngleDeg?: number }, vessel: VesselShape): string {
  const bite = gradeFreeVesselBite(record.tract, Math.PI, vessel);
  const layers = bite.backWall ? bite.text : bite.verdict === 'no purchase' ? 'no purchase on the wall' : bite.text || 'full thickness, intima caught ✓';
  const angle = record.entryAngleDeg === undefined ? '' : ` · ${describeEntryAngle(record.entryAngleDeg)}`;
  return `Vessel bite: ${layers}${angle}`;
}

/** The readout describer for free vessel passes in microsurgery with `?freeVesselPass=1`, otherwise undefined (skin wording). */
export function vesselPassReadout(environment: { id: string; microTarget?: MicroTarget }, enabled = freeVesselPassRequested()) {
  if (!enabled || environment.id !== 'microsurgery' || !environment.microTarget) return undefined;
  const vessel = microProfile(environment.microTarget);
  return (record: { tract: FreeTract }) => describeFreeVesselBite(record, vessel);
}

/**
 * Stage 4 (0.551): which bite a saved vessel stitch used. A knot tied on a free pass uses that pass's
 * entry and exit and its own back-wall grade; a guided stitch keeps the guided pass's points, and its
 * back-wall catch is recorded during the pass as before (backWall null).
 */
export function vesselStitchBite(
  guided: { entry: THREE.Vector3; exit: THREE.Vector3 },
  freeAnchors: { entry: THREE.Vector3; exit: THREE.Vector3 } | null,
  lastFreePass: { tract: FreeTract } | undefined,
  vessel: VesselShape,
): { entry: THREE.Vector3; exit: THREE.Vector3; backWall: boolean | null } {
  if (!freeAnchors) return { entry: guided.entry, exit: guided.exit, backWall: null };
  const backWall = lastFreePass ? gradeFreeVesselBite(lastFreePass.tract, Math.PI, vessel).backWall : false;
  return { entry: freeAnchors.entry, exit: freeAnchors.exit, backWall };
}
