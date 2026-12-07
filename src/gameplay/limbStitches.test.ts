import { describe, expect, it } from 'vitest';
import { describeLimbStitches, limbStitches } from './limbStitches';
import { cutLengthMm, generateWound, type WoundLayout } from '../tissue/woundLayout';

const straight: WoundLayout = { kind: 'jagged', seed: 0, limbs: [{ points: [[0, -30], [0, 30]] }] };

describe('limbStitches', () => {
  it('finds the limb, position, slant and edge shift of each stitch', () => {
    const { stitches, open } = limbStitches(straight, [{ entry: [-4, 0], exit: [4, 0] }, { entry: [-4, 8], exit: [4, 12] }]);
    expect(open).toEqual([]);
    expect(stitches[0]).toMatchObject({ limb: 0, alongMm: 30 });
    expect(stitches[0].slantDeg).toBeCloseTo(0, 6);
    expect(stitches[1].edgeShiftMm).toBeCloseTo(4, 6);
    expect(stitches[1].slantDeg).toBeGreaterThan(20);
  });
  it('lists open limbs of a stellate wound and gaps on a stitched one', () => {
    const wound = generateWound('stellate', 4);
    const [x, z] = wound.limbs[0].points[5];
    const tangent = [wound.limbs[0].points[6][0] - x, wound.limbs[0].points[6][1] - z];
    const length = Math.hypot(tangent[0], tangent[1]);
    const across = [tangent[1] / length * 3, -tangent[0] / length * 3];
    const summary = limbStitches(wound, [{ entry: [x - across[0], z - across[1]], exit: [x + across[0], z + across[1]] }]);
    expect(summary.open.length).toBe(wound.limbs.length - 1);
    // The centre is shared, not a free end: only the stretch out to the limb's tip counts.
    const limbMm = cutLengthMm({ ...wound, limbs: [wound.limbs[0]] });
    expect(summary.largestGapMm[0]).toBeCloseTo(limbMm - summary.stitches[0].alongMm, 6);
    expect(describeLimbStitches(summary, wound.limbs.length)).toContain(`1/${wound.limbs.length} limbs stitched`);
  });
});

describe('limbClosureFinding', () => {
  const twoLimbs = { kind: 'stellate' as const, seed: 0, limbs: [{ points: [[0, 0], [0, 20]] as [number, number][] }, { points: [[0, 0], [20, 0]] as [number, number][] }] };
  it('is poor while a limb has no stitch, fair with a gap, good when every limb is closed evenly', async () => {
    const { limbClosureFinding } = await import('./limbStitches');
    expect(limbClosureFinding(limbStitches(twoLimbs, []), 2)).toBeNull();
    expect(limbClosureFinding(limbStitches(twoLimbs, [{ entry: [-3, 5], exit: [3, 5] }]), 2)?.level).toBe('poor');
    const sparse = limbClosureFinding(limbStitches(twoLimbs, [{ entry: [-3, 5], exit: [3, 5] }, { entry: [5, -3], exit: [5, 3] }]), 2);
    expect(sparse?.level).toBe('fair');
    expect(sparse?.text).toMatch(/gap over 10 mm/);
    const even = [4, 10, 16].flatMap((d) => [{ entry: [-3, d], exit: [3, d] }, { entry: [d, -3], exit: [d, 3] }]) as { entry: [number, number]; exit: [number, number] }[];
    expect(limbClosureFinding(limbStitches(twoLimbs, even), 2)).toEqual({ metric: 'limbClosure', level: 'good', text: 'Wound limbs: all 2 closed, square and evenly spaced' });
  });
});
