import { expect, it } from 'vitest';
import { describeVesselKnots, vesselKnotSide } from './vesselKnots';

const vessel = { centerY: 1, innerRadius: 0.3 };

it('tells knots outside the wall from knots in the lumen', () => {
  expect(vesselKnotSide({ y: 1.42, z: 0 }, vessel)).toBe('outside');
  expect(vesselKnotSide({ y: 1.1, z: 0.1 }, vessel)).toBe('inside the lumen');
  expect(describeVesselKnots([])).toBe('');
  expect(describeVesselKnots(['outside', 'inside the lumen'])).toContain('1/2 inside the lumen');
  expect(describeVesselKnots(['outside'])).toBe('Vessel knots: all 1 outside the lumen ✓');
});
