import { describe, expect, it } from 'vitest';
import { describeSetupCheck, setupCheck } from './setupCheck';

const names = { forceps: 'forceps', needleDriver: 'needle driver' };

describe('setup check', () => {
  it('reports unseen and single-camera instruments', () => {
    expect(setupCheck({ forceps: { seenAgoMs: 20, stereo: true }, needleDriver: { seenAgoMs: 30, stereo: true } }, true, names).ok).toBe(true);
    const r = setupCheck({ forceps: { seenAgoMs: null, stereo: false }, needleDriver: { seenAgoMs: 30, stereo: false } }, true, names);
    expect(describeSetupCheck(r)).toBe('Setup check · not seen: forceps · seen by one camera only: needle driver · bring the markers into view of the cameras');
    expect(setupCheck({ forceps: { seenAgoMs: 20, stereo: false }, needleDriver: { seenAgoMs: 30, stereo: false } }, false, names).ok).toBe(true);
  });
});
