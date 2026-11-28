import { describe, expect, it } from 'vitest';
import { describePatency, patencyTest } from './patencyTest';

const even = (n: number) => Array.from({ length: n }, (_, i) => (i * 2 * Math.PI) / n);

describe('patency test', () => {
  it('passes an even, clean anastomosis', () => {
    const r = patencyTest(even(8), Array(8).fill(false), 8);
    expect(r.patent).toBe(true);
    expect(describePatency(r)).toContain('patent');
  });
  it('leaks where a stitch is missing', () => {
    const angles = even(8).filter((_, i) => i !== 3);
    const r = patencyTest(angles, Array(7).fill(false), 8);
    expect(r.leaks).toHaveLength(1);
    expect(describePatency(r)).toContain('90° gap after stitch 3');
  });
  it('reports no flow when a stitch caught the back wall', () => {
    const r = patencyTest(even(8), [false, true, ...Array(6).fill(false)], 8);
    expect(r.patent).toBe(false);
    expect(describePatency(r)).toContain('stitch 2 caught the back wall');
    expect(patencyTest([], [], 8).leaks).toHaveLength(1);
  });
});

import { PatencyLog } from './patencyTest';
describe('patency log', () => {
  it('records back-wall catches per saved stitch and clears stale results', () => {
    const log = new PatencyLog();
    log.markCaught();
    log.saveStitch();
    log.saveStitch();
    expect(log.backWalled).toEqual([true, false]);
    expect(log.run([0, 1], 8)).toContain('stitch 1 caught the back wall');
    log.saveStitch();
    expect(log.text).toBe('');
    log.clear();
    expect(log.backWalled).toEqual([]);
  });
});
