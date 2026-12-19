import { expect, it } from 'vitest';
import * as THREE from 'three';
import { LONG_NEEDLE_THREAD, NEEDLE_THREAD, needleThread } from './needleThreadLength';
import { restingThreadPath } from './SutureModel';

it('keeps the 3.8-unit thread unless the page asks for the long one, at the same point spacing (0.495)', () => {
  expect(needleThread('')).toBe(NEEDLE_THREAD);
  expect(needleThread('?threadLength=long')).toBe(LONG_NEEDLE_THREAD);
  const spacing = (t: { length: number; points: number }) => t.length / (t.points - 1);
  expect(spacing(LONG_NEEDLE_THREAD)).toBeCloseTo(spacing(NEEDLE_THREAD), 3);
});

it('rests the default thread on the original curl and lays the long thread out at full length', () => {
  const eye = new THREE.Vector3(0.2, 0.6, 0);
  const pathLength = (path: THREE.Vector3[]) => path.reduce((sum, p, i) => sum + (i ? p.distanceTo(path[i - 1]) : 0), 0);
  expect(restingThreadPath(eye, NEEDLE_THREAD.length)).toHaveLength(7);
  expect(pathLength(restingThreadPath(eye, LONG_NEEDLE_THREAD.length))).toBeCloseTo(LONG_NEEDLE_THREAD.length, 6);
});
