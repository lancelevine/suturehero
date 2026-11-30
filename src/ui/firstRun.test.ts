import { expect, it } from 'vitest';
import { advanceFirstRun, finishFirstRun, FIRST_RUN_STEPS, shouldShowFirstRun } from './firstRun';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

it('shows the walkthrough once, never to automated browsers', () => {
  const storage = memory();
  expect(FIRST_RUN_STEPS).toHaveLength(4);
  expect(shouldShowFirstRun(storage, true)).toBe(false);
  expect(shouldShowFirstRun(storage, false)).toBe(true);
  finishFirstRun(storage);
  expect(shouldShowFirstRun(storage, false)).toBe(false);
});


it('moves past steps the setup checklist confirms, and stops at manual ones', () => {
  const done = new Set(['[data-status-item="cameras"][data-ok="true"]']);
  expect(advanceFirstRun(0, (s) => done.has(s))).toBe(1);
  done.add('[data-status-item="neutral"][data-ok="true"]');
  expect(advanceFirstRun(0, (s) => done.has(s))).toBe(2);
  expect(advanceFirstRun(2, () => true)).toBe(2);
});
