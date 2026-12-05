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
