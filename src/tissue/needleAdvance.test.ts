import { expect, it } from 'vitest';
import { gripAdvanceEnabled } from './needleAdvance';

it('advances from the grip position unless ?needleAdvance=rotation', () => {
  expect(gripAdvanceEnabled('')).toBe(true);
  expect(gripAdvanceEnabled('?needleAdvance=rotation')).toBe(false);
});
