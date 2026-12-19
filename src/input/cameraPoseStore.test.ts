import * as THREE from 'three';
import { expect, it } from 'vitest';
import { CAMERA_POSE_MAX, CameraPoseStore, NEUTRAL_HOME, POSE_MAX_AGE_MS, SHARED_POSE_MAX } from './cameraPoseStore';

const pose = (x: number, seenAt: number, shared = true) => ({ position: new THREE.Vector3(x, 1, 0), quaternion: new THREE.Quaternion(), seenAt, shared });

it('moves an instrument toward a fresh shared pose, clamped and offset', () => {
  const store = new CameraPoseStore();
  const object = new THREE.Object3D();
  store.set('forceps', pose(15, 1000));
  for (let i = 0; i < 200; i++) store.apply('forceps', object, 1 / 60, new THREE.Vector3(0.5, 0, 0), 1000);
  expect(object.position.x).toBeCloseTo(SHARED_POSE_MAX.x - 0.5, 2);
});

it('lets a shared stereo pose travel past the single-camera bounds (0.480)', () => {
  const store = new CameraPoseStore();
  const object = new THREE.Object3D();
  store.set('forceps', pose(CAMERA_POSE_MAX.x + 2, 1000));
  for (let i = 0; i < 200; i++) store.apply('forceps', object, 1 / 60, null, 1000);
  expect(object.position.x).toBeCloseTo(CAMERA_POSE_MAX.x + 2, 2);
});

it('ignores stale poses and forgets reset ones', () => {
  const store = new CameraPoseStore();
  const object = new THREE.Object3D();
  store.set('forceps', pose(1, 0));
  store.apply('forceps', object, 1 / 60, null, POSE_MAX_AGE_MS + 1);
  expect(object.position.x).toBe(0);
  store.reset('forceps');
  expect(store.get('forceps')).toBeUndefined();
});

it('Set neutral moves a relative-motion instrument to the middle of the work area (0.481)', () => {
  const store = new CameraPoseStore();
  const object = new THREE.Object3D();
  object.position.set(3, 2, 2.5);
  store.set('needleDriver', pose(-1.5, 1000, false));
  store.apply('needleDriver', object, 1 / 60, null, 1000);
  store.alignOnNeutral('needleDriver');
  for (let i = 0; i < 200; i++) store.apply('needleDriver', object, 1 / 60, null, 1000);
  expect(object.position.distanceTo(NEUTRAL_HOME.needleDriver)).toBeLessThan(0.01);
});
