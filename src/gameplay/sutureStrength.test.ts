import { describe, expect, it } from 'vitest';
import { BreakMonitor, describePull, resolveSize } from './sutureStrength';

it('snaps finer sutures sooner, only after the pull holds over the limit', () => {
  const fine = resolveSize('6-0');
  const monitor = new BreakMonitor();
  expect(monitor.update(0.6, 0.05, fine)).toBe(false);
  expect(monitor.update(0.6, 0.05, fine)).toBe(false);
  expect(monitor.update(0.6, 0.06, fine)).toBe(true);
  const thick = new BreakMonitor();
  for (let i = 0; i < 10; i++) expect(thick.update(0.6, 0.05, resolveSize('3-0'))).toBe(false);
  expect(describePull(thick.peakShare, resolveSize('3-0'))).toBe('Pull: peak 59% of 3-0 breaking point');
  expect(resolveSize('nope').id).toBe('3-0');
});

describe('StrandBreaks', () => {
  it('cuts a strand held past its breaking point 60 % along, and reports the peak pull', async () => {
    const { StrandBreaks, resolveSize, SNAP_HOLD_SECONDS } = await import('./sutureStrength');
    const size = resolveSize('6-0');
    const cuts: Array<[string, number]> = [];
    const strand = (name: string) => ({ name, count: 40 });
    const free = {
      active: true,
      long: strand('long'),
      short: strand('short'),
      tension: { long: { demand: size.breakDemand * 1.2 }, short: { demand: 0 } },
      minimumCut: (_s: { name: string; count: number }) => 10,
      cut: (s: { name: string; count: number }, at: number) => { cuts.push([s.name, at]); return true; },
    };
    const breaks = new StrandBreaks();
    expect(breaks.update(free, SNAP_HOLD_SECONDS / 2, size)).toBe(false);
    expect(breaks.update(free, SNAP_HOLD_SECONDS, size)).toBe(true);
    expect(cuts).toEqual([['long', 24]]);
    expect(breaks.note(true, size)).toMatch(/^Pull: peak 100% of 6-0/);
    expect(breaks.note(false, size)).toBe('');
    expect(breaks.long.peakShare).toBe(0);
  });
});
