import { describe, expect, it } from 'vitest';
import { crossingStitchCount, describeDogEars, dogEarFinding, dogEarRequested, dogEars, END_ZONE } from './dogEar';

const ends = { min: -1.1, max: 1.1 };
const stitch = (z: number, skew = 0) => ({ entry: { x: 0.2, z }, exit: { x: -0.2, z: z + skew } });

describe('dogEars', () => {
  it('is flat for an even straight closure', () => {
    const passes = [-0.75, -0.37, 0, 0.37, 0.75].map((z) => stitch(z));
    const r = dogEars({ passes, ellipseRatio: null, ends });
    expect(r.near.excess).toBe(0);
    expect(r.far.excess).toBe(0);
  });

  it('raises a dog-ear on a short ellipse that end stitches flatten', () => {
    const middle = [-0.55, 0, 0.55].map((z) => stitch(z));
    const before = dogEars({ passes: middle, ellipseRatio: 2, ends });
    expect(before.near.excess).toBeGreaterThan(0);
    expect(before.far.excess).toBeGreaterThan(0);
    const after = dogEars({ passes: [...middle, ...[-1, -0.85, 0.85, 1].map((z) => stitch(z))], ellipseRatio: 2, ends });
    expect(after.near.excess).toBe(0);
    expect(after.far.excess).toBe(0);
    expect(after.far.endStitches).toBeGreaterThanOrEqual(2);
  });

  it('pushes uneven steps toward one end', () => {
    const passes = [-0.6, -0.2, 0.2, 0.6].map((z) => stitch(z, 0.06));
    const r = dogEars({ passes, ellipseRatio: null, ends });
    expect(r.far.excess).toBeGreaterThan(r.near.excess);
  });

  it('ignores passes that do not cross the wound', () => {
    const r = dogEars({ passes: [{ entry: { x: 0.2, z: 0 }, exit: { x: 0.1, z: 0 } }], ellipseRatio: null, ends });
    expect(r.near.endStitches + r.far.endStitches).toBe(0);
    expect(crossingStitchCount([{ entry: { x: 0.2, z: 0 }, exit: { x: 0.1, z: 0 } }, stitch(0)])).toBe(1);
    expect(END_ZONE).toBeGreaterThan(0);
  });

  it('reads the switch and describes the ends', () => {
    expect(dogEarRequested('?wound=dogear')).toBe(true);
    expect(dogEarRequested('?dogEars=1')).toBe(true);
    expect(dogEarRequested('')).toBe(false);
    expect(describeDogEars({ near: { excess: 0.1, endStitches: 0 }, far: { excess: 0, endStitches: 2 } }, 27, 3)).toBe('Dog-ears: near end: dog-ear (2.7 mm excess) · add a stitch close to the end · far end flat');
  });
});

describe('dogEarFinding', () => {
  const end = (excess: number) => ({ excess, endStitches: 0 });
  it('grades the worse end', () => {
    expect(dogEarFinding({ near: end(0), far: end(0) }, 27, 3)?.level).toBe('good');
    expect(dogEarFinding({ near: end(0.04), far: end(0) }, 27, 3)?.level).toBe('fair');
    expect(dogEarFinding({ near: end(0), far: end(0.1) }, 27, 3)).toEqual({ metric: 'dogEar', level: 'poor', text: 'Dog-ear: 2.7 mm excess at an end' });
  });
  it('waits for a crossing stitch', () => {
    expect(dogEarFinding({ near: end(0.2), far: end(0.2) }, 27, 0)).toBeNull();
  });
});

describe('dogEarSites (any wound)', () => {
  it('gives the straight wound its two ends, matching dogEars', async () => {
    const { STRAIGHT_CHART } = await import('../tissue/woundChart');
    const { dogEarSites } = await import('./dogEar');
    const passes = [-0.55, 0, 0.55].map((z) => stitch(z));
    const sites = dogEarSites(STRAIGHT_CHART, passes, 2, false);
    const direct = dogEars({ passes, ellipseRatio: 2 });
    expect(sites).toHaveLength(2);
    expect(sites[0].excess).toBe(direct.near.excess);
    expect(sites[1].excess).toBe(direct.far.excess);
    expect(sites[0].world.x).toBe(0);
  });

  it('measures each end of a curved wound along its own cut, and flattens with end stitches', async () => {
    const { chartForLayout } = await import('../tissue/woundChart');
    const { generateWound } = await import('../tissue/woundLayout');
    const { dogEarSites } = await import('./dogEar');
    const mmPerUnit = 27;
    const chart = chartForLayout(generateWound('curved', 3), mmPerUnit);
    const [start, end] = chart.limbVRanges[0];
    const across = (v: number) => ({ entry: chart.toWorld(0.2, v), exit: chart.toWorld(-0.2, v) });
    const middle = [-0.4, 0, 0.4].map((f) => across((start + end) / 2 + f));
    const sites = dogEarSites(chart, middle, null, false);
    expect(sites).toHaveLength(2);
    expect(sites.every((s) => s.excess > 0)).toBe(true);
    const endVs = [start + 0.05, start + 0.2, start + 0.35, end - 0.35, end - 0.2, end - 0.05];
    const closed = dogEarSites(chart, [...middle, ...endVs.map(across)], null, false);
    expect(closed.every((s) => s.excess === 0)).toBe(true);
    const tip = chart.toWorld(0, end);
    expect(closed[1].world.x).toBeCloseTo(tip.x, 6);
  });

  it('counts only the outer end of each stellate limb', async () => {
    const { chartForLayout } = await import('../tissue/woundChart');
    const { generateWound } = await import('../tissue/woundLayout');
    const { dogEarSites, dogEarSitesFinding } = await import('./dogEar');
    const layout = generateWound('stellate', 5);
    const chart = chartForLayout(layout, 27);
    const sites = dogEarSites(chart, [], null, true);
    expect(sites).toHaveLength(layout.limbs.length);
    expect(new Set(sites.map((s) => s.limb)).size).toBe(layout.limbs.length);
    expect(dogEarSitesFinding(sites, 27, 0)).toBeNull();
  });
});

describe('dogEarSites review fixes', () => {
  it('does not call an unstitched limb flat, and grades only once every limb has a stitch', async () => {
    const { chartForLayout } = await import('../tissue/woundChart');
    const { generateWound } = await import('../tissue/woundLayout');
    const { dogEarSites, dogEarSitesFinding, describeDogEarSites } = await import('./dogEar');
    const layout = generateWound('stellate', 5);
    const chart = chartForLayout(layout, 27);
    const across = (limb: number, f: number) => {
      const [start, end] = chart.limbVRanges[limb];
      const v = start + (end - start) * f;
      return { entry: chart.toWorld(0.15, v), exit: chart.toWorld(-0.15, v) };
    };
    const oneLimb = [0.3, 0.6, 0.9].map((f) => across(0, f));
    const partial = dogEarSites(chart, oneLimb, null, true);
    expect(partial.filter((s) => s.stitched)).toHaveLength(1);
    expect(dogEarSitesFinding(partial, 27, 3)).toBeNull();
    expect(describeDogEarSites(partial, 27, 3)).toContain('not stitched yet');
    const all = layout.limbs.flatMap((_, limb) => [0.3, 0.6, 0.9].map((f) => across(limb, f)));
    const full = dogEarSites(chart, all, null, true);
    expect(full.every((s) => s.stitched)).toBe(true);
    expect(dogEarSitesFinding(full, 27, all.length)).not.toBeNull();
  });

  it('keeps the trainer ellipse excess on a generated wound', async () => {
    const { chartForLayout } = await import('../tissue/woundChart');
    const { generateWound } = await import('../tissue/woundLayout');
    const { dogEarSites } = await import('./dogEar');
    const chart = chartForLayout(generateWound('curved', 3), 27);
    const [start, end] = chart.limbVRanges[0];
    const n = 9;
    const even = Array.from({ length: n }, (_, i) => {
      const v = start + ((end - start) * (i + 1)) / (n + 1);
      return { entry: chart.toWorld(0.15, v), exit: chart.toWorld(-0.15, v) };
    });
    const plain = dogEarSites(chart, even, null, false);
    const trainer = dogEarSites(chart, even, 2, false);
    expect(trainer[0].excess).toBeGreaterThan(plain[0].excess);
  });

  it('names the number of ends when all are flat on a many-ended wound', async () => {
    const { dogEarSitesFinding } = await import('./dogEar');
    const site = (limb: number) => ({ excess: 0, endStitches: 2, limb, world: { x: 0, z: 0 }, stitched: true });
    expect(dogEarSitesFinding([site(0), site(1), site(2)], 27, 6)?.text).toBe('All 3 wound ends flat');
  });
});
