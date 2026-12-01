import { expect, it } from 'vitest';
import type { SandboxSummary } from './sandboxSummary';
import { isoWeek, weeklyCsv, weeklyRows } from './weeklyReport';

const session = (at: string, meanBiteMm: number | null, stitches = 2, secureKnots = 1): SandboxSummary => ({
  at, passes: 4, tears: 1, cutThroughs: 0, meanBiteMm, worstAsymmetryMm: null, meanDepthMm: null, meanEntryAngleDeg: null,
  crossingShare: null, stitches, secureKnots, spacingMm: [],
});

it('labels ISO weeks', () => {
  expect(isoWeek(new Date('2026-12-01T10:00:00Z'))).toBe('2026-W49');
  expect(isoWeek(new Date('2027-01-01T10:00:00Z'))).toBe('2026-W53');
});

it('groups saved sessions by week with sums and means', () => {
  const rows = weeklyRows([session('2026-12-01T10:00:00Z', 4), session('2026-12-02T10:00:00Z', 6), session('2026-12-08T10:00:00Z', null), session('bad', 1)]);
  expect(rows).toEqual([
    { week: '2026-W49', sessions: 2, passes: 8, tears: 2, meanBiteMm: 5, secureKnotShare: 0.5 },
    { week: '2026-W50', sessions: 1, passes: 4, tears: 1, meanBiteMm: null, secureKnotShare: 0.5 },
  ]);
  expect(weeklyCsv([session('2026-12-01T10:00:00Z', 4)], 'P-ABC234')).toBe('trainee,week,sessions,passes,tears,mean_bite_mm,secure_knot_share\n"P-ABC234",2026-W49,1,4,1,4.00,0.50\n');
});
