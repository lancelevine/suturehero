import type { SandboxSummary } from './sandboxSummary';

/**
 * Weekly skills report (roadmap: exportable skills report, 2026-12-01): saved Sandbox sessions grouped
 * by ISO week, for a program director or researcher to see the trend. Means are over the sessions in
 * the week that measured them. Approximate practice-scene values.
 */
export interface WeekRow {
  week: string;
  sessions: number;
  passes: number;
  tears: number;
  meanBiteMm: number | null;
  secureKnotShare: number | null;
}

/** ISO week label, e.g. 2026-W49 (weeks start on Monday). */
export function isoWeek(date: Date) {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((day.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

export function weeklyRows(history: readonly SandboxSummary[]): WeekRow[] {
  const weeks = new Map<string, SandboxSummary[]>();
  for (const session of history) {
    const at = new Date(session.at);
    if (Number.isNaN(at.getTime())) continue;
    const label = isoWeek(at);
    weeks.set(label, [...(weeks.get(label) ?? []), session]);
  }
  const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
  return [...weeks.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([week, sessions]) => {
      const stitches = sessions.reduce((sum, s) => sum + s.stitches, 0);
      return {
        week,
        sessions: sessions.length,
        passes: sessions.reduce((sum, s) => sum + s.passes, 0),
        tears: sessions.reduce((sum, s) => sum + s.tears, 0),
        meanBiteMm: mean(sessions.map((s) => s.meanBiteMm).filter((v): v is number => v !== null)),
        secureKnotShare: stitches ? sessions.reduce((sum, s) => sum + s.secureKnots, 0) / stitches : null,
      };
    });
}

export function weeklyCsv(history: readonly SandboxSummary[], trainee: string) {
  const cell = (v: number | null, digits = 2) => (v === null ? '' : v.toFixed(digits));
  const quote = (text: string) => `"${text.replace(/"/g, '""')}"`;
  const lines = ['trainee,week,sessions,passes,tears,mean_bite_mm,secure_knot_share'];
  for (const row of weeklyRows(history)) {
    lines.push([quote(trainee), row.week, row.sessions, row.passes, row.tears, cell(row.meanBiteMm), cell(row.secureKnotShare)].join(','));
  }
  return lines.join('\n') + '\n';
}
