import { expect, it } from 'vitest';
import { FORGET_MS, GROUP_MOVE_PX, STILL_MS, StaticStrayFilter, staticStrayFilterRequested } from './staticStrayMarkers';

const square = (id: number, x: number, y: number) => ({ id, corners: [{ x: x - 5, y: y - 5 }, { x: x + 5, y: y - 5 }, { x: x + 5, y: y + 5 }, { x: x - 5, y: y + 5 }] });
const groups = [[0, 1, 2, 3, 4, 5, 6, 7], [10, 11, 12, 13, 14, 15, 16, 17]];

it('leaves out a marker that stays put while the rest of its instrument moves, until it moves', () => {
  const filter = new StaticStrayFilter(true);
  let ids: number[] = [];
  // The forceps (11, 12) sweeps sideways; a printed 17 on the wall stays at (600, 60).
  for (let t = 0; t <= STILL_MS + 500; t += 33) {
    const x = 300 + t * 0.05;
    ids = filter.filter([square(11, x, 300), square(12, x + 20, 300), square(17, 600, 60)], t, groups).map((m) => m.id);
  }
  expect(GROUP_MOVE_PX).toBeLessThan((STILL_MS + 500) * 0.05);
  expect(ids).toEqual([11, 12]);
  // A brief dropout keeps the flag; moving clears it.
  expect(filter.filter([square(11, 500, 300)], STILL_MS + 600, groups).map((m) => m.id)).toEqual([11]);
  expect(filter.filter([square(11, 505, 300), square(17, 600, 60)], STILL_MS + 700, groups).map((m) => m.id)).toEqual([11]);
  expect(filter.filter([square(11, 510, 300), square(17, 650, 60)], STILL_MS + 800, groups).map((m) => m.id)).toEqual([11, 17]);
});

it('never removes markers of an instrument that is held still', () => {
  const filter = new StaticStrayFilter(true);
  let ids: number[] = [];
  for (let t = 0; t <= STILL_MS * 2; t += 33) ids = filter.filter([square(11, 300, 300), square(12, 320, 300), square(17, 340, 300)], t, groups).map((m) => m.id);
  expect(ids).toEqual([11, 12, 17]);
});

it('forgets a marker gone longer than FORGET_MS, and does nothing when switched off', () => {
  const filter = new StaticStrayFilter(true);
  for (let t = 0; t <= STILL_MS + 500; t += 33) filter.filter([square(11, 300 + t * 0.05, 300), square(17, 600, 60)], t, groups);
  expect(filter.strays.has(17)).toBe(true);
  filter.filter([square(11, 500, 300)], STILL_MS + 600 + FORGET_MS, groups);
  expect(filter.strays.has(17)).toBe(false);
  const off = new StaticStrayFilter(false);
  for (let t = 0; t <= STILL_MS + 500; t += 33) expect(off.filter([square(11, 300 + t * 0.05, 300), square(17, 600, 60)], t, groups)).toHaveLength(2);
  expect(staticStrayFilterRequested('?staticStray=off')).toBe(false);
  expect(staticStrayFilterRequested('')).toBe(true);
});
