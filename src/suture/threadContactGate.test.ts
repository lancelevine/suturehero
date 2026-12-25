import { expect, it } from 'vitest';
import { instrumentThreadContactActive, threadContactAlways } from './threadContactGate';

const idle = { needleInTissue: false, threadedPasses: 0, threadGripped: false, freeTying: false };

it('leaves the loose thread alone before the first pass, so reaching for the needle does not push it away', () => {
  expect(instrumentThreadContactActive(idle, false)).toBe(false);
});

it('turns contact on in a pass, once the thread is threaded, while it is gripped, or while tying', () => {
  expect(instrumentThreadContactActive({ ...idle, needleInTissue: true }, false)).toBe(true);
  expect(instrumentThreadContactActive({ ...idle, threadedPasses: 1 }, false)).toBe(true);
  expect(instrumentThreadContactActive({ ...idle, threadGripped: true }, false)).toBe(true);
  expect(instrumentThreadContactActive({ ...idle, freeTying: true }, false)).toBe(true);
});

it('?threadContact=always restores contact at all times', () => {
  expect(threadContactAlways('?threadContact=always')).toBe(true);
  expect(threadContactAlways('')).toBe(false);
  expect(instrumentThreadContactActive(idle, true)).toBe(true);
});
