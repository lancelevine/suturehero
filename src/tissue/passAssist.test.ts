import { expect, it } from 'vitest';
import { assistedAngle, ASSIST_GAIN } from './passAssist';

it('amplifies the hand’s forward progress and backs out 1:1', () => {
  expect(assistedAngle(1, 1, 1.1)).toBeCloseTo(1 + 0.1 * ASSIST_GAIN);
  expect(assistedAngle(1.2, 1.1, 1.0)).toBeCloseTo(1.1);
  expect(assistedAngle(1, 1, 1)).toBe(1);
});

it('keeps the needle ahead once the hand stops (no snap back)', () => {
  let needle = 0;
  let hand = 0;
  for (let i = 0; i < 10; i++) { const next = hand + 0.05; needle = assistedAngle(needle, hand, next); hand = next; }
  expect(needle).toBeCloseTo(0.5 * ASSIST_GAIN);
  expect(assistedAngle(needle, hand, hand)).toBeCloseTo(needle);
});
