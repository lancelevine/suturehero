import { describe, expect, it } from 'vitest';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { describeEndurance } from './endurance';

const pass = (offMm: number) => ({ entryEdge: 0.2, exitEdge: 0.2 + offMm / SCENE_MM_PER_UNIT });

it('compares the first and last five passes', () => {
  expect(describeEndurance([pass(0.5)])).toMatch(/drift shows after 10/);
  const run = [...Array(5)].map(() => pass(0.5)).concat([...Array(5)].map(() => pass(1.5)));
  expect(describeEndurance(run)).toBe('Endurance: 10/20 passes · symmetry 0.5 → 1.5 mm (getting worse)');
});

describe('endurance drift', () => {
  it('splits session tremor and time into passes and reports the drift', async () => {
    const { EnduranceDrift, describeEndurance } = await import('./endurance');
    const drift = new EnduranceDrift();
    let sumSq = 0;
    let count = 0;
    // Ten passes of 10 samples each; tremor rises from 0.1 to 0.3 mm and passes slow from 20 to 40 s.
    let now = 0;
    for (let pass = 1; pass <= 10; pass++) {
      const tremor = pass <= 5 ? 0.1 : 0.3;
      sumSq += tremor * tremor * 10;
      count += 10;
      now += pass <= 5 ? 20 : 40;
      drift.update(pass, { sumSq, count }, now);
    }
    expect(drift.tremorPerPass[0]).toBeCloseTo(0.1);
    expect(drift.tremorPerPass[9]).toBeCloseTo(0.3);
    const passes = Array.from({ length: 10 }, () => ({ entryEdge: 1, exitEdge: 1 }));
    const line = describeEndurance(passes, drift.tremorPerPass, drift.secondsPerPass);
    expect(line).toContain('tremor 0.10 → 0.30 mm (getting worse)');
    expect(line).toContain('20 → 40 s per pass (slowing)');
    drift.update(0, { sumSq: 0, count: 0 }, 0);
    expect(drift.tremorPerPass).toHaveLength(0);
    expect(drift.secondsPerPass).toHaveLength(0);
  });
});
