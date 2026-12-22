import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { pinSwageExit, swageDirection, swageExitEnabled } from './swageExit';

describe('thread leaving the swage', () => {
  const points = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)];
  it('pins the second thread point straight out of the needle end', () => {
    const pins = new Map([[0, new THREE.Vector3(5, 0, 0)]]);
    pinSwageExit(pins, points, new THREE.Matrix4().makeTranslation(5, 0, 0), 0.1, true);
    expect(pins.get(1)!.toArray().map((n) => +n.toFixed(6))).toEqual([4.9, 0, 0]);
    expect(swageDirection(points, new THREE.Matrix4()).x).toBeCloseTo(-1);
  });
  it('leaves an existing pin alone and can be switched off', () => {
    const held = new THREE.Vector3(9, 9, 9);
    const pins = new Map([[0, new THREE.Vector3()], [1, held]]);
    pinSwageExit(pins, points, new THREE.Matrix4(), 0.1, true);
    expect(pins.get(1)).toBe(held);
    const off = new Map([[0, new THREE.Vector3()]]);
    pinSwageExit(off, points, new THREE.Matrix4(), 0.1, false);
    expect(off.has(1)).toBe(false);
    expect(swageExitEnabled('?swageExit=0')).toBe(false);
  });
});

describe('loose needle swage exit', () => {
  it('pulls the second thread point part of the way onto the swage line', async () => {
    const { alignLooseSwageExit, LOOSE_ALIGN_SHARE } = await import('./swageExit');
    const strandPoints = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.1, 0)];
    const stilled: number[] = [];
    const strand = { points: strandPoints, restLength: 0.1, stillPoints: (i: Iterable<number>) => stilled.push(...i) };
    alignLooseSwageExit(strand, [new THREE.Vector3(0, 0, 0), new THREE.Vector3(1, 0, 0)], new THREE.Matrix4(), true);
    expect(strandPoints[1].x).toBeCloseTo(-0.1 * LOOSE_ALIGN_SHARE);
    expect(strandPoints[1].y).toBeCloseTo(-0.1 * (1 - LOOSE_ALIGN_SHARE));
    expect(stilled).toEqual([1]);
  });
});
