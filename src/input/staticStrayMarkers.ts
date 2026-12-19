/**
 * Static stray markers (build 0.521): a marker that stays put in one camera while other markers of its own
 * instrument move cannot be on that instrument, so it is left out of that camera's stereo fit until it moves.
 * Lance's 1:13 PM recording: a printed "17" on the microwave sat at one spot in camera 1 for 655 of 746
 * sightings, 200 px from the forceps (whose ring carries the real 17). It was in 65 of the 83 failed forceps
 * fits. A still instrument is never affected: its other markers do not move either.
 * Positions are in the camera's tracking image (px). `?staticStray=off` turns the filter off.
 */
import type { MarkerObservation } from './arucoTracking';

/** A marker counts as not moving while its centre stays this close to where it settled (px). */
export const STILL_RADIUS_PX = 3;
/** It must have stayed still at least this long (ms)… */
export const STILL_MS = 2000;
/** …while another marker of its instrument moved at least this far (px). */
export const GROUP_MOVE_PX = 30;
/** A marker missing from a frame keeps its place (and stray flag) this long, so flicker does not reset it (ms). */
export const FORGET_MS = 5000;

export function staticStrayFilterRequested(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('staticStray') !== 'off';
}

type Point = { x: number; y: number };
type Anchor = { at: Point; since: number; lastSeen: number; others: Map<number, Point> };

const centre = (marker: MarkerObservation): Point => ({
  x: marker.corners.reduce((sum, p) => sum + p.x, 0) / marker.corners.length,
  y: marker.corners.reduce((sum, p) => sum + p.y, 0) / marker.corners.length,
});

/** One camera's still markers. Call `filter` with each new frame's markers, in time order. */
export class StaticStrayFilter {
  private anchors = new Map<number, Anchor>();
  /** IDs currently left out. */
  readonly strays = new Set<number>();

  constructor(private readonly enabled = staticStrayFilterRequested()) {}

  clear() {
    this.anchors.clear();
    this.strays.clear();
  }

  /** The markers without static strays; `groups` lists each instrument's marker IDs. */
  filter(markers: readonly MarkerObservation[], now: number, groups: readonly (readonly number[])[]): MarkerObservation[] {
    if (!this.enabled) return [...markers];
    const centres = new Map(markers.filter((m) => m.corners.length > 0).map((m) => [m.id, centre(m)]));
    for (const [id, anchor] of [...this.anchors]) if (!centres.has(id) && now - anchor.lastSeen > FORGET_MS) { this.anchors.delete(id); this.strays.delete(id); }
    for (const [id, at] of centres) {
      const group = groups.find((ids) => ids.includes(id));
      const othersNow = new Map([...centres].filter(([other]) => other !== id && !!group?.includes(other)));
      const anchor = this.anchors.get(id);
      if (!anchor || Math.hypot(at.x - anchor.at.x, at.y - anchor.at.y) > STILL_RADIUS_PX) {
        this.anchors.set(id, { at, since: now, lastSeen: now, others: othersNow });
        this.strays.delete(id);
        continue;
      }
      anchor.lastSeen = now;
      // Markers of the instrument that were seen when this one settled and are still seen: did any move far?
      let moved = 0;
      for (const [other, then] of anchor.others) {
        const current = othersNow.get(other);
        if (current) moved = Math.max(moved, Math.hypot(current.x - then.x, current.y - then.y));
      }
      // Keep a reference for markers that appeared later, so a face handoff does not hide the movement.
      for (const [other, current] of othersNow) if (!anchor.others.has(other)) anchor.others.set(other, current);
      if (now - anchor.since >= STILL_MS && moved >= GROUP_MOVE_PX) this.strays.add(id);
    }
    return markers.filter((marker) => !this.strays.has(marker.id));
  }
}
