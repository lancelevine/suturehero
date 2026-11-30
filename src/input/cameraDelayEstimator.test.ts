import { describe, expect, it } from 'vitest';
import { CameraDelayEstimator } from './cameraDelayEstimator';

/** Hand-like motion: two sine components, seen at different pixel scales; camera 2 shows each moment `delayMs` late. */
function feed(estimator: CameraDelayEstimator, delayMs: number, frameMs = [16.7, 8.3] as const) {
  const motion = (t: number) => ({ x: 120 * Math.sin(t / 700) + 40 * Math.sin(t / 230), y: 60 * Math.sin(t / 410) });
  for (const camera of [0, 1] as const) {
    for (let at = 0; at < 4000; at += frameMs[camera]) {
      const p = motion(camera === 1 ? at - delayMs : at);
      const scale = camera === 1 ? 0.7 : 1;
      estimator.push(camera, at, new Map([[11, { x: 480 + p.x * scale, y: 270 + p.y * scale }]]));
    }
  }
}

describe('camera delay estimator', () => {
  it.each([0, 24, 40, -30, 80])('finds a %i ms delay of camera 2', (delayMs) => {
    const estimator = new CameraDelayEstimator();
    feed(estimator, delayMs);
    const estimate = estimator.estimate();
    expect(estimate).not.toBeNull();
    expect(Math.abs(estimate!.delayMs - delayMs)).toBeLessThanOrEqual(6);
  });

  it('gives no estimate when the instrument is still', () => {
    const estimator = new CameraDelayEstimator();
    for (const camera of [0, 1] as const) for (let at = 0; at < 4000; at += 16) estimator.push(camera, at, new Map([[11, { x: 480, y: 270 }]]));
    expect(estimator.estimate()).toBeNull();
  });
});
