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
}

export interface ThrowGrip {
  readonly strand: ThreadStrand;
  readonly index: number;
}

/** Short-strand points either side of where a throw grips the post. */
export const SHORT_SPAN_POINTS = 2;
/** Long-strand points beyond a throw's loop that still count as "touching" it for a grip. */
export const GRIP_MARGIN_POINTS = 2;

interface Frozen {
  long: Map<number, THREE.Vector3>;
  short: Map<number, THREE.Vector3>;
}

export class FrozenThrows {
  enabled = false;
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
      const stillSeated = position >= 0 && position < seatedCount && knot.phase === 'seated';
      if (!stillSeated || this.gripped(knot, gripList, long, short)) this.frozen.delete(knot);
    }
    const freezable = Math.min(seatedCount, stack.length - 1);
    for (let i = 0; i < freezable; i++) {
      const knot = stack[i];
      if (this.frozen.has(knot) || knot.phase !== 'seated' || this.gripped(knot, gripList, long, short)) continue;
      this.frozen.set(knot, { long: snapshot(long, knot.first, knot.last), short: snapshot(short, ...shortSpan(knot, short)) });
    }
  }

  /** Adds frozen points as anchors (fixed targets) to the physics pins for each strand. */
  addPins(pins: Map<ThreadStrand, Map<number, THREE.Vector3>>, long: ThreadStrand, short: ThreadStrand) {
    for (const { long: longPoints, short: shortPoints } of this.frozen.values()) {
      const longPins = pins.get(long);
      const shortPins = pins.get(short);
      for (const [index, position] of longPoints) if (!longPins?.has(index)) longPins?.set(index, position.clone());
      for (const [index, position] of shortPoints) if (!shortPins?.has(index)) shortPins?.set(index, position.clone());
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

/** The switch: `?knotFreeze=1` in the page address, or KNOT_FREEZE=1 when running tests. */
export function knotFreezeRequested(): boolean {
  const search = (globalThis as { location?: { search?: string } }).location?.search ?? '';
  if (new URLSearchParams(search).get('knotFreeze') === '1') return true;
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.KNOT_FREEZE === '1';
}
