import { expect, it } from 'vitest';
import { CUTTING_IN_VESSEL_TEAR_FACTOR, needleDragRequested, pointTearFactor, TAPER_IN_SKIN_TEAR_FACTOR } from './needlePoint';

it('keeps the skin rule and adds the vessel rule only behind the switch', () => {
  expect(pointTearFactor('skin', 'taper', false)).toBe(TAPER_IN_SKIN_TEAR_FACTOR);
  expect(pointTearFactor('skin', 'cutting', true)).toBe(1);
  expect(pointTearFactor('microsurgery', 'cutting', false)).toBe(1);
  expect(pointTearFactor('microsurgery', 'cutting', true)).toBe(CUTTING_IN_VESSEL_TEAR_FACTOR);
  expect(pointTearFactor('microsurgery', 'taper', true)).toBe(1);
  expect(needleDragRequested('?needleDrag=1')).toBe(true);
  expect(needleDragRequested('')).toBe(false);
});
