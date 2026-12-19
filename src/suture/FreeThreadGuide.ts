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
 * Drag as tension only (0.495, default): the thread's shape follows the needle at once and the drag-limited slide
 * only sets `tension`. Before, drag also limited how much thread came out, so any pull faster than the slide speed
 * (≈ 0.8 units/s through a typical bite) stretched the strand like a rubber band (Lance's 12/18 10:42 PM recording;
 * 19% at 2.6 units in an offline replay). `?threadDrag=stretch` restores the old behaviour.
 */
export function dragStretchesThread(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('threadDrag') === 'stretch';
}

/**
 * Slack stays outside (0.498, default): once thread has come out of the stitch it is not handed back through the
 * tissue when the needle comes closer again. Before, every approach slid thread back in and every move away drew it
 * out again, so the tail at the entry whipped about with the driver (Lance's 12/19 9:16 AM recording: tail points
 * moving up to 0.8 units in 0.2 s). `?threadSlack=return` restores the old behaviour.
 */
export function slackReturnsThroughTissue(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('threadSlack') === 'return';
}

export class FreeThreadGuide {
  /** True: slack exterior thread slides back through the tissue (pre-0.498); false: it stays outside. */
  slackReturns = slackReturnsThroughTissue();
  /** True: drag limits how much thread comes out (pre-0.495); false: drag only sets the tension. */
  dragStretches = dragStretchesThread();
  /** Thread (strand segments, fractional) that drag has let through so far, for the tension (0.495 mode). */
  private dragged = 1;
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
  /** Extra thread (segments) in each earlier loop, by pass. */
  private readonly loopSlack = new Map<FreeTract, number>();
  private restLength = 0;
  private olderTracts: FreeTract[] = [];
  /**
   * Strand index of each completed pass's exit last frame (0.499). Unless `slackReturns`, an earlier pass keeps at
   * least that index, so starting the next bite takes thread from the loose span instead of sliding it back through
   * the earlier stitch (offline: the first stitch's thread jumped 17 segments back, then 31 forward, per new pass).
   */
  private readonly exitIndex = new Map<FreeTract, number>();

  reset() {
    this.newestTract = null;
    this.exteriorCount = 1;
    this.slid = 1;
    this.dragged = 1;
    this.tension = 0;
    this.loopSlack.clear();
    this.olderTracts = [];
    this.exitIndex.clear();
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
      for (const [tract, slack] of this.loopSlack) this.loopSlack.set(tract, THREE.MathUtils.clamp(slack + change, 0, LOOP_SLACK_MAX));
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
    for (const tract of this.exitIndex.keys()) if (!layout.some((pass) => pass.tract === tract)) this.exitIndex.delete(tract);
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
          // A fast hand move is a pull like any other and is limited by drag (0.493): before, a move over
          // 0.25 units (≈ 7 mm) in one frame counted as a tracking glitch and slid the thread through at
          // once, so it jumped through the stitch (Lance's 12/18 10:42 PM recording). Resets clear the guide.
          if (this.newestTract !== pass.tract) {
            this.newestTract = pass.tract;
            // A new stitch starts its own outside thread; the earlier stitch keeps its thread (exitIndex).
            this.exteriorCount = this.slackReturns ? Math.max(this.exteriorCount, needed) : needed;
            this.slid = this.exteriorCount;
            this.dragged = this.exteriorCount;
          } else if (!this.dragStretches && dt !== undefined) {
            // The thread comes out as far as the needle pulls it; the drag-limited slide only sets the tension.
            if (needed > this.exteriorCount || (this.slackReturns && distance < (this.exteriorCount - SHRINK_MARGIN) * rest)) this.exteriorCount = needed;
            const tract = layout.reduce((sum, p) => sum + p.insideEnd * p.tract.start.length(), 0);
            const speed = MAX_SLIDE_SPEED / ((1 + tract / DRAG_TRACT_UNITS) * this.materialFriction);
            this.dragged = needed <= this.dragged ? needed : Math.min(needed, this.dragged + (speed * Math.max(0, dt)) / rest);
          } else if (needed > this.exteriorCount) {
            // Drag: with a time step, the thread can only slide so fast through the tissue.
            if (dt === undefined) this.exteriorCount = needed;
            else {
              const tract = layout.reduce((sum, p) => sum + p.insideEnd * p.tract.start.length(), 0);
              const speed = MAX_SLIDE_SPEED / ((1 + tract / DRAG_TRACT_UNITS) * this.materialFriction);
              this.slid = Math.min(needed, Math.max(this.slid, this.exteriorCount) + (speed * Math.max(0, dt)) / rest);
              this.exteriorCount = Math.max(this.exteriorCount, Math.floor(this.slid));
            }
          } else if (this.slackReturns && distance < (this.exteriorCount - SHRINK_MARGIN) * rest) {
            this.exteriorCount = needed;
            this.slid = needed;
          }
          // Only the thread left after the earlier passes: beyond it the thread is taut.
          segments = THREE.MathUtils.clamp(this.exteriorCount, 1, Math.max(1, last - pass.arcCount - olderTotal));
          // Only drag counts: thread running out at the tail end slides on out instead of cutting.
          const throughDrag = !this.dragStretches && dt !== undefined ? this.dragged : this.exteriorCount;
          this.tension = distance / Math.max(rest, throughDrag * rest);
        } else {
          segments = olderCost(k) - pass.arcCount;
          const kept = this.exitIndex.get(pass.tract);
          if (!this.slackReturns && kept !== undefined) segments = Math.max(segments, kept - index);
        }
        start = index + segments;
        if (start + pass.arcCount > last) break;
        pins.set(start, pass.exit);
        this.exitIndex.set(pass.tract, start);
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
