import { activeSkinDrop } from '../tissue/siteCurvature';
import type * as THREE from 'three';
import { createMicroEnvironment, environments } from '../environments/PracticeEnvironment';
import type { MicroTarget } from '../environments/MicroTargets';
import { retainedSurfaceLift, type TissueSite } from '../tissue/StitchField';
import { KNOT_CONTACT_MARGIN_Z, PAD_CONTACT_HALF_WIDTH, PAD_HALF_LENGTH } from '../tissue/padGeometry';

/**
 * The tissue under free tying, as plain data (2026-11-15) so it can be sent to a knot
 * engine in a worker, which rebuilds the same surface function from it. The practice
 * session describes the tissue with this each frame (the stitch field changes as the
 * wound closes).
 */
export interface KnotTissue {
  environment: 'skin' | 'microsurgery';
  microTarget?: MicroTarget;
  /** The current stitch site along the pad (pad z offset). */
  siteZ: number;
  /** Stitch sites shaping the skin (saved stitches plus the active one). */
  field: readonly TissueSite[];
}

/** Pad and tray extents used for the skin surface (scene units). */
const PAD_HALF_X = PAD_CONTACT_HALF_WIDTH;
const PAD_HALF_Z = PAD_HALF_LENGTH + KNOT_CONTACT_MARGIN_Z;
const TRAY_HALF_X = 3.5;
const TRAY_HALF_Z = 2.5;

const microEnvironments = new Map<MicroTarget, ReturnType<typeof createMicroEnvironment>>();
/** The microsurgery environment for a target (built once). */
export function microEnvironment(target: MicroTarget | undefined) {
  if (!target) return environments.microsurgery;
  let environment = microEnvironments.get(target);
  if (!environment) {
    environment = createMicroEnvironment(target);
    microEnvironments.set(target, environment);
  }
  return environment;
}

/** Skin surface (or the microsurgery environment's surface) under `p`, as the session computes it for free tying. */
export function knotSurfaceAt(tissue: KnotTissue, p: THREE.Vector3): number {
  if (tissue.environment !== 'skin') return microEnvironment(tissue.microTarget).surfaceAt(p);
  const z = p.z + tissue.siteZ;
  const onPad = Math.abs(p.x) <= PAD_HALF_X && Math.abs(z) <= PAD_HALF_Z;
  const base = onPad ? 0.423 : Math.abs(p.x) <= TRAY_HALF_X && Math.abs(p.z) <= TRAY_HALF_Z ? 0.055 : -0.075;
  return base + (onPad ? retainedSurfaceLift(p.x, z, tissue.field) - activeSkinDrop(p.x, z) : 0);
}

/** Largest lift any stitch site can add to the skin surface (cached per field snapshot). */
const fieldLiftBounds = new WeakMap<readonly TissueSite[], number>();
function maximumFieldLift(field: readonly TissueSite[]): number {
  let bound = fieldLiftBounds.get(field);
  if (bound === undefined) {
    bound = 0;
    // stitchLift ≤ eversion + pucker + max(0, −compression); edgeMismatchLift ≤ |mismatch|; bridge weights ≤ max(1, closure).
    for (const site of field) {
      const lift = Math.abs(site.eversion) + Math.abs(site.pucker) + Math.abs(site.compression ?? 0) + Math.abs(site.mismatch ?? 0);
      bound = Math.max(bound, lift * Math.max(1, Math.abs(site.closure)));
    }
    fieldLiftBounds.set(field, bound);
  }
  return bound;
}

/**
 * A cheap value never below `knotSurfaceAt(tissue, p)` (2026-12-20): thread points above it cannot touch
 * the skin, so contact code skips the costly stitch-field evaluation for them.
 */
export function knotSurfaceUpperBound(tissue: KnotTissue, p: THREE.Vector3): number {
  if (tissue.environment !== 'skin') return Infinity;
  const z = p.z + tissue.siteZ;
  return 0.423 + maximumFieldLift(tissue.field) - Math.min(0, activeSkinDrop(p.x, z)) + 1e-9;
}
