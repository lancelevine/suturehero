import { describe, expect, it } from 'vitest';
import { exitIndex, threadLockedAtExit } from './threadLoopTopology';

type P = { x: number; y: number; z: number };
const p = (x: number, y: number, z: number): P => ({ x, y, z });
const exit = p(0, 0, 0);

/** Strand from the needle eye (first) back to the exit (last), then on into the tissue. */
function strand(needleToExit: P[]): P[] {
  return [...needleToExit, exit, p(0, -0.05, -0.05), p(0, -0.05, -0.2)];
}

/** A loop leaving the exit and lying across x at height 0.06, then the needle side coming round. */
function loopThenNeedleSide(needleSideHeight: number): P[] {
  return strand([
    p(0.1, needleSideHeight + 0.01, 0.4),
    p(0.1, needleSideHeight, 0.1),
    p(0.1, needleSideHeight, -0.1),
    p(-0.1, 0.02, -0.1),
    p(-0.1, 0.06, 0.0),
    p(0.2, 0.06, 0.0),
    p(0.05, 0.03, 0.0),
  ]);
}

describe('threadLockedAtExit', () => {
  it('finds the needle side passing under the loop that leaves the exit', () => {
    expect(threadLockedAtExit(loopThenNeedleSide(0.005), exit)).toBe(true);
  });

  it('does not count the needle side lying over the loop', () => {
    expect(threadLockedAtExit(loopThenNeedleSide(0.12), exit)).toBe(false);
  });

  it('does not count a plain thread leading straight away from the exit', () => {
    const points = strand([p(1, 0.4, 0), p(0.7, 0.3, 0), p(0.4, 0.15, 0), p(0.2, 0.06, 0), p(0.05, 0.02, 0)]);
    expect(threadLockedAtExit(points, exit)).toBe(false);
  });

  it('does not count slack lying flat on the skin and crossing itself (no under-pass)', () => {
    const flat = loopThenNeedleSide(0.06);
    expect(threadLockedAtExit(flat, exit)).toBe(false);
  });

  it('ignores crossings far from the exit', () => {
    const far = loopThenNeedleSide(0.005).map((q, i, all) => (i < all.length - 4 ? p(q.x + 2, q.y, q.z) : q));
    expect(threadLockedAtExit(far, exit)).toBe(false);
  });
});

describe('exitIndex', () => {
  it('finds the strand point at the exit', () => {
    expect(exitIndex([p(1, 1, 1), p(0.01, 0, 0), p(0, -1, 0)], exit)).toBe(1);
  });
});
