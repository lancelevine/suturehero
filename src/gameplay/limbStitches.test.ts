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
