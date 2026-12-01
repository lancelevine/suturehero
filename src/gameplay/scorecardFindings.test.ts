import { describe, expect, it } from 'vitest';
import { TISSUE_LAYERS } from '../tissue/anatomy';
import { buildScorecard } from './scorecard';
import { passFindings, shareLevel } from './scorecardFindings';

describe('scorecard findings', () => {
  it('grades a share of fine passes', () => {
    expect(shareLevel(1)).toBe('good');
    expect(shareLevel(0.7)).toBe('fair');
    expect(shareLevel(0.2)).toBe('poor');
  });

  it('turns passes into bite depth, dead space and first-pass findings', () => {
    const deep = TISSUE_LAYERS.epidermis.top - TISSUE_LAYERS.dermis.bottom;
    const passes = [
      { deepestLayer: 'dermis' as const, depth: deep },
      { deepestLayer: 'dermis' as const, depth: deep },
      { deepestLayer: 'epidermis' as const, depth: 0.001 },
    ];
    const findings = passFindings({ passes, mmPerUnit: 10, firstPass: { backOuts: 0, undone: 0 } });
    expect(findings.map((f) => [f.metric, f.level])).toEqual([
      ['biteDepth', 'fair'],
      ['deadSpace', 'fair'],
      ['firstPassRate', 'good'],
    ]);
    const bite = buildScorecard(findings).find((c) => c.domain === 'Bite placement')!;
    expect(bite.worst?.metric).toBe('biteDepth');
    expect(passFindings({ passes: [], mmPerUnit: 10 })).toEqual([]);
  });
});
