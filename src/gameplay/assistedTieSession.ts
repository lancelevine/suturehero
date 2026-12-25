import * as THREE from 'three';
import type { ThrowRecord } from '../suture/KnotTechnique';
import type { AssistedTieInput } from './assistedTie';

/**
 * Glue between the practice session and the assisted tie (gameplay/assistedTie.ts): instrument tips and
 * jaws in, wound closure out. Approximate: the closure steps stand in for the thread tension that the
 * physics knot would produce.
 */
/** Instrument tip in the instrument's own frame (scene units), as used for knot grips elsewhere. */
const TIP_OFFSET = new THREE.Vector3(0, 0, 0.05);
/** Where the short tail is grasped, relative to the knot's exit point (scene units, about 8 mm up). */
const TAIL_OFFSET = new THREE.Vector3(0, 0.3, 0);
/** Wound closure held after the first seated throw, and after the knot is locked (fraction). */
export const FIRST_THROW_CLOSURE = 0.8;
export const LOCKED_CLOSURE = 1;
/** Throws that lock the knot in assisted mode (a start plus one opposing throw). */
export const LOCKING_THROWS = 2;
/** Across the skin wound: the wound runs along z with its gap at x = 0. */
const ACROSS_WOUND = new THREE.Vector3(1, 0, 0);

interface TieInstrument {
  id: string;
  openness: number;
  root: THREE.Object3D;
}

export function assistedTieInput(instruments: readonly TieInstrument[], exit: THREE.Vector3, dt: number): AssistedTieInput {
  const driver = instruments.find((tool) => tool.id === 'right')!;
  const forceps = instruments.find((tool) => tool.id === 'left')!;
  return {
    driverTip: driver.root.localToWorld(TIP_OFFSET.clone()),
    forcepsTip: forceps.root.localToWorld(TIP_OFFSET.clone()),
    driverJaw: driver.openness,
    forcepsJaw: forceps.openness,
    tail: exit.clone().add(TAIL_OFFSET),
    across: ACROSS_WOUND,
    dt,
  };
}

/** Closure the assisted knot holds, or null before any throw is seated. */
export function assistedTieClosure(throws: readonly ThrowRecord[]): number | null {
  if (!throws.length) return null;
  return throws.length >= LOCKING_THROWS ? LOCKED_CLOSURE : FIRST_THROW_CLOSURE;
}
