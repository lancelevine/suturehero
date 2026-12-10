import { describe, expect, it } from 'vitest';
import { chartForLayout, STRAIGHT_CHART } from './woundChart';
import { generateWound, type WoundLayout } from './woundLayout';

describe('woundChart', () => {
  it('is the identity for the straight wound', () => {
    expect(STRAIGHT_CHART.toWound(0.3, -0.7)).toEqual({ u: 0.3, v: -0.7, limb: 0 });
    expect(STRAIGHT_CHART.toWorld(0.3, -0.7)).toEqual({ x: 0.3, z: -0.7 });
  });
  it('matches x and z for a straight generated cut along z', () => {
    const line: WoundLayout = { kind: 'jagged', seed: 0, limbs: [{ points: [[0, -27], [0, 27]] }] };
    const chart = chartForLayout(line, 27);
    const p = chart.toWound(0.2, 0.5);
    expect(p.u).toBeCloseTo(0.2, 9);
    expect(p.v).toBeCloseTo(0.5, 9);
    expect(chart.toWound(-0.2, 0.5).u).toBeCloseTo(-0.2, 9);
  });
  it('round-trips points near a curved cut and keeps u as the distance across it', () => {
    const chart = chartForLayout(generateWound('curved', 5), 27);
    for (const [x, z] of [[0.1, 0], [-0.15, 0.4], [0.05, -0.6]]) {
      const w = chart.toWound(x, z);
      const back = chart.toWorld(w.u, w.v);
      expect(back.x).toBeCloseTo(x, 3);
      expect(back.z).toBeCloseTo(z, 3);
    }
  });
  it('lays stellate limbs end to end along v and tells the sides of a limb apart', () => {
    const layout = generateWound('stellate', 4);
    const chart = chartForLayout(layout, 27);
    const [px, pz] = layout.limbs[1].points[10].map((value) => value / 27);
    const [qx, qz] = layout.limbs[1].points[11].map((value) => value / 27);
    const nx = qz - pz;
    const nz = -(qx - px);
    const length = Math.hypot(nx, nz);
    // From the middle of a segment, so both sides project onto the same point of the cut.
    const mx = (px + qx) / 2;
    const mz = (pz + qz) / 2;
    const right = chart.toWound(mx + (nx / length) * 0.01, mz + (nz / length) * 0.01);
    const left = chart.toWound(mx - (nx / length) * 0.01, mz - (nz / length) * 0.01);
    expect(right.limb).toBe(1);
    expect(right.u).toBeGreaterThan(0);
    expect(left.u).toBeLessThan(0);
    expect(Math.abs(right.v - left.v)).toBeLessThan(1e-6);
  });
});

describe('deformThroughChart', () => {
  it('pulls points towards a curved cut the way the straight wound pulls them towards x = 0', async () => {
    const { deformThroughChart } = await import('./woundChart');
    const layout = generateWound('curved', 5);
    const chart = chartForLayout(layout, 27);
    const close = (u: number, y: number, v: number) => ({ x: u * 0.5, y, z: v });
    const start = chart.toWorld(0.2, 0.1);
    const moved = deformThroughChart(chart, { x: start.x, y: 0.4, z: start.z }, close);
    const after = chart.toWound(moved.x, moved.z);
    expect(after.u).toBeCloseTo(0.1, 3);
    expect(after.v).toBeCloseTo(0.1, 3);
    expect(moved.y).toBe(0.4);
    expect(deformThroughChart(STRAIGHT_CHART, { x: 0.2, y: 0.4, z: 0.1 }, close)).toEqual({ x: 0.1, y: 0.4, z: 0.1 });
  });
});

describe('limbs along v', () => {
  it('leaves a gap wider than a stitch\'s closure reach between limbs, and maps to one limb on request', async () => {
    const { LIMB_V_GAP } = await import('./woundChart');
    const layout = generateWound('stellate', 4);
    const chart = chartForLayout(layout, 27);
    const endOf0 = chart.toWound(...(layout.limbs[0].points.at(-1)!.map((value) => value / 27) as [number, number])).v;
    const startOf1 = chart.toWound(...(layout.limbs[1].points[3].map((value) => value / 27) as [number, number])).v;
    expect(startOf1 - endOf0).toBeGreaterThan(LIMB_V_GAP * 0.9);
    expect(LIMB_V_GAP).toBeGreaterThan(0.6 * 3);
    const [x, z] = layout.limbs[2].points[20].map((value) => value / 27);
    expect(chart.toWoundOnLimb(x, z, 2).limb).toBe(2);
    expect(chart.toWoundOnLimb(x, z, 2).u).toBeCloseTo(0, 6);
    expect(chart.vRange[1] - chart.vRange[0]).toBeGreaterThan(LIMB_V_GAP * (layout.limbs.length - 1));
  });
});

describe('limbVRanges', () => {
  it('lists each limb in order, its length long, LIMB_V_GAP apart, spanning vRange', async () => {
    const { chartForLayout, LIMB_V_GAP, STRAIGHT_CHART } = await import('./woundChart');
    const { generateWound } = await import('./woundLayout');
    const mmPerUnit = 27;
    const layout = generateWound('stellate', 5);
    const chart = chartForLayout(layout, mmPerUnit);
    const ranges = chart.limbVRanges;
    expect(ranges).toHaveLength(layout.limbs.length);
    expect(ranges[0][0]).toBeCloseTo(chart.vRange[0], 9);
    expect(ranges.at(-1)![1]).toBeCloseTo(chart.vRange[1], 9);
    layout.limbs.forEach(({ points }, k) => {
      let length = 0;
      for (let i = 1; i < points.length; i++) length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
      expect(ranges[k][1] - ranges[k][0]).toBeCloseTo(length / mmPerUnit, 9);
      if (k) expect(ranges[k][0] - ranges[k - 1][1]).toBeCloseTo(LIMB_V_GAP, 9);
    });
    expect(STRAIGHT_CHART.limbVRanges).toEqual([]);
  });
});
