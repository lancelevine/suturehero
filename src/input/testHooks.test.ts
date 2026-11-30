import { describe, expect, it } from 'vitest';
import { devTestFlag } from './testHooks';

describe('devTestFlag', () => {
  it('reads a flag from the given scope in development', () => {
    expect(devTestFlag('__forceCenter', { __forceCenter: true })).toBe(true);
    expect(devTestFlag('__forceCenter', {})).toBe(false);
  });
});
