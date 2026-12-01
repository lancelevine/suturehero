import { describe, expect, it } from 'vitest';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import { describeEndurance } from './endurance';

const pass = (offMm: number) => ({ entryEdge: 0.2, exitEdge: 0.2 + offMm / SCENE_MM_PER_UNIT });

it('compares the first and last five passes', () => {
  expect(describeEndurance([pass(0.5)])).toMatch(/drift shows after 10/);
  const run = [...Array(5)].map(() => pass(0.5)).concat([...Array(5)].map(() => pass(1.5)));
  expect(describeEndurance(run)).toBe('Endurance: 10/20 passes · symmetry 0.5 → 1.5 mm (getting worse)');
});

describe('endurance tremor drift', () => {
  it('splits session tremor into passes and reports the drift', async () => {
    const { EnduranceTremor, describeEndurance } = await import('./endurance');
    const tracker = new EnduranceTremor();
    let sumSq = 0;
    let count = 0;
    // Ten passes of 10 samples each; tremor rises from 0.1 to 0.3 mm.
    for (let pass = 1; pass <= 10; pass++) {
      const tremor = pass <= 5 ? 0.1 : 0.3;
      sumSq += tremor * tremor * 10;
      count += 10;
      tracker.update(pass, { sumSq, count });
    }
    expect(tracker.perPass[0]).toBeCloseTo(0.1);
    expect(tracker.perPass[9]).toBeCloseTo(0.3);
    const passes = Array.from({ length: 10 }, () => ({ entryEdge: 1, exitEdge: 1 }));
    expect(describeEndurance(passes, tracker.perPass)).toContain('tremor 0.10 → 0.30 mm (getting worse)');
    tracker.update(0, { sumSq: 0, count: 0 });
    expect(tracker.perPass).toHaveLength(0);
  });
});
