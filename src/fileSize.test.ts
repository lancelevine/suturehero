import { describe, expect, it } from 'vitest';
import mainSource from './main.ts?raw';
import trackingSource from './tracking.ts?raw';

/**
 * Size guard (Lance, 2026-11-28): main.ts and tracking.ts must not keep growing. New features go in
 * their own modules and only add a mount call or a note registration here. Lower these limits as
 * the files are split; never raise them to make a change fit.
 */
const FILES: Array<{ file: string; source: string; limit: number }> = [
  { file: 'src/main.ts', source: mainSource, limit: 778 },
  { file: 'src/tracking.ts', source: trackingSource, limit: 831 },
];

describe('large file size guard', () => {
  for (const { file, source, limit } of FILES) {
    it(`${file} stays at or under ${limit} lines`, () => {
      const lines = source.split('\n').length;
      expect(lines, `${file} has ${lines} lines; move new wiring into a module instead`).toBeLessThanOrEqual(limit);
    });
  }
});
