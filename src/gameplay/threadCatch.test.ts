import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CATCH_MIN_SECONDS, caughtOn, ThreadCatchCheck } from './threadCatch';

const shaft = { toolId: 'left', a: new THREE.Vector3(0, 0, 0), b: new THREE.Vector3(0, 0, 1), radius: 0.05 };
const along = (x: number) => [0.2, 0.4, 0.6].map((z) => new THREE.Vector3(x, 0, z));

describe('thread catching', () => {
  it('finds thread lying against an instrument that is not holding it', () => {
    expect(caughtOn(along(0.05), [shaft], new Set())).toEqual(['left']);
    expect(caughtOn(along(0.05), [shaft], new Set(['left']))).toEqual([]);
    expect(caughtOn(along(0.3), [shaft], new Set())).toEqual([]);
  });

  it('counts a pulled catch once per episode', () => {
    const check = new ThreadCatchCheck();
    check.update(along(0.05), [shaft], new Set(), 1, CATCH_MIN_SECONDS / 2);
    expect(check.count).toBe(0);
    check.update(along(0.05), [shaft], new Set(), 1, CATCH_MIN_SECONDS);
    check.update(along(0.05), [shaft], new Set(), 1, 1);
    expect(check.count).toBe(1);
    check.update(along(0.05), [shaft], new Set(), 0.3, 0.1);
    check.update(along(0.05), [shaft], new Set(), 1, 1);
    expect(check.count).toBe(2);
    check.reset();
    expect(check.count).toBe(0);
  });
});
