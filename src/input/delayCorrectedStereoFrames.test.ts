import { describe, expect, it } from 'vitest';
import type { MarkerObservation } from './arucoTracking';
import { createStereoFrames, DelayCorrectedStereoFrames, describeStereoDelay } from './delayCorrectedStereoFrames';

const square = (x: number, y: number): MarkerObservation => ({ id: 11, corners: [{ x, y }, { x: x + 20, y }, { x: x + 20, y: y + 20 }, { x, y: y + 20 }] });
const motion = (t: number) => 480 + 150 * Math.sin(t / 300) + 50 * Math.sin(t / 110);

/** Camera 2 shows each moment 40 ms late; returns camera 2's x at the pairing time vs camera 1's. */
function run(frames: DelayCorrectedStereoFrames) {
  let gap = 0;
  for (let at = 0; at < 4000; at += 8) {
    frames.push(0, at, [square(motion(at), 260)]);
    frames.push(1, at, [square(motion(at - 40) * 0.8 + 50, 260)]);
    const pair = at > 3000 ? frames.pair(at) : null;
    if (pair) {
      const x1 = pair.first[0].corners[0].x, x2 = pair.second[0].corners[0].x;
      gap = Math.max(gap, Math.abs((x2 - 50) / 0.8 - x1));
    }
  }
  return gap;
}

describe('delay-corrected stereo frames', () => {
  it('pairs views of the same moment once the delay is known', () => {
    const corrected = new DelayCorrectedStereoFrames(true), plain = new DelayCorrectedStereoFrames(false);
    const correctedGap = run(corrected), plainGap = run(plain);
    expect(corrected.delayMs!).toBeGreaterThan(30);
    expect(corrected.delayMs!).toBeLessThan(50);
    expect(correctedGap).toBeLessThan(plainGap / 4);
  });

  it('is off unless ?stereoDelay=auto', () => {
    expect(createStereoFrames('').correct).toBe(false);
    expect(createStereoFrames('?stereoDelay=auto').correct).toBe(true);
  });

  it('keeps camera 2 frames when the delay estimate grows between frames', () => {
    const frames = new DelayCorrectedStereoFrames(true);
    frames.push(1, 100, [square(10, 10)]);
    frames.delayMs = 5;
    frames.push(1, 104, [square(12, 10)]);
    frames.push(0, 104, [square(12, 10)]);
    frames.push(0, 112, [square(14, 10)]);
    frames.push(1, 112, [square(14, 10)]);
    const stored = (frames as unknown as { frames: [{ at: number }[], { at: number }[]] }).frames[1].map((f) => f.at);
    expect(stored.length).toBe(3);
    expect(stored.every((at, i) => i === 0 || at > stored[i - 1])).toBe(true);
  });

  it('describes the estimate for the Tracking Lab', () => {
    expect(describeStereoDelay({ delayMs: null, lastEstimate: null, correct: false })).toMatch(/not estimated yet/);
    expect(describeStereoDelay({ delayMs: 18.4, lastEstimate: { delayMs: 18, correlation: 0.912, samples: 500 }, correct: false })).toBe('Camera 2 delay ≈ 18 ms · match 0.91 · not corrected (add ?stereoDelay=auto)');
    expect(describeStereoDelay({ delayMs: 18.4, lastEstimate: null, correct: true })).toBe('Camera 2 delay ≈ 18 ms · last estimate not trusted · corrected');
  });
});
