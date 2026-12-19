import { expect, it } from 'vitest';
import { tearingEnabled } from './tearingSwitch';

it('keeps tissue tearing off unless ?tearing=1', () => {
  expect(tearingEnabled('')).toBe(false);
  expect(tearingEnabled('?tearing=0')).toBe(false);
  expect(tearingEnabled('?environment=skin&tearing=1')).toBe(true);
});
