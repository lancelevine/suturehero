import { describe, expect, it } from 'vitest';
import { wallBands } from './ArteryTissue';
import { LAYER_SHARE } from '../gameplay/vesselLayers';

describe('vessel cut-face layer bands', () => {
  it('runs intima, media, adventitia from the lumen out, covering the whole wall in the bite check shares', () => {
    const bands = wallBands({ adventitia: 'a', media: 'm', intima: 'i' });
    expect(bands.map((b) => b.name)).toEqual(['intima', 'media', 'adventitia']);
    expect(bands[0].inner).toBe(0);
    expect(bands[2].outer).toBe(1);
    expect(bands[0].outer).toBeCloseTo(LAYER_SHARE.intima);
    expect(bands[2].outer - bands[2].inner).toBeCloseTo(LAYER_SHARE.adventitia);
    bands.slice(1).forEach((band, i) => expect(band.inner).toBe(bands[i].outer));
  });
});
