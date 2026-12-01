import { describe, expect, it } from 'vitest';
import { RotationScore } from './rotationScore';

describe('rotate, do not push', () => {
  it('scores the share of in-tissue time without forcing', () => {
    const score = new RotationScore();
    expect(score.rotatingShare).toBeNull();
    score.update(false, true, 1);
    score.update(true, false, 3);
    score.update(true, true, 1);
    expect(score.rotatingShare).toBeCloseTo(0.75, 6);
  });
});

describe('BiteRotation', () => {
  it('grades each bite from entry to exit', async () => {
    const { BiteRotation, describeLastBiteRotation } = await import('./rotationScore');
    const bites = new BiteRotation();
    bites.update(true, false, 1);
    bites.update(true, false, 1);
    bites.update(false, false, 0.1);
    bites.update(true, true, 1);
    bites.update(true, false, 1);
    bites.update(false, false, 0.1);
    expect(bites.bites).toEqual([1, 0.5]);
    expect(describeLastBiteRotation(bites.bites)).toBe('Last bite 50% pushed off the curve · turn the wrist to follow the needle · 1/2 bites rotated');
    bites.reset();
    expect(describeLastBiteRotation(bites.bites)).toBe('');
  });
});
