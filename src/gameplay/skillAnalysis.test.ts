import { expect, it } from 'vitest';
import { HISTORY_SECONDS, SkillRecorder } from './skillAnalysis';

const sample = (t: number, x: number, holding = false, safeHold = true) => ({ t, x, z: 0, holding, safeHold });

it('measures path length, smoothness, accuracy and jaws control', () => {
  const recorder = new SkillRecorder();
  // Steady 100 mm/s for 1 s, then a sudden stop.
  for (let i = 0; i <= 20; i++) recorder.add(sample(i * 0.05, i * 5, i > 10, i !== 15));
  recorder.add(sample(1.05, 100));
  recorder.add(sample(1.06, 999));
  const report = recorder.report(42, [0.5, 1.5]);
  expect(report.pathLengthCm).toBeCloseTo(10);
  expect(report.smoothness).toBeCloseTo(19 / 20);
  expect(report.accuracyMm).toBeCloseTo(1);
  expect(report.jawsControl).toBeCloseTo(9 / 10);
  expect(report.ideal).toEqual([{ x: 0, z: 0 }, { x: 100, z: 0 }]);
  expect(report.speed[0].v).toBeCloseTo(100);
});

it('reports nothing measured yet, and keeps only recent history', () => {
  const recorder = new SkillRecorder();
  expect(recorder.report(0, [])).toMatchObject({ smoothness: null, accuracyMm: null, jawsControl: null, ideal: null, pathLengthCm: 0 });
  recorder.add(sample(0, 0));
  recorder.add(sample(HISTORY_SECONDS + 1, 10));
  expect(recorder.report(0, []).path).toHaveLength(1);
  expect(recorder.pathLengthMm).toBe(10);
});

it('routes the ideal path through the needle entry points', () => {
  const recorder = new SkillRecorder();
  recorder.add(sample(0, 0));
  recorder.add(sample(1, 50));
  expect(recorder.report(1, [], [{ x: 20, z: 5 }]).ideal).toEqual([{ x: 0, z: 0 }, { x: 20, z: 5 }, { x: 50, z: 0 }]);
});

it('measures tremor as jitter about the smoothed path', async () => {
  const { tremorMm } = await import('./skillAnalysis');
  expect(tremorMm([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }])).toBe(0);
  expect(tremorMm([{ x: 0, z: 0 }, { x: 1, z: 0.4 }, { x: 2, z: 0 }])).toBeCloseTo(0.4);
  expect(tremorMm([])).toBeNull();
});

it('adds up idle time below the moving speed', async () => {
  const { idleSeconds } = await import('./skillAnalysis');
  expect(idleSeconds([{ t: 0, x: 0, z: 0 }, { t: 1, x: 0, z: 0 }, { t: 2, x: 50, z: 0 }])).toBe(1);
});

it('keeps whole-session tremor beyond the history window', () => {
  const recorder = new SkillRecorder();
  expect(recorder.report(0, []).sessionTremorMm).toBeNull();
  // Zig-zag of ±0.2 mm for the first 10 s, then a straight line for longer than the history.
  let t = 0;
  for (let i = 0; i < 200; i++, t += 0.05) recorder.add({ t, x: i, z: i % 2 ? 0.2 : -0.2, holding: false, safeHold: true });
  for (let i = 0; i < (HISTORY_SECONDS + 10) * 20; i++, t += 0.05) recorder.add({ t, x: 200 + i, z: 0, holding: false, safeHold: true });
  const report = recorder.report(0, []);
  expect(report.tremorMm).toBeCloseTo(0);
  expect(report.sessionTremorMm).toBeGreaterThan(0);
});

it('reports tip path per needle entry', () => {
  const recorder = new SkillRecorder();
  expect(recorder.report(0, []).pathPerPassCm).toBeNull();
  recorder.add({ t: 0, x: 0, z: 0, holding: false, safeHold: true });
  recorder.add({ t: 0.05, x: 100, z: 0, holding: false, safeHold: true });
  expect(recorder.report(0, [], [{ x: 0, z: 0 }, { x: 1, z: 0 }]).pathPerPassCm).toBeCloseTo(5);
});
