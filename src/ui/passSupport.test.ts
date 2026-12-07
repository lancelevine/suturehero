import { expect, it } from 'vitest';
import { passSupportState } from './passSupport';

it('names the pass-support state', () => {
  expect(passSupportState(false, true, true)).toBe('idle');
  expect(passSupportState(true, false, false)).toBe('entry');
  expect(passSupportState(true, true, false)).toBe('opposite');
  expect(passSupportState(true, true, true)).toBe('aligned');
});
