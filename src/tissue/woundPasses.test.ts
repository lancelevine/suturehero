import * as THREE from 'three';
import { expect, it } from 'vitest';
import { chartForLayout, STRAIGHT_CHART } from './woundChart';
import { passInWound, passesInWound } from './woundPasses';

it('moves a pass across a cut running along x into wound coordinates, and leaves the straight wound alone', () => {
  const pass = { entry: new THREE.Vector3(0.4, 0.41, -0.15), exit: new THREE.Vector3(0.4, 0.41, 0.15) };
  expect(passInWound(STRAIGHT_CHART, pass)).toBe(pass);
  // Cut along +x through z = 0: across is −z, along is x.
  const chart = chartForLayout({ kind: 'jagged', seed: 0, limbs: [{ points: [[-40, 0], [40, 0]] }] }, 27);
  const moved = passInWound(chart, pass);
  expect(moved.entry.x).toBeCloseTo(0.15, 6);
  expect(moved.exit!.x).toBeCloseTo(-0.15, 6);
  expect(moved.entry.z).toBeCloseTo(moved.exit!.z, 6);
  expect(pass.entry.x).toBe(0.4);
  expect(passesInWound(chart, [pass])).toHaveLength(1);
});
