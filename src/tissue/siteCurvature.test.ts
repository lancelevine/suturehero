import { expect, it } from 'vitest';
import { curvatureDrop, curvatureFor, SITE_CURVATURE, siteCurvatureRequested } from './siteCurvature';

it('bends the pad only with the switch on, more for curved sites', () => {
  expect(siteCurvatureRequested('')).toBe(false);
  expect(siteCurvatureRequested('?siteCurvature=1')).toBe(true);
  expect(curvatureFor('hand', false)).toBe(0);
  expect(curvatureFor('hand', true)).toBe(SITE_CURVATURE.hand);
  expect(curvatureFor('back', true)).toBe(0);
  expect(curvatureFor(undefined, true)).toBe(0);
  expect(curvatureDrop(0, 0.09)).toBe(0);
  expect(curvatureDrop(1, 0.09)).toBeCloseTo(0.09);
  expect(curvatureFor('hand', true)).toBeGreaterThan(curvatureFor('forearm', true));
});
