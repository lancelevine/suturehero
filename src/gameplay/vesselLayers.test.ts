import { describe, expect, it } from 'vitest';
import { LAYER_NOTES, vesselBiteNote, vesselLayers } from './vesselLayers';

// Wall from y 0.32 (lumen) to 0.40 (outside): thickness 0.08.
const vessel = { centerY: 0, innerRadius: 0.32, outerRadius: 0.4 };
const biteTo = (deepestY: number) => vesselLayers({ centreY: deepestY + 0.3, radius: 0.3 }, vessel);

describe('vessel wall layers', () => {
  it('classifies how deep the bite reaches into the near wall', () => {
    expect(biteTo(0.41).verdict).toBe('no purchase');
    expect(biteTo(0.385).verdict).toBe('adventitia only');
    expect(biteTo(0.35).verdict).toBe('missed intima');
    expect(biteTo(0.33).verdict).toBe('missed intima');
    expect(biteTo(0.325).verdict).toBe('full thickness');
    expect(biteTo(0.2)).toEqual({ verdict: 'full thickness', deepest: 'intima', caughtIntima: true });
  });

  it('warns only for the bites that need fixing', () => {
    expect(LAYER_NOTES['missed intima']).toMatch(/intimal flap/);
    expect(LAYER_NOTES['full thickness']).toBe('');
  });

  it('puts a back-wall catch ahead of the layer note', () => {
    expect(vesselBiteNote({ centreY: -0.2, radius: 0.3 }, vessel).backWall).toBe(true);
    const missed = vesselBiteNote({ centreY: 0.65, radius: 0.3 }, vessel);
    expect(missed.backWall).toBe(false);
    expect(missed.text).toMatch(/Intima missed/);
  });
});
