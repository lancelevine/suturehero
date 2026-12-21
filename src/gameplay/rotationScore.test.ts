import { describe, expect, it } from 'vitest';
import { MIN_FORCING_S, minForcingSeconds, PullThroughRotation, RotationScore } from './rotationScore';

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

describe('short forcing spikes', () => {
  it('ignores spikes under MIN_FORCING_S and counts a sustained stretch from its start', () => {
    const score = new RotationScore(MIN_FORCING_S);
    for (let i = 0; i < 6; i++) score.update(true, true, 0.02);
    score.update(true, false, 0.02);
    expect(score.pushingSeconds).toBe(0);
    for (let i = 0; i < 25; i++) score.update(true, true, 0.02);
    expect(score.pushingSeconds).toBeCloseTo(0.5);
  });
  it('counts every frame when switched to instant', () => {
    const score = new RotationScore(0);
    score.update(true, true, 0.02);
    expect(score.pushingSeconds).toBeCloseTo(0.02);
    expect(minForcingSeconds('?forcingScore=instant')).toBe(0);
    expect(minForcingSeconds('')).toBe(MIN_FORCING_S);
  });
});

describe('pull-through after a regrasp', () => {
  it('grades each pull from the regrasp until the needle leaves the tissue', () => {
    const pull = new PullThroughRotation(MIN_FORCING_S);
    for (let i = 0; i < 20; i++) pull.update(true, false, true, 0.05);
    expect(pull.pulls).toEqual([]);
    pull.update(true, true, false, 0.05);
    for (let i = 0; i < 19; i++) pull.update(true, false, false, 0.05);
    pull.update(false, false, false, 0.05);
    pull.update(true, true, false, 0.05);
    for (let i = 0; i < 19; i++) pull.update(true, false, true, 0.05);
    pull.update(false, false, false, 0.05);
    expect(pull.pulls).toHaveLength(2);
    expect(pull.followed).toBe(1);
  });
});
