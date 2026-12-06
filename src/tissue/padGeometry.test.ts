import { expect, it } from 'vitest';
import { padLengthFor, STANDARD_PAD_LENGTH, PAD_CONTACT_HALF_WIDTH, PAD_HALF_BOX_WIDTH, PAD_HALF_CENTRE_X, PAD_HALF_LENGTH, PAD_HALF_WIDTH, PAD_LENGTH, WOUND_GAP_HALF } from './padGeometry';

it('pad dimensions are consistent with each other', () => {
  expect(PAD_HALF_WIDTH).toBeCloseTo(WOUND_GAP_HALF + PAD_HALF_BOX_WIDTH, 12);
  expect(PAD_HALF_CENTRE_X).toBeCloseTo(WOUND_GAP_HALF + PAD_HALF_BOX_WIDTH / 2, 12);
  expect(PAD_HALF_LENGTH * 2).toBe(PAD_LENGTH);
  expect(PAD_CONTACT_HALF_WIDTH).toBeGreaterThan(PAD_HALF_WIDTH);
});

it('the pad grows only for wounds too long for the standard pad', () => {
  expect(PAD_LENGTH).toBe(STANDARD_PAD_LENGTH);
  expect(padLengthFor(1.1)).toBe(STANDARD_PAD_LENGTH);
  expect(padLengthFor(2)).toBeCloseTo(2 * (2 + 0.575), 9);
});
