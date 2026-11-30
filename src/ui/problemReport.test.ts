import { expect, it } from 'vitest';
import { buildProblemReport, MAX_REPORT_ERRORS } from './problemReport';

it('builds a report with recent errors only and no personal fields', () => {
  const errors = Array.from({ length: MAX_REPORT_ERRORS + 5 }, (_, i) => ({ at: 't', message: `error ${i}` }));
  const report = buildProblemReport({
    build: '0.319', userAgent: 'UA', screen: { width: 1, height: 2, pixelRatio: 1 }, query: '?graphics=low',
    trackingStatus: 'Camera tracking off', errors, note: '  froze  ', at: new Date('2026-11-30T00:00:00Z'),
  });
  expect(report.errors).toHaveLength(MAX_REPORT_ERRORS);
  expect(report.errors.at(-1)!.message).toBe(`error ${MAX_REPORT_ERRORS + 4}`);
  expect(report.note).toBe('froze');
  expect(Object.keys(report)).not.toContain('trainee');
});
