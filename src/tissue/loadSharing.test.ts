import { describe, expect, it } from 'vitest';
import { loadShares, MIN_SHARE } from './loadSharing';

describe('load sharing between stitches', () => {
  it('eases a stitch as close neighbours are added', () => {
    expect(loadShares([0])).toEqual([1]);
    const [first] = loadShares([0, 0.2]);
    expect(first).toBeLessThan(1);
    expect(loadShares([0, 2])[0]).toBe(1);
    expect(Math.min(...loadShares([0, 0.01, 0.02, 0.03, 0.04, 0.05]))).toBe(MIN_SHARE);
  });
});
