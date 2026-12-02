import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { driftAt, DRIFT_X, MovingWound, movingWoundRequested, PERIOD_X } from './movingWound';

describe('moving wound', () => {
  it('is off unless ?movingWound=1 and then drifts smoothly', () => {
    expect(movingWoundRequested('')).toBe(false);
    expect(movingWoundRequested('?movingWound=1')).toBe(true);
    expect(driftAt(0).length()).toBe(0);
    expect(driftAt(PERIOD_X / 4).x).toBeCloseTo(DRIFT_X);
  });

  it('moves the camera by the change in drift, not the total each frame', () => {
    const camera = new THREE.Object3D();
    const target = new THREE.Vector3();
    const wound = new MovingWound(true);
    wound.update(1, camera, target);
    wound.update(2, camera, target);
    expect(camera.position.x).toBeCloseTo(-wound.offset.x);
    expect(target.z).toBeCloseTo(-wound.offset.z);
    const off = new MovingWound(false);
    const still = new THREE.Object3D();
    off.update(3, still);
    expect(still.position.length()).toBe(0);
  });
});
