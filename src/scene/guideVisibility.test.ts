import { expect, it } from 'vitest';
import { guideVisibility } from './guideVisibility';

const base = { sandbox: false, guidedKnot: false, freeKnot: false, edgeHeld: false, positioningSkin: false, preparingEdge: false, passPhase: 'idle' };

it('shows both guides before a guided pass', () => {
  expect(guideVisibility(base)).toEqual({ grasp: true, placement: true });
});

it('hides the placement guide once the pass is under way and both guides while tying or in the Sandbox', () => {
  expect(guideVisibility({ ...base, passPhase: 'passing' })).toEqual({ grasp: true, placement: false });
  expect(guideVisibility({ ...base, passPhase: 'interrupted' }).placement).toBe(true);
  expect(guideVisibility({ ...base, freeKnot: true })).toEqual({ grasp: false, placement: false });
  expect(guideVisibility({ ...base, sandbox: true })).toEqual({ grasp: false, placement: false });
  expect(guideVisibility({ ...base, positioningSkin: true })).toEqual({ grasp: false, placement: true });
});

it('overrides the pass guide for planning, the Sandbox, tying and the guide switch', async () => {
  const { passGuideVisible } = await import('./guideVisibility');
  const on = { canPlanBites: false, sandbox: false, needleGuideOn: true, tying: false };
  expect(passGuideVisible(true, on)).toBe(true);
  expect(passGuideVisible(false, on)).toBe(false);
  expect(passGuideVisible(false, { ...on, canPlanBites: true })).toBe(true);
  expect(passGuideVisible(true, { ...on, sandbox: true, canPlanBites: true })).toBe(false);
  expect(passGuideVisible(true, { ...on, needleGuideOn: false })).toBe(false);
  expect(passGuideVisible(true, { ...on, tying: true })).toBe(false);
});
