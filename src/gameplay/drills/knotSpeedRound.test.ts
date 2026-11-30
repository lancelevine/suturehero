import { describe, expect, it } from 'vitest';
import { KnotSpeedRound, describeKnotResult, gradeKnot } from './knotSpeedRound';

const ideal = { secure: true, square: true, flat: true };

describe('knot speed round', () => {
  it('grades quality first: an insecure knot is Off however fast', () => {
    expect(gradeKnot(ideal)).toBe('perfect');
    expect(gradeKnot({ ...ideal, flat: false })).toBe('good');
    expect(gradeKnot({ ...ideal, square: false, flat: false })).toBe('off');
    expect(gradeKnot({ ...ideal, secure: false })).toBe('off');
  });

  it('finishes after three knots and a careful round outscores a fast sloppy one', () => {
    const careful = new KnotSpeedRound(), fast = new KnotSpeedRound();
    for (let i = 0; i < 3; i++) careful.recordKnot(ideal, 60);
    for (let i = 0; i < 3; i++) fast.recordKnot({ ...ideal, flat: false }, 5);
    expect(careful.finished).toBe(true);
    expect(careful.summary().score).toBeGreaterThan(fast.summary().score);
    expect(careful.summary().stars).toBe(3);
  });

  it('describes a knot for the instruction line', () => {
    const round = new KnotSpeedRound();
    const result = round.recordKnot({ ...ideal, square: false }, 31.24)!;
    expect(describeKnotResult(result, 1, 3)).toBe('Knot 1/3 · Good (not square) · 31.2 s');
  });
});
