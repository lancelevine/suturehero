import { describe, expect, it } from 'vitest';
import { closedAbsX, END_TAPER, incisionClosure } from './incisionEnds';

describe('incisionClosure', () => {
  it('is open along the wound and shut past both ends', () => {
    expect(incisionClosure(0, 1.1)).toBe(0);
    expect(incisionClosure(1.1 - END_TAPER, 1.1)).toBe(0);
    expect(incisionClosure(1.1, 1.1)).toBe(1);
    expect(incisionClosure(-1.5, 1.1)).toBe(1);
    expect(incisionClosure(1.1 - END_TAPER / 2, 1.1)).toBeCloseTo(0.5, 6);
  });
});

describe('closedAbsX', () => {
  it('moves the cut face to the centre and keeps the outer edge', () => {
    expect(closedAbsX(0.05, 2.67)).toBeCloseTo(0, 6);
    expect(closedAbsX(2.67, 2.67)).toBeCloseTo(2.67, 6);
    expect(closedAbsX(1.36, 2.67)).toBeCloseTo(1.36 - 0.025, 6);
  });
});
