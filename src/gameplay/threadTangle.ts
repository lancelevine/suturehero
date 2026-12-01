import * as THREE from 'three';
import { THREAD_RADIUS } from '../suture/threadMaterial';

/**
 * Thread tangles (roadmap: thread management scoring, 2026-12-01): the loose needle thread touching
 * itself between points far apart along it (a loop has crossed or snagged on itself), while it is being
 * pulled. Counted once per episode. Not used while tying, where the strands cross on purpose.
 * Approximate, from the simulated strand points.
 */
/** Points closer than this count as touching (scene units: twice the thread radius plus a small margin). */
export const TANGLE_DISTANCE = THREAD_RADIUS * 2 + 0.004;
/** Points must be at least this many points apart along the thread to count (neighbours always touch). */
export const TANGLE_MIN_GAP = 8;
/** Thread tension (geometric share of its length) above which it counts as pulled. */
export const TANGLE_TENSION = 0.9;
/** The contact must last this long (s) to count once. */
export const TANGLE_MIN_SECONDS = 0.3;

export function touchesItself(points: readonly THREE.Vector3[], distance = TANGLE_DISTANCE, minGap = TANGLE_MIN_GAP) {
  const limit = distance * distance;
  for (let i = 0; i < points.length; i++) {
    for (let j = i + minGap; j < points.length; j++) {
      if (points[i].distanceToSquared(points[j]) <= limit) return true;
    }
  }
  return false;
}

export class ThreadTangleCheck {
  count = 0;
  private seconds = 0;
  private counted = false;

  update(points: readonly THREE.Vector3[], tension: number, dt: number) {
    const tangled = tension >= TANGLE_TENSION && touchesItself(points);
    if (!tangled) {
      this.seconds = 0;
      this.counted = false;
      return;
    }
    this.seconds += dt;
    if (this.seconds >= TANGLE_MIN_SECONDS && !this.counted) {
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

/** Off by default until checked on hardware (a scripted Sandbox run counted one tangle, possibly from
 * teleported instruments): `?threadTangle=1` turns the check on (2026-12-01). */
export function threadTangleRequested(search: string = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('threadTangle') === '1';
}
