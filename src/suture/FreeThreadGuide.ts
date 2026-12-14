import * as THREE from 'three';
import { tractPoint, type FreeTract } from '../tissue/FreeNeedlePass';
import type { ThreadStrand } from './ThreadStrand';

/**
 * Thread through free (Sandbox) needle passes (Stage B2, 2026-11-15). Like
 * TissueThreadGuide for the guided pass, but along each needle's own circle
 * from wherever it entered, and through several passes in sequence (a
 * running stitch). Strand points are numbered from the needle eye:
 *
 *   eye → newest exit → its path through the tissue → newest entry
 *       → loose thread → previous exit → path → previous entry → … → tail
 *
 * The first threaded pass's exterior grows and shrinks with the eye's
 * distance, so the thread slides through as it is pulled; the loose thread
 * between older passes gets enough strand for the gap. Passes that no longer
 * fit on the strand are left out (the thread has been pulled out of them).
 */

/** Strand points kept free at the tail end. */
const TAIL_RESERVE = 6;
/** Hysteresis before handing exterior thread back (in strand segments). */
const SHRINK_MARGIN = 1.15;
/** Extra thread allowed for the loose span between two passes. */
const LOOSE_SLACK = 1.05;
/**
 * Drag (2026-11-15): thread slides through tissue at most this fast (scene units/s,
 * ≈ 54 mm/s) through a short tract, slower through a longer one (per DRAG_TRACT_UNITS of tract).
 */
export const MAX_SLIDE_SPEED = 2;
/**
 * Tension hold on running stitches (roadmap, 2026-11-28): while the running thread is not held
 * taut, earlier loops slowly gain extra thread (they go slack); pulling the thread taut takes it
 * back. In strand segments per second, up to LOOP_SLACK_MAX segments per loop. Needs a time step.
 */
export const LOOP_LOOSEN_RATE = 0.6;
export const LOOP_TIGHTEN_RATE = 3;
export const LOOP_SLACK_MAX = 3;
/** The thread counts as held taut at this tension or above. */
export const HELD_TAUT = 0.97;
export const DRAG_TRACT_UNITS = 0.3;
/** An eye jump larger than this in one frame (scene units, ≈ 7 mm) is a tracking glitch or a reset, not a pull: no drag. */
const EYE_JUMP = 0.25;

/** One pass on the thread: its path, and where the needle eye is along it (≤ 0 not in yet, Infinity through). */
export interface ThreadedPass {
  tract: FreeTract;
  eyeAngle: number;
}

/** A locked stitch's loop centre sits this far above its exit (scene units; scene/LockMarks.ts draws the loop there). */
export const LOCK_LOOP_LIFT = 0.02;
/** A pass's exit matches a locked exit within this distance (scene units, ≈ 0.5 mm: the recorded exit is the tip where it crossed the skin). */
const LOCKED_EXIT_MATCH = 0.02;

export function lockThreadRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('lockThread') === '1';
}

/**
 * Slack thread (rework, 2026-12-14, behind `?slackThread=1`): thread pulled out of the newest pass stays
 * out as loose thread when the needle comes back, as real thread does, instead of being handed back to
 * the tail. Needed for real loops (locked running stitch). Off by default until its checks pass.
 */
export function slackThreadRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('slackThread') === '1';
}

export class FreeThreadGuide {
  /** Keep pulled-out thread out (see slackThreadRequested). */
  keepSlack = slackThreadRequested();
  /**
   * Locked running stitch (gameplay/runningLock.ts; behind `?lockThread=1`, 2026-12-07): exits of locked stitches.
   * The loose thread from such a stitch's exit to the next bite is pinned through its loop, just above the exit,
   * so the thread is drawn passing through the loop. Empty: no lock pins (the default).
   */
  lockedExits: THREE.Vector3[] = [];
  /** Suture material grip through tissue (1 = Prolene; braided silk drags more). Divides the slide speed. */
  materialFriction = 1;
  private exteriorCount = 1;
  /** Fractional strand segments slid through this pass so far (for drag). */
  private slid = 1;
  /**
   * How hard the thread is pulled through the newest exit: needle-side distance over
   * the thread there (1 = just straight; above 1 = stretched). 0 when not through.
   */
  tension = 0;
  /** The newest pass's tract last frame: drag applies from the frame its thread first comes out. */
  private newestTract: FreeTract | null = null;
  private previousDistance = 0;
  /** Extra thread (segments) in each earlier loop, by pass. */
  private readonly loopSlack = new Map<FreeTract, number>();
  private restLength = 0;
  private olderTracts: FreeTract[] = [];

  reset() {
    this.newestTract = null;
    this.exteriorCount = 1;
    this.slid = 1;
    this.tension = 0;
    this.loopSlack.clear();
    this.olderTracts = [];
  }

  /** Extra thread in each earlier loop of a running stitch (scene units), oldest loop first. */
  loopSlackUnits() {
    return [...this.olderTracts].reverse().map((tract) => (this.loopSlack.get(tract) ?? 0) * this.restLength);
  }

  /** Pins for this frame; `passes` newest first. */
  anchors(strand: ThreadStrand, eye: THREE.Vector3, passes: readonly ThreadedPass[], dt?: number): Map<number, THREE.Vector3> {
    // Loops loosen while the thread was not held taut last frame, and tighten when it was.
    if (dt !== undefined) {
      const change = this.tension >= HELD_TAUT ? -LOOP_TIGHTEN_RATE * dt : this.tension > 0 ? LOOP_LOOSEN_RATE * dt : 0;
      // Loosening stops at LOOP_SLACK_MAX, but slack carried over from a previous exit (keepSlack) is only taken in.
      for (const [tract, slack] of this.loopSlack) this.loopSlack.set(tract, Math.max(0, change > 0 ? Math.min(slack + change, Math.max(slack, LOOP_SLACK_MAX)) : slack + change));
    }
    this.tension = 0;
    this.restLength = strand.restLength;
    const pins = new Map<number, THREE.Vector3>([[0, eye.clone()]]);
    const rest = strand.restLength;
    const last = strand.count - 1 - TAIL_RESERVE;
    // A pass the eye has not reached yet carries no thread: the thread runs on to the previous pass.
    const threaded = passes.filter((p) => p.eyeAngle > 0);
    if (!threaded.length) {
      this.exteriorCount = 1;
      this.slid = 1;
      return pins;
    }
    // Each pass's thread inside the tissue, and its exit if the eye is through.
    const layout = threaded.map(({ tract, eyeAngle }) => {
      const exitAngle = tract.exitAngle;
      const insideEnd = exitAngle === null ? eyeAngle : Math.min(eyeAngle, exitAngle);
      const arcCount = Math.max(1, Math.ceil((insideEnd * tract.start.length()) / rest));
      const exit = exitAngle !== null && eyeAngle > exitAngle ? tractPoint(tract, exitAngle) : null;
      return { tract, insideEnd, arcCount, exit, entry: tractPoint(tract, 0) };
    });
    // Earlier loops of a running stitch (every pass but the newest) carry their own slack.
    this.olderTracts = layout.slice(1).map((pass) => pass.tract);
    for (const tract of this.loopSlack.keys()) if (!this.olderTracts.includes(tract)) this.loopSlack.delete(tract);
    for (const tract of this.olderTracts) if (!this.loopSlack.has(tract)) this.loopSlack.set(tract, 0);
    // Slack thread: when a new bite starts, the thread left out at the previous exit stays in that loop as
    // slack (to be pulled through the new pass as the thread is tightened), and the new exterior starts short.
    if (this.keepSlack && layout.length > 1 && layout[0].tract !== this.newestTract && layout[1].tract === this.newestTract && layout[1].exit) {
      const taut = Math.max(1, Math.ceil((layout[0].entry.distanceTo(layout[1].exit) * LOOSE_SLACK) / rest));
      this.loopSlack.set(layout[1].tract, Math.max(this.loopSlack.get(layout[1].tract) ?? 0, this.exteriorCount - taut));
      this.exteriorCount = 1;
      this.slid = 1;
    }
    // Older passes get their thread first: their path plus the loose span from the newer pass's entry.
    // Pulling the needle further takes thread from the free tail, never out of earlier passes (2026-11-15:
    // the needle-side thread used the whole strand first, so the thread jumped to the latest pass).
    const olderCost = (k: number) => {
      const loose = layout[k].exit ? Math.max(1, Math.ceil((layout[k - 1].entry.distanceTo(layout[k].exit!) * LOOSE_SLACK) / rest)) : 0;
      return loose + layout[k].arcCount + Math.round(this.loopSlack.get(layout[k].tract) ?? 0);
    };
    let keep = layout.length;
    const firstMinimum = layout[0].arcCount + (layout[0].exit ? 1 : 0);
    let olderTotal = 0;
    for (let k = 1; k < layout.length; k++) olderTotal += olderCost(k);
    while (keep > 1 && firstMinimum + olderTotal > last) {
      keep--;
      olderTotal -= olderCost(keep);
    }
    // Lay the thread out from the eye: the newest pass first (sliding exterior), then each kept older pass.
    let index = 0;
    for (let k = 0; k < keep; k++) {
      const pass = layout[k];
      let start = index;
      if (pass.exit) {
        let segments: number;
        if (k === 0) {
          const distance = pass.exit.distanceTo(eye);
          const needed = Math.max(1, Math.ceil(distance / rest));
          const jumped = distance - this.previousDistance > EYE_JUMP;
          this.previousDistance = distance;
          if (this.newestTract !== pass.tract || jumped) {
            this.newestTract = pass.tract;
            this.exteriorCount = Math.max(this.exteriorCount, needed);
            this.slid = this.exteriorCount;
          } else if (needed > this.exteriorCount) {
            // Drag: with a time step, the thread can only slide so fast through the tissue.
            if (dt === undefined) this.exteriorCount = needed;
            else {
              const tract = layout.reduce((sum, p) => sum + p.insideEnd * p.tract.start.length(), 0);
              const speed = MAX_SLIDE_SPEED / ((1 + tract / DRAG_TRACT_UNITS) * this.materialFriction);
              this.slid = Math.min(needed, Math.max(this.slid, this.exteriorCount) + (speed * Math.max(0, dt)) / rest);
              this.exteriorCount = Math.max(this.exteriorCount, Math.floor(this.slid));
            }
          } else if (!this.keepSlack && distance < (this.exteriorCount - SHRINK_MARGIN) * rest) {
            this.exteriorCount = needed;
            this.slid = needed;
          }
          // Only the thread left after the earlier passes: beyond it the thread is taut.
          segments = THREE.MathUtils.clamp(this.exteriorCount, 1, Math.max(1, last - pass.arcCount - olderTotal));
          // Only drag counts: thread running out at the tail end slides on out instead of cutting.
          this.tension = distance / Math.max(rest, this.exteriorCount * rest);
        } else segments = olderCost(k) - pass.arcCount;
        start = index + segments;
        if (start + pass.arcCount > last) break;
        pins.set(start, pass.exit);
        // Locked: the loose span leaves this exit through the loop lying just above it.
        const exit = pass.exit;
        if (k > 0 && segments >= 2 && this.lockedExits.some((p) => p.distanceTo(exit) < LOCKED_EXIT_MATCH)) pins.set(start - 1, exit.clone().setY(exit.y + LOCK_LOOP_LIFT));
      } else if (k > 0) break;
      const steps = Math.max(1, Math.min(pass.arcCount, last - start));
      for (let i = start === 0 ? 1 : 0; i <= steps; i++) pins.set(start + i, tractPoint(pass.tract, pass.insideEnd * (1 - i / steps)));
      index = start + steps;
    }
    return pins;
  }
}
