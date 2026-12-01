import * as THREE from 'three';

/**
 * Thread catching on instruments (roadmap: thread management scoring, 2026-12-01): counts each time
 * the pulled thread lies against an instrument that is not holding it (it has caught on a shaft or
 * jaw and is being dragged around it). Read-only: uses the same instrument capsules as the thread
 * contact model (InstrumentThreadContact.shapes) and does not change the physics. Approximate.
 * First version: the needle thread in the Sandbox, not the strands while tying a knot.
 */
/** Extra distance beyond a capsule's radius that still counts as touching (scene units, ≈ 0.3 mm). */
export const CATCH_MARGIN = 0.01;
/** How many thread points must touch the same instrument to count. */
export const CATCH_MIN_POINTS = 2;
/** Thread tension (geometric share of its length) above which it counts as pulled. */
export const CATCH_TENSION = 0.9;
/** The catch must last this long (s) to count once. */
export const CATCH_MIN_SECONDS = 0.3;

export interface CatchShape { toolId: string; a: THREE.Vector3; b: THREE.Vector3; radius: number }

const closest = new THREE.Vector3();
const segment = new THREE.Line3();

/** Instruments (by id) with at least CATCH_MIN_POINTS thread points within reach of their capsules,
 * leaving out `holding` (tools gripping the thread or the needle). */
export function caughtOn(points: readonly THREE.Vector3[], shapes: readonly CatchShape[], holding: ReadonlySet<string>): string[] {
  const counts = new Map<string, number>();
  for (const point of points) {
    const touched = new Set<string>();
    for (const shape of shapes) {
      if (holding.has(shape.toolId) || touched.has(shape.toolId)) continue;
      segment.set(shape.a, shape.b);
      segment.closestPointToPoint(point, true, closest);
      if (closest.distanceTo(point) <= shape.radius + CATCH_MARGIN) touched.add(shape.toolId);
    }
    for (const id of touched) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return [...counts].filter(([, n]) => n >= CATCH_MIN_POINTS).map(([id]) => id);
}

export class ThreadCatchCheck {
  count = 0;
  private seconds = 0;
  private counted = false;

  update(points: readonly THREE.Vector3[], shapes: readonly CatchShape[], holding: ReadonlySet<string>, tension: number, dt: number) {
    const caught = tension >= CATCH_TENSION && caughtOn(points, shapes, holding).length > 0;
    if (!caught) {
      this.seconds = 0;
      this.counted = false;
      return;
    }
    this.seconds += dt;
    if (this.seconds >= CATCH_MIN_SECONDS && !this.counted) {
      this.count++;
      this.counted = true;
    }
  }

  reset() {
    this.count = 0;
    this.seconds = 0;
    this.counted = false;
  }
}
