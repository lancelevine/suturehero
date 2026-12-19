import * as THREE from 'three';

/**
 * Grasping the suture with either instrument in the Sandbox, outside knot
 * tying (2026-11-15). Closing a jaw near the thread grips the nearest
 * thread point; that point then follows the jaw until the jaw opens. Since 0.512 the
 * whole gripping face of the jaws counts (JawState.base), not only a point at the tip.
 * Thread inside the tissue (pinned by the pass) cannot be gripped.
 */

/** A closing jaw grips thread within this distance of its tip (scene units, ≈ 1.9 mm). */
export const THREAD_GRASP_REACH = 0.07;
/** Jaw openness at or below which it counts as closed / at or above which it lets go. */
const CLOSED = 0.2;
const RELEASED = 0.45;

export interface JawState {
  id: string;
  openness: number;
  /** Jaw tip (world). */
  tip: THREE.Vector3;
  /** This instrument holds something else (the needle, the skin) and cannot grip thread. */
  busy: boolean;
  /**
   * The jaws' gripping face runs from `tip` back to this point (world). With it, thread anywhere along the
   * jaws can be gripped and stays where it was taken (0.512); without it, only thread near `tip`.
   */
  base?: THREE.Vector3;
}

/** `?threadGrasp=tip` restores gripping thread only near one point at the jaw tip (before 0.512). */
export function threadGraspAlongJawRequested(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('threadGrasp') !== 'tip';
}

/**
 * The gripping face of each instrument's jaws along its local z (scene units): the driver's jaws reach from
 * the box lock (z 0.35) to their tip (z ≈ −0.05); the forceps grip over their tip section (z 0 to ≈ 0.47).
 * Slightly inside the drawn tips. The old single grip point was local z = 0.05.
 */
export const JAW_GRIP_SPAN: Record<string, { tipZ: number; baseZ: number }> = {
  'needle-driver': { tipZ: -0.03, baseZ: 0.25 },
  forceps: { tipZ: 0.01, baseZ: 0.4 },
};
/** The previous single grip point (local z), used with `?threadGrasp=tip` and for other instruments. */
export const LEGACY_GRIP_Z = 0.05;

const segment = new THREE.Line3();
const closest = new THREE.Vector3();
/** Distance from `point` to the jaw, and where along it (0 at the tip, 1 at the base). */
function alongJaw(jaw: JawState, point: THREE.Vector3): { distance: number; along: number } {
  if (!jaw.base) return { distance: point.distanceTo(jaw.tip), along: 0 };
  segment.set(jaw.tip, jaw.base);
  const along = segment.closestPointToPointParameter(point, true);
  segment.at(along, closest);
  return { distance: point.distanceTo(closest), along };
}

export class ThreadGrasp {
  /** Thread point index held by each instrument id. */
  readonly grips = new Map<string, number>();
  /** Where along its jaw each instrument holds its thread point (0 tip … 1 base). */
  private readonly gripAlong = new Map<string, number>();
  private previousOpenness = new Map<string, number>();

  /**
   * One frame. `points` are the thread points (world, eye first); `fixed` are
   * indices the thread guide pins (inside the tissue, the eye) and cannot be gripped.
   */
  update(jaws: readonly JawState[], points: readonly THREE.Vector3[], fixed: ReadonlySet<number>) {
    for (const jaw of jaws) {
      const before = this.previousOpenness.get(jaw.id) ?? 1;
      this.previousOpenness.set(jaw.id, jaw.openness);
      if (this.grips.has(jaw.id)) {
        if (jaw.openness >= RELEASED || jaw.busy) {
          this.grips.delete(jaw.id);
          this.gripAlong.delete(jaw.id);
        }
        continue;
      }
      if (jaw.busy || !(jaw.openness <= CLOSED && before > CLOSED)) continue;
      let best = -1;
      let bestDistance = THREAD_GRASP_REACH;
      let bestAlong = 0;
      for (let i = 1; i < points.length; i++) {
        if (fixed.has(i) || [...this.grips.values()].includes(i)) continue;
        const { distance, along } = alongJaw(jaw, points[i]);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = i;
          bestAlong = along;
        }
      }
      if (best >= 0) {
        this.grips.set(jaw.id, best);
        this.gripAlong.set(jaw.id, bestAlong);
      }
    }
  }

  /** Pins for the strand: each held point at its jaw tip. */
  pins(jaws: readonly JawState[]): Map<number, THREE.Vector3> {
    const pins = new Map<number, THREE.Vector3>();
    for (const jaw of jaws) {
      const index = this.grips.get(jaw.id);
      if (index === undefined) continue;
      const along = this.gripAlong.get(jaw.id) ?? 0;
      pins.set(index, jaw.base && along > 0 ? jaw.tip.clone().lerp(jaw.base, along) : jaw.tip.clone());
    }
    return pins;
  }

  holds(id: string) {
    return this.grips.has(id);
  }

  reset() {
    this.grips.clear();
    this.gripAlong.clear();
    this.previousOpenness.clear();
  }
}
