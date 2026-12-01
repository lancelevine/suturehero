import { expect, it } from 'vitest';
import { courseFindings } from './courseScorecard';

it('builds course findings from the stitch reviews plus registered checks', () => {
  const source = { finished: () => true, stitches: () => [{ review: ['Knot: secure', 'Edges everted'], mismatch: 0 }, { review: ['Knot: may slip'], mismatch: 0 }] };
  const findings = courseFindings(source, [{ metric: 'airKnot', level: 'good', text: 'none' }]);
  expect(findings.map((f) => f.metric)).toEqual(['stitchOutcome', 'stepOff', 'healingOutlook', 'airKnot']);
  expect(findings[0].text).toBe('Knot security: 1/2 secure');
});
