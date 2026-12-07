import { describe, expect, it } from 'vitest';
import { endProfile, endScale, MISMATCH_SCALE, vesselMismatchRequested } from './vesselMismatch';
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
});
