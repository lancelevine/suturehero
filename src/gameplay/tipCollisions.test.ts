import { describe, expect, it } from 'vitest';
import { SHAFT_MM, ShaftCrossingCounter, segmentGap, TipCollisionCounter } from './tipCollisions';

it('counts each bump once and ignores needle handoffs', () => {
  const counter = new TipCollisionCounter();
  for (const distance of [10, 2, 1, 4, 2, 8]) counter.update(distance, false);
  expect(counter.count).toBe(1);
  counter.update(2, false);
  counter.update(9, false);
  expect(counter.count).toBe(2);
  counter.update(1, true);
  counter.update(9, false);
  expect(counter.count).toBe(2);
  counter.reset();
  expect(counter.count).toBe(0);
});

describe('shaft crossings', () => {
  const shaft = (x: number, y: number, z: number, dx: number, dz: number) => ({ from: { x, y, z }, to: { x: x + dx * SHAFT_MM, y, z: z + dz * SHAFT_MM } });
  it('counts shafts scissoring away from the tips once', () => {
    const counter = new ShaftCrossingCounter();
    counter.update(shaft(-30, 0, 0, 1, 1), shaft(30, 1, 0, -1, 1));
    counter.update(shaft(-30, 0, 0, 1, 1), shaft(30, 1, 0, -1, 1));
    expect(counter.count).toBe(1);
    counter.update(shaft(-30, 0, 0, 1, 1), shaft(30, 20, 0, -1, 1));
    counter.update(shaft(-30, 0, 0, 1, 1), shaft(30, 1, 0, -1, 1));
    expect(counter.count).toBe(2);
  });
  it('leaves tips touching to the tip-collision counter and ignores parallel shafts apart', () => {
    const counter = new ShaftCrossingCounter();
    counter.update(shaft(0, 0, 0, 1, 1), shaft(1, 0, 0, -1, 1));
    counter.update(shaft(0, 0, 0, 0, 1), shaft(20, 0, 0, 0, 1));
    expect(counter.count).toBe(0);
    expect(segmentGap(shaft(0, 0, 0, 0, 1), shaft(20, 0, 0, 0, 1)).distance).toBeCloseTo(20);
  });
});
