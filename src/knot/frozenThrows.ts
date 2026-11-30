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

interface Frozen {
  long: Map<number, THREE.Vector3>;
  short: Map<number, THREE.Vector3>;
  /** The throw's material indices when frozen: the knot model tightens by moving them. */
  first: number;
  last: number;
  coordinate: number;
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
      const stillSeated = position >= 0 && position < seatedCount && knot.phase === 'seated' && !moving(knot);
      const entry = this.frozen.get(knot)!;
      const materialMoved = knot.first !== entry.first || knot.last !== entry.last || knot.shortMaterialCoordinate !== entry.coordinate;
      if (!stillSeated || materialMoved || this.gripped(knot, gripList, long, short)) this.frozen.delete(knot);
    }
    const freezable = Math.min(seatedCount, stack.length - 1);
    for (let i = 0; i < freezable; i++) {
      const knot = stack[i];
      if (this.frozen.has(knot) || knot.phase !== 'seated' || moving(knot) || this.gripped(knot, gripList, long, short)) continue;
      this.frozen.set(knot, { long: snapshot(long, knot.first, knot.last), short: snapshot(short, ...shortSpan(knot, short)), first: knot.first, last: knot.last, coordinate: knot.shortMaterialCoordinate });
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

/** Freeze finished throws: `?knotFreeze=1` / KNOT_FREEZE=1. */
export const knotFreezeRequested = () => switchRequested('knotFreeze', 'KNOT_FREEZE');
/** A switch that is on unless `?<param>=0` / <ENV>=0 turns it off. */
function switchDisabled(param: string, envName: string): boolean {
  const search = (globalThis as { location?: { search?: string } }).location?.search ?? '';
  if (new URLSearchParams(search).get(param) === '0') return true;
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.[envName] === '0';
}

/** Simulate slow frames (down to 15 fps) in real time. Default since 2026-11-30; `?knotRealtime=0` / KNOT_REALTIME=0 restores the old 1/30 s cap. */
export const knotRealtimeRequested = () => !switchDisabled('knotRealtime', 'KNOT_REALTIME');
