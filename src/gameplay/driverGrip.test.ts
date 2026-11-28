import { describe, expect, it } from 'vitest';
import { driverGripWarning } from './driverGrip';

const base = { sensed: true, holdingNeedle: true, inTissue: true, openness: 0.15, fineNeedle: false };

describe('driver grip force', () => {
  it('warns on a loose grip, and on a crushing grip only for fine needles', () => {
    expect(driverGripWarning(base)).toBe('');
    expect(driverGripWarning({ ...base, openness: 0.4 })).toContain('spin');
    expect(driverGripWarning({ ...base, openness: 0 })).toBe('');
    expect(driverGripWarning({ ...base, openness: 0, fineNeedle: true })).toContain('bend');
    expect(driverGripWarning({ ...base, openness: 0.4, sensed: false })).toBe('');
  });
});
