import { describe, expect, it } from 'vitest';
import { woundHalfLength, woundLengthRequested, woundSpec } from './woundLength';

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
  it('takes any length in mm and a strip width, clamped, with the case builder', () => {
    expect(woundSpec('?caseBuilder=1&woundLengthMm=54').halfLength).toBeCloseTo(1, 9);
    expect(woundSpec('?caseBuilder=1&woundLengthMm=54&woundLength=long').lengthMm).toBe(54);
    expect(woundSpec('?caseBuilder=1&woundLengthMm=5000').lengthMm).toBe(200);
    expect(woundSpec('?woundLengthMm=54').halfLength).toBe(1.1);
    expect(woundSpec('?caseBuilder=1&stripMm=24').stripHalfWidthMm).toBe(24);
    expect(woundSpec('?caseBuilder=1&stripMm=99').stripHalfWidthMm).toBe(25);
    expect(woundSpec('').stripHalfWidthMm).toBe(20);
  });
});
