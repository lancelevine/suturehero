import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { assistedTieClosure, assistedTieInput, FIRST_THROW_CLOSURE, LOCKED_CLOSURE } from './assistedTieSession';

describe('assisted tie session glue', () => {
  it('holds partial closure after one throw and full closure once locked', () => {
    expect(assistedTieClosure([])).toBeNull();
    expect(assistedTieClosure([{ wraps: 2, direction: 1, postHeld: true }])).toBe(FIRST_THROW_CLOSURE);
    expect(assistedTieClosure([{ wraps: 2, direction: 1, postHeld: true }, { wraps: 1, direction: -1, postHeld: true }])).toBe(LOCKED_CLOSURE);
  });

  it('reads tips, jaws and a tail point above the exit', () => {
    const driver = new THREE.Object3D();
    driver.position.set(1, 0, 0);
    const forceps = new THREE.Object3D();
    driver.updateMatrixWorld();
    forceps.updateMatrixWorld();
    const input = assistedTieInput([{ id: 'right', openness: 0.1, root: driver }, { id: 'left', openness: 0.9, root: forceps }], new THREE.Vector3(0.2, 0, 0), 0.016);
    expect(input.driverTip.x).toBeCloseTo(1);
    expect(input.driverJaw).toBe(0.1);
    expect(input.forcepsJaw).toBe(0.9);
    expect(input.tail.y).toBeGreaterThan(0);
  });
});
