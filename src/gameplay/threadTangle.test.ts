import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TANGLE_MIN_SECONDS, ThreadTangleCheck, threadTangleRequested, touchesItself } from './threadTangle';

const straight = Array.from({ length: 30 }, (_, i) => new THREE.Vector3(i * 0.05, 0, 0));
// A loop: out along x, back along a slightly offset line, crossing near the start.
const loop = [
  ...Array.from({ length: 10 }, (_, i) => new THREE.Vector3(i * 0.05, 0, 0)),
  ...Array.from({ length: 10 }, (_, i) => new THREE.Vector3(0.45 - i * 0.05, 0, 0.2)),
  ...Array.from({ length: 10 }, (_, i) => new THREE.Vector3(0, 0, 0.2 - i * 0.022)),
];

describe('thread tangles', () => {
  it('finds a loop that touches itself but not a straight thread', () => {
    expect(touchesItself(straight)).toBe(false);
    expect(touchesItself(loop)).toBe(true);
  });

  it('counts a pulled tangle once per episode', () => {
    const check = new ThreadTangleCheck();
    check.update(loop, 0.2, 1);
    expect(check.count).toBe(0);
    check.update(loop, 1, TANGLE_MIN_SECONDS);
    check.update(loop, 1, 1);
    expect(check.count).toBe(1);
    check.update(straight, 1, 1);
    check.update(loop, 1, TANGLE_MIN_SECONDS);
    expect(check.count).toBe(2);
  });
});

it('is off unless ?threadTangle=1', () => {
  expect(threadTangleRequested('')).toBe(false);
  expect(threadTangleRequested('?threadTangle=1')).toBe(true);
});
