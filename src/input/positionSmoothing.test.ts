import { Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { poseSmoothingMode, speedPositionTau, STILL_TAU_S, MOVING_TAU_S } from './positionSmoothing';
import { TrackedPoseFilter } from './TrackedPoseFilter';

const MM = 1 / 27;
/** Repeatable pseudo-random noise in [-1, 1]. */
function noise(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return (state / 2147483648) * 2 - 1;
  };
}

/** Mean distance (mm) between the filtered and true positions for a run at 60 fps. */
function run(mode: 'speed' | 'jump', truth: (t: number) => number, jitterMm: number, seconds = 3) {
  const filter = new TrackedPoseFilter(mode);
  const random = noise(7);
  let total = 0;
  let count = 0;
  for (let frame = 0; frame <= seconds * 60; frame++) {
    const t = frame / 60;
    const measured = new Vector3(truth(t) + random() * jitterMm * MM, random() * jitterMm * MM, random() * jitterMm * MM);
    filter.update(measured, new Quaternion(), t * 1000);
    if (t > 0.5) {
      total += filter.position.distanceTo(new Vector3(truth(t), 0, 0)) / MM;
      count++;
    }
  }
  return total / count;
}

describe('speed-based position smoothing', () => {
  it('holds a still instrument steadier than the jump-size filter', () => {
    const speed = run('speed', () => 0, 4);
    const jump = run('jump', () => 0, 4);
    expect(speed).toBeLessThan(jump * 0.7);
  });
  it('keeps up with a steady 100 mm/s move', () => {
    const lagMm = run('speed', (t) => t * 100 * MM, 0);
    expect(lagMm).toBeLessThan(4);
  });
  it('lets one big jump through quickly even when the averaged speed is low', () => {
    expect(speedPositionTau(0, 30 * MM)).toBe(MOVING_TAU_S);
    expect(speedPositionTau(0, 1 * MM)).toBe(STILL_TAU_S);
  });
  it('defaults to speed and keeps the old filter selectable', () => {
    expect(poseSmoothingMode('')).toBe('speed');
    expect(poseSmoothingMode('?poseSmoothing=jump')).toBe('jump');
  });
});
