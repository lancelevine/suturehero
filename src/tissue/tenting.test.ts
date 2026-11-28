import { describe, expect, it } from 'vitest';
import { MAX_TENT, tentDepth } from './tenting';

describe('tissue tenting', () => {
  it('dents the skin under a tip pressing close, deepest under it', () => {
    expect(tentDepth(0, 0, null, 0.41)).toBe(0);
    expect(tentDepth(0, 0, { x: 0, y: 0.6, z: 0 }, 0.41)).toBe(0);
    expect(tentDepth(0, 0, { x: 0, y: 0.41, z: 0 }, 0.41)).toBeCloseTo(MAX_TENT, 9);
    expect(tentDepth(0.06, 0, { x: 0, y: 0.41, z: 0 }, 0.41)).toBeLessThan(MAX_TENT);
    expect(tentDepth(0.3, 0, { x: 0, y: 0.41, z: 0 }, 0.41)).toBe(0);
  });
});
