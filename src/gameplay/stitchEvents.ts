/**
 * Stitch events in tracking recordings (2026-12-21, build 0.545). Recordings held only marker and
 * pose events, so the time a stitch took could not be split into its steps (Lance, 2026-12-20:
 * "suturing feels clunky"). Each practice frame this compares the needle's grip and pass state with
 * the last frame and logs what changed: pickup, release, handoff, skin entry, completed pass, tear,
 * and a refused entry. Logged only while a recording runs (logTrackingEvent is a no-op otherwise).
 */
import { logTrackingEvent, type TrackingEvent } from '../input/trackingEventLog';

export type StitchEventName = 'pickup' | 'release' | 'handoff' | 'entry' | 'pass' | 'tear' | 'refused';

export interface StitchState {
  /** Instrument holding the needle ('left'/'right'), or null. */
  holder: string | null;
  inTissue: boolean;
  passes: number;
  tears: number;
  rejection: string | null;
}

export class StitchEventWatcher {
  private last: StitchState | null = null;
  constructor(private readonly log: (event: TrackingEvent) => void = logTrackingEvent) {}

  update(state: StitchState, now: number): StitchEventName[] {
    const last = this.last;
    this.last = { ...state };
    if (!last) return [];
    const names: StitchEventName[] = [];
    if (state.holder !== last.holder) {
      if (last.holder === null) names.push('pickup');
      else if (state.holder === null) names.push('release');
      else names.push('handoff');
    }
    if (state.inTissue && !last.inTissue) names.push('entry');
    if (state.passes > last.passes) names.push('pass');
    if (state.tears > last.tears) names.push('tear');
    if (state.rejection !== null && state.rejection !== last.rejection) names.push('refused');
    for (const name of names) {
      this.log({ t: now, kind: 'stitch', event: name, holder: state.holder, ...(name === 'refused' ? { reason: state.rejection! } : {}) });
    }
    return names;
  }
}
