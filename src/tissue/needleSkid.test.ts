import { describe, expect, it } from 'vitest';
import { needleSkidRequested, skids } from './needleSkid';

describe('needle skid', () => {
  it('skids only at shallow entry angles when switched on', () => {
    expect(skids(10, true)).toBe(true);
    expect(skids(45, true)).toBe(false);
    expect(skids(90, true)).toBe(false);
  });

  it('is off unless the page asks for it (0.498)', () => {
    expect(skids(10, false)).toBe(false);
    expect(needleSkidRequested('')).toBe(false);
    expect(needleSkidRequested('?needleSkid=1')).toBe(true);
  });
});
