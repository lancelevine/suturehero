import { describe, expect, it } from 'vitest';
import { describeLumenMatch, endProfile, endScale, joinTaper, JOIN_TAPER, MISMATCH_SCALE, vesselMismatchRequested } from './vesselMismatch';
import { vesselLayers } from './vesselLayers';

const vessel = { centerY: 0.5, innerRadius: 0.2, outerRadius: 0.25 };

describe('vessel size mismatch', () => {
  it('is off unless vesselMismatch=1, and then only the right end is smaller', () => {
    expect(vesselMismatchRequested('?vesselMismatch=1')).toBe(true);
    expect(vesselMismatchRequested('')).toBe(false);
    expect(endScale(1, true)).toBe(MISMATCH_SCALE);
    expect(endScale(-1, true)).toBe(1);
    expect(endProfile(vessel, 0.3, false)).toBe(vessel);
    expect(endProfile(vessel, -0.3, true)).toBe(vessel);
    expect(endProfile(vessel, 0.3, true).outerRadius).toBeCloseTo(0.25 * MISMATCH_SCALE);
  });
  it('checks a bite against the wall of its own end', () => {
    // Deepest point just inside the large wall's intima: full thickness on the large end, no purchase on the small end.
    const bite = { centreY: 0.5 + 0.3, radius: 0.3 + 0.21 };
    expect(vesselLayers(bite, endProfile(vessel, -0.3, true)).verdict).toBe('full thickness');
    expect(vesselLayers(bite, endProfile(vessel, 0.3, true)).caughtIntima).toBe(true);
    const shallow = { centreY: 0.5 + 0.3, radius: 0.3 - 0.24 };
    expect(vesselLayers(shallow, endProfile(vessel, -0.3, true)).verdict).toBe('adventitia only');
    expect(vesselLayers(shallow, endProfile(vessel, 0.3, true)).verdict).toBe('no purchase');
  });
  it('tapers both ends to a shared size at the join as it closes', () => {
    const gap = 0.3;
    expect(joinTaper(gap / 2, gap, 0, 1, MISMATCH_SCALE)).toBe(1);
    expect(joinTaper(gap / 2, gap, 1, 1, 1)).toBe(1);
    const mean = (1 + MISMATCH_SCALE) / 2;
    expect(1 * joinTaper(gap / 2, gap, 1, 1, MISMATCH_SCALE)).toBeCloseTo(mean);
    expect(MISMATCH_SCALE * joinTaper(-gap / 2, gap, 1, MISMATCH_SCALE, 1)).toBeCloseTo(mean);
    expect(joinTaper(gap / 2 + JOIN_TAPER, gap, 1, 1, MISMATCH_SCALE)).toBe(1);
    const half = joinTaper(gap / 2, gap, 0.5, 1, MISMATCH_SCALE);
    expect(half).toBeGreaterThan(mean);
    expect(half).toBeLessThan(1);
  });
  it('says how far the small end opens compared with the large end', () => {
    expect(describeLumenMatch(1, MISMATCH_SCALE)).toMatch(/70% .*dilate the small end/);
    expect(describeLumenMatch(1.1, MISMATCH_SCALE * 1.3)).toMatch(/83%/);
    expect(describeLumenMatch(1, 0.95)).toMatch(/✓/);
  });
});
