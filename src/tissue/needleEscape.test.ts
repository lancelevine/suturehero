import { expect, it } from 'vitest';
import { advanceAngle, needleEscapeEnabled } from './needleEscape';

it('takes the reading that moved farther, in either direction, when escape is on', () => {
  expect(advanceAngle(1, 1, 0.5, true)).toBe(0.5);
  expect(advanceAngle(1, 1.4, 1.1, true)).toBe(1.4);
  expect(advanceAngle(1, 1, 0.5, false)).toBe(1);
});

it('is on by default and ?needleEscape=0 turns it off', () => {
  expect(needleEscapeEnabled('')).toBe(true);
  expect(needleEscapeEnabled('?needleEscape=0')).toBe(false);
});
