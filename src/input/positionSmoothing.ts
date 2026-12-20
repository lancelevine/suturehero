import { MathUtils } from 'three';

/**
 * Rendered-position smoothing (2026-12-20, build 0.542).
 *
 * The old filter chose its time constant from the size of each new reading's jump: any jump
 * beyond about 5 mm passed almost unsmoothed. In Lance's 1:13 PM recording the drawn driver
 * still jittered by 1.8 mm (median) and 6.6 mm (90th percentile), so a third of its drawn path
 * was noise and placing a stitch took extra correcting. 'speed' (the default) chooses the time
 * constant from a smoothed velocity instead: back-and-forth jitter cancels in that average,
 * real movement does not, so aiming gets steady while deliberate moves stay responsive.
 * A very large jump (a real fast move that the averaged velocity has not caught up with yet)
 * still passes quickly. `?poseSmoothing=jump` restores the old filter.
 *
 * Units: practice-scene units, about 27 mm each (SCENE_MM_PER_UNIT).
 */
export type PoseSmoothingMode = 'speed' | 'jump';

const MM_PER_UNIT = 27;
/** Time constant while nearly still (s) and while moving (s). */
export const STILL_TAU_S = 0.15;
export const MOVING_TAU_S = 0.02;
/** Averaged speed below SLOW uses the still smoothing, above FAST the moving one (units/s; 10 and 60 mm/s). */
export const SLOW_SPEED = 10 / MM_PER_UNIT;
export const FAST_SPEED = 60 / MM_PER_UNIT;
/** Velocity averaging time (s). */
export const VELOCITY_TAU_S = 0.15;
/** A single jump beyond these passes quickly whatever the averaged speed (units; 10 and 25 mm). */
export const BIG_JUMP_START = 10 / MM_PER_UNIT;
export const BIG_JUMP_FULL = 25 / MM_PER_UNIT;

/** Old jump-size time constant (s), kept for `?poseSmoothing=jump`. */
export function jumpPositionTau(distance: number): number {
  return MathUtils.lerp(0.11, 0.025, MathUtils.smoothstep(distance, 0.03, 0.18));
}

/** Time constant (s) from the averaged speed (units/s) and this reading's jump (units). */
export function speedPositionTau(averagedSpeed: number, distance: number): number {
  const fromSpeed = MathUtils.lerp(STILL_TAU_S, MOVING_TAU_S, MathUtils.smoothstep(averagedSpeed, SLOW_SPEED, FAST_SPEED));
  const fromJump = MathUtils.lerp(STILL_TAU_S, MOVING_TAU_S, MathUtils.smoothstep(distance, BIG_JUMP_START, BIG_JUMP_FULL));
  return Math.min(fromSpeed, fromJump);
}

export function poseSmoothingMode(search: string = typeof location === 'undefined' ? '' : location.search): PoseSmoothingMode {
  return new URLSearchParams(search).get('poseSmoothing') === 'jump' ? 'jump' : 'speed';
}
