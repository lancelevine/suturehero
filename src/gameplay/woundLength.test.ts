import { describe, expect, it } from 'vitest';
import { woundHalfLength, woundLengthRequested } from './woundLength';

describe('woundLength', () => {
  it('is standard without the case builder', () => {
    expect(woundLengthRequested('?woundLength=long')).toBe('standard');
    expect(woundHalfLength('')).toBe(1.1);
  });
  it('follows the switch with the case builder', () => {
    expect(woundHalfLength('?caseBuilder=1&woundLength=short')).toBe(0.55);
    expect(woundHalfLength('?caseBuilder=1&woundLength=long')).toBe(1.5);
    expect(woundHalfLength('?caseBuilder=1&woundLength=odd')).toBe(1.1);
  });
});
