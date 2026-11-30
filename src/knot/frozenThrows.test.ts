import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ThreadStrand } from '../suture/ThreadStrand';
import { FrozenThrows, type FreezableThrow } from './frozenThrows';

const seated = (first: number, last: number, coordinate: number): FreezableThrow => ({ phase: 'seated', first, last, shortMaterialCoordinate: coordinate });

function setup() {
  const long = new ThreadStrand(3.8, 80), short = new ThreadStrand(1, 30);
  const frozen = new FrozenThrows();
  frozen.enabled = true;
  return { long, short, frozen };
}

describe('FrozenThrows', () => {
  it('freezes seated throws below the newest one, never the newest', () => {
    const { long, short, frozen } = setup();
    const lower = seated(5, 15, 10), upper = seated(17, 27, 12);
    frozen.update([lower, upper], 2, long, short, []);
    expect(frozen.isFrozen(lower)).toBe(true);
    expect(frozen.isFrozen(upper)).toBe(false);
  });

  it('only freezes throws counted as seated in the stack', () => {
    const { long, short, frozen } = setup();
    const lower = seated(5, 15, 10), upper = seated(17, 27, 12);
    frozen.update([lower, upper], 0, long, short, []);
    expect(frozen.count).toBe(0);
  });

  it('anchors frozen points where they were when frozen', () => {
    const { long, short, frozen } = setup();
    const lower = seated(5, 15, 10);
    long.points[8].set(1, 2, 3);
    frozen.update([lower, seated(17, 27, 12)], 2, long, short, []);
    long.points[8].set(9, 9, 9);
    const pins = new Map([[long, new Map<number, THREE.Vector3>()], [short, new Map<number, THREE.Vector3>()]]);
    frozen.addPins(pins, long, short);
    expect(pins.get(long)!.get(8)!.toArray()).toEqual([1, 2, 3]);
    expect(pins.get(short)!.has(10)).toBe(true);
  });

  it('keeps an existing grip pin instead of the frozen position', () => {
    const { long, short, frozen } = setup();
    frozen.update([seated(5, 15, 10), seated(17, 27, 12)], 2, long, short, []);
    const held = new THREE.Vector3(7, 7, 7);
    const pins = new Map([[long, new Map([[8, held]])], [short, new Map<number, THREE.Vector3>()]]);
    frozen.addPins(pins, long, short);
    expect(pins.get(long)!.get(8)).toBe(held);
  });

  it('unfreezes a throw that an instrument grips', () => {
    const { long, short, frozen } = setup();
    const lower = seated(5, 15, 10), stack = [lower, seated(17, 27, 12)];
    frozen.update(stack, 2, long, short, []);
    frozen.update(stack, 2, long, short, [{ strand: long, index: 12 }]);
    expect(frozen.isFrozen(lower)).toBe(false);
  });

  it('does nothing when switched off', () => {
    const { long, short, frozen } = setup();
    frozen.enabled = false;
    frozen.update([seated(5, 15, 10), seated(17, 27, 12)], 2, long, short, []);
    expect(frozen.count).toBe(0);
  });
});
