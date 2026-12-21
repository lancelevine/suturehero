import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { tractPoints } from './tractSlice';

describe('tract points', () => {
  it('follows the needle circle from the entry to the end angle', () => {
    const tract = { centre: new THREE.Vector3(0, 1, 0), axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-1, 0, 0), exitAngle: Math.PI };
    const points = tractPoints(tract, Math.PI, 2);
    expect(points[0].toArray().map((n) => +n.toFixed(6))).toEqual([-1, 1, 0]);
    expect(points[2].x).toBeCloseTo(1);
    expect(points[1].distanceTo(tract.centre)).toBeCloseTo(1);
  });
});
