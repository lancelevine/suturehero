import { describe, expect, it } from 'vitest';
import { cutLengthMm, generateWound, JAGGED_WANDER_MM, nearestCut, STELLATE_LIMB_RANGE, WOUND_SPAN_MM, woundLayoutRequested } from './woundLayout';

describe('woundLayout', () => {
  it('gives the same wound for the same seed and a different one for another seed', () => {
    expect(generateWound('stellate', 7)).toEqual(generateWound('stellate', 7));
    expect(generateWound('jagged', 7)).not.toEqual(generateWound('jagged', 8));
  });
  it('makes stellate wounds of 3–5 limbs from the centre, within the wound span', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const wound = generateWound('stellate', seed);
      expect(wound.limbs.length).toBeGreaterThanOrEqual(STELLATE_LIMB_RANGE.min);
      expect(wound.limbs.length).toBeLessThanOrEqual(STELLATE_LIMB_RANGE.max);
      for (const { points } of wound.limbs) {
        expect(points[0]).toEqual([0, 0]);
        for (const [x, z] of points) expect(Math.hypot(x, z)).toBeLessThan(WOUND_SPAN_MM / 2 + JAGGED_WANDER_MM);
      }
    }
  });
  it('makes a jagged tear that wanders off the straight line but stays within a few mm', () => {
    const { points } = generateWound('jagged', 3).limbs[0];
    const wander = Math.max(...points.map(([x]) => Math.abs(x)));
    expect(wander).toBeGreaterThan(0.3);
    expect(wander).toBeLessThanOrEqual(JAGGED_WANDER_MM);
    expect(cutLengthMm(generateWound('jagged', 3))).toBeGreaterThan(WOUND_SPAN_MM);
  });
  it('makes a curved wound centred on the wound line, ends to one side and middle to the other', () => {
    const { points } = generateWound('curved', 5).limbs[0];
    const first = points[0][0];
    const middle = points[Math.floor(points.length / 2)][0];
    expect(Math.abs(first + middle)).toBeLessThan(1e-9);
    expect(Math.abs(middle - first)).toBeGreaterThan(7);
    expect(points[points.length - 1][0]).toBeCloseTo(first, 9);
  });
  it('finds the nearest cut and its direction for a stitch', () => {
    const wound = generateWound('curved', 5);
    const middle = wound.limbs[0].points[30];
    const near = nearestCut(wound, middle[0] + 3, middle[1]);
    expect(near.limb).toBe(0);
    expect(near.distance).toBeLessThanOrEqual(3 + 1e-9);
    expect(Math.hypot(...near.tangent)).toBeCloseTo(1, 9);
  });
  it('reads the wound from the address, random by default and fixed with a seed', () => {
    expect(woundLayoutRequested('?wound=stellate')).toBeNull();
    expect(woundLayoutRequested('?woundShape=jagged&woundSeed=42')).toEqual(generateWound('jagged', 42));
    expect(woundLayoutRequested('?woundShape=stellate', () => 9)).toEqual(generateWound('stellate', 9));
    expect(woundLayoutRequested('?woundShape=random&woundSeed=4')).toEqual(generateWound('jagged', 4));
  });
});

describe('woundRecord', () => {
  it('names the wound a session used, for results and exports', async () => {
    const { woundRecord, woundRecordLabel } = await import('./woundLayout');
    // The unified model is the default since build 0.417; woundModel=simple selects the earlier one.
    expect(woundRecord('')).toEqual({ kind: 'straight', seed: null, model: 'chart' });
    expect(woundRecord('?woundModel=simple').model).toBe('simple');
    const record = woundRecord('?woundShape=stellate&woundSeed=4&woundModel=chart');
    expect(record).toEqual({ kind: 'stellate', seed: 4, model: 'chart' });
    expect(woundRecordLabel(record)).toBe('stellate seed 4 (chart)');
  });
});
