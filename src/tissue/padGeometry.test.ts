import { expect, it } from 'vitest';
import { PAD_CONTACT_HALF_WIDTH, PAD_HALF_BOX_WIDTH, PAD_HALF_CENTRE_X, PAD_HALF_LENGTH, PAD_HALF_WIDTH, PAD_LENGTH, WOUND_GAP_HALF } from './padGeometry';

it('pad dimensions are consistent with each other', () => {
  expect(PAD_HALF_WIDTH).toBeCloseTo(WOUND_GAP_HALF + PAD_HALF_BOX_WIDTH, 12);
  expect(PAD_HALF_CENTRE_X).toBeCloseTo(WOUND_GAP_HALF + PAD_HALF_BOX_WIDTH / 2, 12);
  expect(PAD_HALF_LENGTH * 2).toBe(PAD_LENGTH);
  expect(PAD_CONTACT_HALF_WIDTH).toBeGreaterThan(PAD_HALF_WIDTH);
});
