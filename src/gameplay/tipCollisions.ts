/**
 * Instrument tip collisions (roadmap, 2026-11-27): counts the needle-driver and forceps tips
 * bumping into each other. A contact starts when the tips come within CONTACT_MM and ends once
 * they are RELEASE_MM apart, so one bump counts once. Contacts while the needle is being handed
 * between the instruments are deliberate and not counted. Approximate scene millimetres.
 */
export const CONTACT_MM = 3;
export const RELEASE_MM = 5;

export class TipCollisionCounter {
  count = 0;
  private touching = false;

  /** `tipDistanceMm` between the two tips this frame; `handoff` when the needle is between them. */
  update(tipDistanceMm: number, handoff: boolean) {
    if (this.touching) {
      if (tipDistanceMm > RELEASE_MM) this.touching = false;
      return;
    }
    if (tipDistanceMm < CONTACT_MM) {
      this.touching = true;
      if (!handoff) this.count++;
    }
  }

  reset() {
    this.count = 0;
    this.touching = false;
  }
}

/**
 * Shafts crossing (roadmap "Instrument tip collisions: crossing/blocking", 2026-12-21, build 0.547):
 * the two instrument shafts scissoring over each other away from the tips, which blocks the view
 * and the other hand. A crossing starts when the shafts (from each tip back SHAFT_MM) come within
 * CROSS_MM of each other at a point more than TIP_ZONE_MM from both tips (closer than that is a tip
 * collision), and ends once they are CROSS_RELEASE_MM apart. Approximate scene millimetres.
 */
export const SHAFT_MM = 60;
export const CROSS_MM = 4;
export const CROSS_RELEASE_MM = 8;
export const TIP_ZONE_MM = 10;

export interface Segment3 {
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
}

type V = { x: number; y: number; z: number };
const sub = (a: V, b: V) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: V, b: V) => a.x * b.x + a.y * b.y + a.z * b.z;
const along = (a: V, d: V, t: number) => ({ x: a.x + d.x * t, y: a.y + d.y * t, z: a.z + d.z * t });
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Closest points between two segments: distance and each point's distance from its segment's start (the tip). */
export function segmentGap(a: Segment3, b: Segment3): { distance: number; fromTipA: number; fromTipB: number } {
  const d1 = sub(a.to, a.from);
  const d2 = sub(b.to, b.from);
  const r = sub(a.from, b.from);
  const aa = dot(d1, d1);
  const ee = dot(d2, d2);
  const f = dot(d2, r);
  const c = dot(d1, r);
  const bb = dot(d1, d2);
  const denominator = aa * ee - bb * bb;
  let s = denominator > 1e-12 ? clamp01((bb * f - c * ee) / denominator) : 0;
  let t = ee > 1e-12 ? (bb * s + f) / ee : 0;
  if (t < 0 || t > 1) {
    t = clamp01(t);
    s = aa > 1e-12 ? clamp01((bb * t - c) / aa) : 0;
  }
  const pa = along(a.from, d1, s);
  const pb = along(b.from, d2, t);
  const gap = sub(pa, pb);
  return { distance: Math.sqrt(dot(gap, gap)), fromTipA: s * Math.sqrt(aa), fromTipB: t * Math.sqrt(ee) };
}

export class ShaftCrossingCounter {
  count = 0;
  private crossing = false;

  /** Both shafts as tip→handle segments in millimetres. */
  update(driver: Segment3, forceps: Segment3) {
    const gap = segmentGap(driver, forceps);
    if (this.crossing) {
      if (gap.distance > CROSS_RELEASE_MM) this.crossing = false;
      return;
    }
    if (gap.distance < CROSS_MM && gap.fromTipA > TIP_ZONE_MM && gap.fromTipB > TIP_ZONE_MM) {
      this.crossing = true;
      this.count++;
    }
  }

  reset() {
    this.count = 0;
    this.crossing = false;
  }
}
