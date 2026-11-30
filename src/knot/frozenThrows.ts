import * as THREE from 'three';
import type { ThreadStrand } from '../suture/ThreadStrand';

/**
 * Freeze finished throws (knot rework, 2026-11-30). A throw that is seated in the knot stack,
 * with a newer throw on top of it, no longer needs live physics: its points are anchored where
 * they are, so nothing visibly jumps and the solver stops fighting a settled tangle. The newest
 * throw always stays live so it can be tightened and seated. Gripping near a frozen throw hands
 * it back to physics. Behind the `?knotFreeze=1` switch until it passes the frame-rate trial.
 */
export interface FreezableThrow {
  readonly phase: string;
  readonly first: number;
  readonly last: number;
  readonly shortMaterialCoordinate: number;
  /** A sliding throw, or one being drawn down to seat, must keep moving. */
  readonly sliding?: boolean;
  readonly seatingRequested?: boolean;
}

export interface ThrowGrip {
  readonly strand: ThreadStrand;
  readonly index: number;
}

/** Short-strand points either side of where a throw grips the post. */
export const SHORT_SPAN_POINTS = 2;
/** Long-strand points beyond a throw's loop that still count as "touching" it for a grip. */
export const GRIP_MARGIN_POINTS = 2;
/**
 * Sleep mode: points at each end of a frozen loop left unpinned (only sleeping). Infinity = nothing pinned (pure
 * sleep), the best version measured on 2026-11-30; a margin of 2 helped after a regrasp but failed without one.
 */
export const SOFT_MARGIN_POINTS = Infinity;

interface Frozen {
  long: Map<number, THREE.Vector3>;
  short: Map<number, THREE.Vector3>;
  /** The throw's material indices when frozen: the knot model tightens by moving them. */
  first: number;
  last: number;
  coordinate: number;
}

/**
 * 'sleep' (default): the loop's interior is anchored and its ends (SOFT_MARGIN_POINTS each) and the post just lose
 * all momentum before every physics step, so they cannot jitter or drift yet still give a little. 'pin': anchored rigidly (first try, 2026-11-30;
 * too stiff: the free point next to a pinned throw took every correction and jumped in FreeKnotSettling).
 */
export type FreezeMode = 'sleep' | 'pin';

export class FrozenThrows {
  enabled = false;
  mode: FreezeMode = 'sleep';
  private readonly frozen = new Map<FreezableThrow, Frozen>();

  get count() { return this.frozen.size; }
  isFrozen(knot: FreezableThrow) { return this.frozen.has(knot); }

  /**
   * `stack`: active throws in tying order; `seatedCount`: how many from the bottom are seated
   * and stacked. Freezes eligible throws, unfreezes gripped or no-longer-seated ones.
   */
  update(stack: readonly FreezableThrow[], seatedCount: number, long: ThreadStrand, short: ThreadStrand, grips: Iterable<ThrowGrip>) {
    if (!this.enabled) { this.frozen.clear(); return; }
    const gripList = [...grips];
    for (const knot of [...this.frozen.keys()]) {
      const position = stack.indexOf(knot);
      const stillSeated = position >= 0 && eligible(stack, position, seatedCount);
      const entry = this.frozen.get(knot)!;
      const materialMoved = knot.first !== entry.first || knot.last !== entry.last || knot.shortMaterialCoordinate !== entry.coordinate;
      if (!stillSeated || materialMoved || this.gripped(knot, gripList, long, short)) this.frozen.delete(knot);
    }
    // Only once the throw above has seated too: a lower throw must still give while the next one is drawn down onto it.
    for (let i = 0; i < Math.min(seatedCount, stack.length); i++) {
      const knot = stack[i];
      if (this.frozen.has(knot) || !eligible(stack, i, seatedCount) || this.gripped(knot, gripList, long, short)) continue;
      this.frozen.set(knot, { long: snapshot(long, knot.first, knot.last), short: snapshot(short, ...shortSpan(knot, short)), first: knot.first, last: knot.last, coordinate: knot.shortMaterialCoordinate });
    }
  }

  /** Sleep mode: zero the momentum of frozen points; call before each physics step. */
  quiet(long: ThreadStrand, short: ThreadStrand) {
    if (this.mode !== 'sleep') return;
    for (const entry of this.frozen.values()) {
      long.stillPoints(entry.long.keys());
      short.stillPoints(entry.short.keys());
    }
  }

  /** Adds frozen points as anchors: all of them in pin mode, the loop interior in sleep mode. */
  addPins(pins: Map<ThreadStrand, Map<number, THREE.Vector3>>, long: ThreadStrand, short: ThreadStrand) {
    for (const entry of this.frozen.values()) {
      const longPins = pins.get(long);
      const shortPins = pins.get(short);
      // Sleep mode pins only the loop's interior: its ends just sleep, so corrections from the free thread
      // spread over a soft margin instead of piling onto the first free point.
      const margin = this.mode === 'sleep' ? SOFT_MARGIN_POINTS : 0;
      for (const [index, position] of entry.long) {
        const interior = index >= entry.first + margin && index <= entry.last - margin;
        if (interior && !longPins?.has(index)) longPins?.set(index, position.clone());
      }
      if (this.mode === 'pin') for (const [index, position] of entry.short) if (!shortPins?.has(index)) shortPins?.set(index, position.clone());
    }
  }

  clear() { this.frozen.clear(); }

  private gripped(knot: FreezableThrow, grips: readonly ThrowGrip[], long: ThreadStrand, short: ThreadStrand) {
    const [shortFrom, shortTo] = shortSpan(knot, short);
    return grips.some((grip) =>
      (grip.strand === long && grip.index >= knot.first - GRIP_MARGIN_POINTS && grip.index <= knot.last + GRIP_MARGIN_POINTS) ||
      (grip.strand === short && grip.index >= shortFrom && grip.index <= shortTo));
  }
}

/**
 * A throw may sleep when it is seated in the stack, not sliding or being drawn down, and the throw above it has
 * seated too (a lower throw must still give while the next one is drawn down onto it). The newest throw stays live.
 */
function eligible(stack: readonly FreezableThrow[], index: number, seatedCount: number) {
  const knot = stack[index];
  return index + 1 < seatedCount && index + 1 < stack.length && knot.phase === 'seated' && !moving(knot);
}

function moving(knot: FreezableThrow) {
  return Boolean(knot.sliding || knot.seatingRequested);
}

function shortSpan(knot: FreezableThrow, short: ThreadStrand): [number, number] {
  const from = Math.max(1, Math.floor(knot.shortMaterialCoordinate) - SHORT_SPAN_POINTS);
  const to = Math.min(short.count - 1, Math.ceil(knot.shortMaterialCoordinate) + SHORT_SPAN_POINTS);
  return [from, to];
}

function snapshot(strand: ThreadStrand, from: number, to: number) {
  const points = new Map<number, THREE.Vector3>();
  for (let i = Math.max(1, from); i <= Math.min(strand.count - 1, to); i++) points.set(i, strand.points[i].clone());
  return points;
}

/** A rework switch: `?<param>=1` in the page address, or <ENV>=1 when running tests. */
function switchRequested(param: string, envName: string): boolean {
  const search = (globalThis as { location?: { search?: string } }).location?.search ?? '';
  if (new URLSearchParams(search).get(param) === '1') return true;
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.[envName] === '1';
}

/** Freeze finished throws: `?knotFreeze=1` / KNOT_FREEZE=1 (sleep), or `=pin` for the rigid version. */
export const knotFreezeRequested = () => switchRequested('knotFreeze', 'KNOT_FREEZE') || freezeModeRequested() === 'pin';
/** `?knotFreeze=pin` / KNOT_FREEZE=pin selects the rigid first version. */
export function freezeModeRequested(): FreezeMode {
  const search = (globalThis as { location?: { search?: string } }).location?.search ?? '';
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return new URLSearchParams(search).get('knotFreeze') === 'pin' || env?.KNOT_FREEZE === 'pin' ? 'pin' : 'sleep';
}
/** A switch that is on unless `?<param>=0` / <ENV>=0 turns it off. */
function switchDisabled(param: string, envName: string): boolean {
  const search = (globalThis as { location?: { search?: string } }).location?.search ?? '';
  if (new URLSearchParams(search).get(param) === '0') return true;
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.[envName] === '0';
}

/** Simulate slow frames (down to 15 fps) in real time. Default since 2026-11-30; `?knotRealtime=0` / KNOT_REALTIME=0 restores the old 1/30 s cap. */
export const knotRealtimeRequested = () => !switchDisabled('knotRealtime', 'KNOT_REALTIME');
