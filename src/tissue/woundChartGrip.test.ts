import * as THREE from 'three';
import { expect, it } from 'vitest';
import { chartForLayout, STRAIGHT_CHART } from './woundChart';
import { gripThroughChart } from './woundChartGrip';

it('leaves a grip unchanged on the straight wound and turns it with a cut running along x', () => {
  const jaw = new THREE.Vector3(0.1, 0.5, 0.2);
  const rotation = new THREE.Quaternion();
  expect(gripThroughChart(STRAIGHT_CHART, jaw, rotation).jaw).toBe(jaw);
  // A cut along +x: the wound's "across" (u) is world −z and "along" (v) is world x.
  const chart = chartForLayout({ kind: 'jagged', seed: 0, limbs: [{ points: [[-40, 0], [40, 0]] }] }, 27);
  const grip = gripThroughChart(chart, new THREE.Vector3(0.2, 0.5, -0.1), rotation);
  expect(grip.jaw.x).toBeCloseTo(0.1, 6);
  expect(grip.jaw.z).toBeCloseTo(0.2, 6);
  // The instrument's world +x (along the cut) becomes wound +z.
  const along = new THREE.Vector3(1, 0, 0).applyQuaternion(grip.rotation);
  expect(along.z).toBeCloseTo(1, 6);
});
