import { describe, expect, it } from 'vitest';
import { tipBuried } from './buriedTip';

describe('buried needle tip', () => {
  it('warns only near the end of the arc with no exit', () => {
    expect(tipBuried(null, false)).toBe(false);
    expect(tipBuried(-1, false)).toBe(false);
    expect(tipBuried(-0.1, false)).toBe(true);
    expect(tipBuried(-0.1, true)).toBe(false);
  });
});
