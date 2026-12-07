import { describe, expect, it } from 'vitest';
import { END_TO_SIDE_NOTE, microsurgeryNotes, type MicrosurgeryNoteSources } from './microsurgeryNotes';
import { microProfile } from '../environments/MicroTargets';

const sources = (over: Partial<MicrosurgeryNoteSources> = {}): MicrosurgeryNoteSources => ({
  microsurgery: () => true, target: () => 'artery', wallHeld: () => false, passCircle: () => null,
  dilation: () => 'Dilated 120%', twist: () => 0, inkShown: () => true, stayTension: () => 1, backWallCaught: () => {}, mismatch: () => false, ...over,
});

describe('microsurgery notes', () => {
  it('are empty outside microsurgery', () => {
    const notes = microsurgeryNotes(sources({ microsurgery: () => false, target: () => 'vein' }));
    expect([notes.vesselMode(), notes.dilation(), notes.nerve(), notes.backWall()]).toEqual(['', '', '', '']);
  });
  it('coach the vein and diseased artery, and skip dilation for the nerve', () => {
    expect(microsurgeryNotes(sources({ target: () => 'vein' })).vesselMode()).toMatch(/collapsed/);
    expect(microsurgeryNotes(sources({ target: () => 'vein', wallHeld: () => true })).vesselMode()).toMatch(/held open/);
    expect(microsurgeryNotes(sources({ target: () => 'diseased-artery' })).vesselMode()).toMatch(/inside-out/);
    expect(microsurgeryNotes(sources()).dilation()).toBe('Dilated 120% · ');
    expect(microsurgeryNotes(sources({ target: () => 'nerve' })).dilation()).toBe('');
    expect(microsurgeryNotes(sources()).nerve()).toMatch(/ · $/);
  });
  it('flags a bite through the back wall', () => {
    let caught = 0;
    const vessel = microProfile('artery');
    const deep = { centreY: vessel.centerY + vessel.outerRadius * 0.2, radius: vessel.outerRadius * 2.5, x: -0.3 };
    const notes = microsurgeryNotes(sources({ passCircle: () => deep, backWallCaught: () => caught++ }));
    expect(notes.backWall()).not.toBe('');
    expect(caught).toBe(1);
  });
  it('adds the size-mismatch lumen match to the dilation note', () => {
    const notes = microsurgeryNotes(sources({ mismatch: () => true, endDilations: () => ({ left: 1, right: 1.3 }) }));
    expect(notes.dilation()).toMatch(/^Dilated 120% · Size mismatch: small end opens to 91% .*✓ · $/);
    expect(microsurgeryNotes(sources({ endDilations: () => ({ left: 1, right: 1 }) })).dilation()).toBe('Dilated 120% · ');
  });
  it('coaches heel and toe first for an end-to-side join', () => {
    expect(microsurgeryNotes(sources({ endToSide: () => true })).vesselMode()).toBe(END_TO_SIDE_NOTE);
    expect(microsurgeryNotes(sources({ endToSide: () => false })).vesselMode()).toBe('');
  });
});
