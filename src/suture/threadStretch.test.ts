import { describe, expect, it } from 'vitest';
import { stretchedKnot } from './threadStretch';

describe('thread stretch', () => {
  it('flags a seated monofilament knot snugged too hard, not silk or a gentle snug', () => {
    expect(stretchedKnot('prolene', 0.8, true)).toBe(true);
    expect(stretchedKnot('prolene', 0.3, true)).toBe(false);
    expect(stretchedKnot('silk', 0.8, true)).toBe(false);
    expect(stretchedKnot('nylon', 0.8, false)).toBe(false);
  });
});
