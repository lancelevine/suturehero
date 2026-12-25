import * as THREE from 'three';
import type { ThrowRecord } from '../suture/KnotTechnique';

/**
 * Assisted instrument tie (assisted mode, gameplay/assistedMode.ts; Lance 2026-12-24: "Here's my attempt
 * at tying. It is literally impossible"). Thread physics driven by camera tracking was too fragile, so
 * assisted tying recognises the three movements of an instrument tie from the tracked instrument tips
 * and jaws, and forms each throw itself:
 *
 * 1. wrap: the forceps tip (carrying the long strand) sweeps around the driver tip. The swept angle in
 *    the horizontal plane counts the wraps (WRAP_DEGREES each, at most 2); its sign is the throw direction.
 * 2. grasp: after at least one wrap, the driver closes within GRASP_MM of the short tail.
 * 3. pull: with both jaws closed the tips separate across the wound by PULL_MM: the throw is seated.
 *
 * The throws keep what the trainee actually did (wraps and direction), so knot assessment (square or
 * granny, surgeon's start) stays meaningful. Approximate: it recognises gestures, it does not simulate
 * the thread. Distances in mm are converted with SCENE_MM_PER_UNIT.
 */
export const SCENE_MM_PER_UNIT = 27;
/** Swept angle that counts as one wrap (degrees): a little short of a full turn, for tracking noise. */
export const WRAP_DEGREES = 300;
export const MAX_WRAPS = 2;
/** The driver must close this close to the short tail (mm). */
export const GRASP_MM = 15;
/** Tip separation across the wound that seats a throw (mm). */
export const PULL_MM = 30;
/** Jaw openness at or below this counts as closed. */
export const CLOSED_JAW = 0.2;
/** Pause after a seated throw before the next wrap is counted (s). */
export const SEATED_PAUSE_S = 0.6;
/** Largest change of the forceps' direction around the driver in one frame that counts toward a wrap (radians, 90°). */
export const MAX_STEP = Math.PI / 2;
/** Driver tip speed above which the forceps' sweep is not counted as wrapping (mm/s). */
export const DRIVER_STILL_MM_S = 80;

export type AssistedTiePhase = 'wrap' | 'grasp' | 'pull' | 'seated';

export interface AssistedTieInput {
  driverTip: THREE.Vector3;
  forcepsTip: THREE.Vector3;
  driverJaw: number;
  forcepsJaw: number;
  /** Where the short tail can be grasped (scene units). */
  tail: THREE.Vector3;
  /** Horizontal unit vector across the wound. */
  across: THREE.Vector3;
  dt: number;
}

export class AssistedTie {
  phase: AssistedTiePhase = 'wrap';
  readonly throws: ThrowRecord[] = [];
  /** Signed angle the forceps have swept around the driver this throw (radians). */
  swept = 0;
  private lastAngle: number | null = null;
  private lastDriver: THREE.Vector3 | null = null;
  private pullStart = 0;
  private pause = 0;

  get wraps(): number {
    return Math.min(MAX_WRAPS, Math.floor(Math.abs(THREE.MathUtils.radToDeg(this.swept)) / WRAP_DEGREES));
  }

  update(input: AssistedTieInput): void {
    if (this.phase === 'seated') {
      this.pause += input.dt;
      if (this.pause >= SEATED_PAUSE_S) this.startThrow();
      return;
    }
    if (this.phase === 'wrap' || this.phase === 'grasp') {
      const nearTail = input.driverTip.distanceTo(input.tail) * SCENE_MM_PER_UNIT <= GRASP_MM;
      // Wraps are counted while the driver is roughly still: moving it (to the tail) swings the
      // forceps-to-driver direction without any wrapping.
      const driverSpeed = this.lastDriver ? input.driverTip.distanceTo(this.lastDriver) * SCENE_MM_PER_UNIT / Math.max(input.dt, 1e-3) : 0;
      this.lastDriver = input.driverTip.clone();
      if (driverSpeed > DRIVER_STILL_MM_S) this.lastAngle = null;
      else this.trackWrap(input);
      if (this.wraps >= 1) this.phase = 'grasp';
      if (this.phase === 'grasp' && nearTail && input.driverJaw <= CLOSED_JAW) {
        this.phase = 'pull';
        this.pullStart = this.separation(input);
      }
      return;
    }
    // pull
    if (input.driverJaw > CLOSED_JAW) {
      this.phase = 'grasp';
      return;
    }
    if (input.forcepsJaw > CLOSED_JAW) return;
    if ((this.separation(input) - this.pullStart) * SCENE_MM_PER_UNIT >= PULL_MM) {
      this.throws.push({ wraps: this.wraps, direction: Math.sign(this.swept) || 1, postHeld: true });
      this.phase = 'seated';
      this.pause = 0;
    }
  }

  get instruction(): string {
    const number = this.throws.length + 1;
    if (this.phase === 'wrap') return `Throw ${number}: wrap the long thread around the driver with the forceps`;
    if (this.phase === 'grasp') return `Throw ${number}: ${this.wraps === 2 ? 'double' : 'single'} wrap · close the driver on the short tail`;
    if (this.phase === 'pull') return `Throw ${number}: pull the ends apart across the wound`;
    return `Throw ${this.throws.length} seated`;
  }

  reset(): void {
    this.throws.length = 0;
    this.startThrow();
  }

  private startThrow(): void {
    this.phase = 'wrap';
    this.swept = 0;
    this.lastAngle = null;
    this.pause = 0;
  }

  private trackWrap(input: AssistedTieInput): void {
    const angle = Math.atan2(input.forcepsTip.z - input.driverTip.z, input.forcepsTip.x - input.driverTip.x);
    if (this.lastAngle !== null) {
      let step = angle - this.lastAngle;
      if (step > Math.PI) step -= 2 * Math.PI;
      if (step < -Math.PI) step += 2 * Math.PI;
      // A jump of more than MAX_STEP in one frame is tracking noise (a lost and found marker), not a wrap.
      if (Math.abs(step) <= MAX_STEP) this.swept += step;
    }
    this.lastAngle = angle;
  }

  private separation(input: AssistedTieInput): number {
    return Math.abs(input.forcepsTip.clone().sub(input.driverTip).dot(input.across));
  }
}
