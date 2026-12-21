import { describe, expect, it } from 'vitest';
import type { TrackingEvent } from '../input/trackingEventLog';
import { StitchEventWatcher, type StitchState } from './stitchEvents';

const base: StitchState = { holder: null, inTissue: false, passes: 0, tears: 0, rejection: null };

describe('stitch events', () => {
  it('logs each step of a stitch once, when it changes', () => {
    const logged: TrackingEvent[] = [];
    const watcher = new StitchEventWatcher((event) => logged.push(event));
    watcher.update(base, 0);
    expect(watcher.update({ ...base, holder: 'right' }, 10)).toEqual(['pickup']);
    expect(watcher.update({ ...base, holder: 'right' }, 20)).toEqual([]);
    expect(watcher.update({ ...base, holder: 'right', inTissue: true }, 30)).toEqual(['entry']);
    expect(watcher.update({ ...base, holder: 'left', passes: 1 }, 40)).toEqual(['handoff', 'pass']);
    expect(watcher.update({ ...base, holder: null, passes: 1, rejection: 'torn skin holds no stitch' }, 50)).toEqual(['release', 'refused']);
    expect(logged.map((event) => event.t)).toEqual([10, 30, 40, 40, 50, 50]);
    expect(logged[5]).toMatchObject({ kind: 'stitch', event: 'refused', reason: 'torn skin holds no stitch' });
  });
});
