import { expect, it } from 'vitest';
import { assistedModeEnabled } from './assistedMode';

it('is on for a page and off with ?assist=0', () => {
  expect(assistedModeEnabled('')).toBe(true);
  expect(assistedModeEnabled('?sandbox=1')).toBe(true);
  expect(assistedModeEnabled('?assist=0')).toBe(false);
});

it('stays off without a page location (unit tests keep realistic physics)', () => {
  expect(assistedModeEnabled()).toBe(false);
});
