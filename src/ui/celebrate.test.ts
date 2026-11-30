import { describe, expect, it } from 'vitest';
import { celebrate, sparkCount } from './celebrate';

const on = { exam: false, reducedMotion: false, setting: null };

describe('celebrations', () => {
  it('scales with stars and adds a burst for a personal best', () => {
    expect(sparkCount(1, false, on)).toBeLessThan(sparkCount(3, false, on));
    expect(sparkCount(3, true, on)).toBeGreaterThan(sparkCount(3, false, on));
  });

  it('stays off in Exam mode, with reduced motion, when switched off, or with no stars', () => {
    expect(sparkCount(3, true, { ...on, exam: true })).toBe(0);
    expect(sparkCount(3, true, { ...on, reducedMotion: true })).toBe(0);
    expect(sparkCount(3, true, { ...on, setting: 'off' })).toBe(0);
    expect(sparkCount(0, true, on)).toBe(0);
  });

  it('does nothing without a page', () => {
    expect(celebrate(3, true)).toBe(0);
  });
});
