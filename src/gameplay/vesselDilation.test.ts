import { describe, expect, it } from 'vitest';
import { describeDilation, dilateStep, dilationState } from './vesselDilation';

it('grades dilation and tears the intima when overdone', () => {
  expect(dilationState(1, false)).toBe('not dilated');
  let state = { dilation: 1, torn: false };
  for (let i = 0; i < 4; i++) state = dilateStep(state.dilation, state.torn);
  expect(dilationState(state.dilation, state.torn)).toBe('dilated');
  expect(describeDilation(state.dilation, state.torn)).toBe('Dilated 120% ✓ · lumen open');
  for (let i = 0; i < 4; i++) state = dilateStep(state.dilation, state.torn);
  expect(state.torn).toBe(true);
  expect(describeDilation(state.dilation, state.torn)).toMatch(/^Intima torn/);
});

describe('VesselEnds', () => {
  it('dilates each end on its own; the join follows the smaller end, a tear in either counts', async () => {
    const { VesselEnds, DILATION_STEP } = await import('./vesselDilation');
    const ends = new VesselEnds();
    ends.dilate('left');
    expect(ends.ends.left.dilation).toBeCloseTo(1 + DILATION_STEP);
    expect(ends.joinDilation).toBe(1);
    expect(ends.describe()).toMatch(/^Left end: .* · right end: Dilate the vessel ends/);
    ends.dilate('right');
    expect(ends.describe()).toMatch(/^Both ends:/);
    for (let i = 0; i < 10; i++) ends.dilate('right');
    expect(ends.torn).toBe(true);
    ends.reset();
    expect(ends.torn).toBe(false);
  });
});
