import * as THREE from 'three';

/**
 * Moving wound for timed challenges (roadmap: "Timed challenges like Moving Target", 2026-12-01).
 * The tissue, scoring and collision are not moved. Instead the camera-tracked instruments are offset
 * by -offset(t) and the view camera by the same amount, so on screen the instruments still follow the
 * hands while the wound drifts slowly; to stay on target the trainee has to follow it. Off unless
 * `?movingWound=1`; camera tracking only (keyboard control is relative and unaffected).
 */
/** Drift amplitude across (x) and along (z) the wound, scene units (≈ 4 mm and 3 mm). */
export const DRIFT_X = 0.15;
export const DRIFT_Z = 0.11;
/** Drift periods (s); different so the path does not simply repeat. */
export const PERIOD_X = 9;
export const PERIOD_Z = 13;

export function movingWoundRequested(search: string = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('movingWound') === '1';
}

/** Wound drift (scene units) at session time `seconds`. */
export function driftAt(seconds: number, out = new THREE.Vector3()) {
  return out.set(DRIFT_X * Math.sin((2 * Math.PI * seconds) / PERIOD_X), 0, DRIFT_Z * Math.sin((2 * Math.PI * seconds) / PERIOD_Z));
}

export class MovingWound {
  readonly offset = new THREE.Vector3();
  private readonly previous = new THREE.Vector3();
  private readonly delta = new THREE.Vector3();

  constructor(readonly enabled = movingWoundRequested()) {}

  /** Advance to `seconds` and shift the camera (and its orbit target) by the change in drift. */
  update(seconds: number, camera: THREE.Object3D, target?: THREE.Vector3) {
    if (!this.enabled) return;
    driftAt(seconds, this.offset);
    this.delta.subVectors(this.offset, this.previous);
    this.previous.copy(this.offset);
    camera.position.sub(this.delta);
    target?.sub(this.delta);
  }
}
