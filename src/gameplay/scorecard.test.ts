import { describe, expect, it } from 'vitest';
import { buildScorecard, domainOf, SCORECARD_DOMAINS } from './scorecard';

describe('scorecard', () => {
  it('puts every metric in exactly one area', () => {
    const all = Object.values(SCORECARD_DOMAINS).flat();
    expect(new Set(all).size).toBe(all.length);
    expect(domainOf('airKnot')).toBe('Knot quality');
    expect(domainOf('unknown')).toBeNull();
  });

  it('shows the worst finding first and tiers by the share of good findings', () => {
    const cards = buildScorecard([
      { metric: 'biteDepth', level: 'good', text: 'depth even' },
      { metric: 'deadSpace', level: 'poor', text: 'dead space at stitch 2' },
      { metric: 'stitchOrder', level: 'fair', text: 'order skipped' },
      { metric: 'gapScan', level: 'good', text: 'no gaps' },
    ]);
    const bite = cards.find((c) => c.domain === 'Bite placement')!;
    expect(bite.worst?.text).toBe('dead space at stitch 2');
    expect(bite.findings.map((f) => f.level)).toEqual(['poor', 'fair', 'good']);
    expect(bite.tier).toBeNull();
    const closure = cards.find((c) => c.domain === 'Closure result')!;
    expect(closure.worst).toBeNull();
    expect(closure.tier).toBe('gold');
    expect(cards.find((c) => c.domain === 'Efficiency')!.tier).toBeNull();
  });
});
