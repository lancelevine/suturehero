import { expect, it } from 'vitest';
import * as THREE from 'three';
import { NEEDLE_THREAD, needleThread, SHORT_NEEDLE_THREAD } from './needleThreadLength';
import { restingThreadPath } from './SutureModel';

it('uses the 5.7-unit thread unless the page asks for the short one, at the same point spacing (0.496)', () => {
  expect(needleThread('')).toBe(NEEDLE_THREAD);
  expect(needleThread('?threadLength=short')).toBe(SHORT_NEEDLE_THREAD);
  const spacing = (t: { length: number; points: number }) => t.length / (t.points - 1);
  expect(spacing(NEEDLE_THREAD)).toBeCloseTo(spacing(SHORT_NEEDLE_THREAD), 3);
});

it('rests the short thread on the original curl and lays the long thread out at full length', () => {
  const eye = new THREE.Vector3(0.2, 0.6, 0);
  const pathLength = (path: THREE.Vector3[]) => path.reduce((sum, p, i) => sum + (i ? p.distanceTo(path[i - 1]) : 0), 0);
  expect(restingThreadPath(eye, SHORT_NEEDLE_THREAD.length)).toHaveLength(7);
  expect(pathLength(restingThreadPath(eye, NEEDLE_THREAD.length))).toBeCloseTo(NEEDLE_THREAD.length, 6);
});
