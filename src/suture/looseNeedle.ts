/**
 * The needle thread in the Sandbox, between passes (build 0.503):
 *
 * - A loose needle (no instrument holding it, not in the tissue) hangs from the end of
 *   the thread instead of pinning it. Lifting the thread lifts the needle, which swings
 *   below the swage, so the thread can be picked up and tied. Before 0.503 the needle
 *   stayed where it was dropped and the thread stretched to reach the instrument.
 * - The needle thread collides with the instruments (suture/InstrumentThreadContact.ts,
 *   as the knot strands already do), so it can be wrapped around the forceps and no
 *   longer runs through an instrument's shaft. Since 0.508 the forceps collide along their whole length,
 *   not only the tip section, so the thread can be wrapped around the forceps' arms.
 *
 * `?looseNeedle=0` restores the old behaviour (needle stays put, no instrument contact).
 * Approximate: the needle is a weightless rigid body that follows the thread's end and
 * turns toward hanging; it has no swing dynamics of its own.
 */
import * as THREE from 'three';
import type { Instrument } from '../instruments/Instrument';
import { InstrumentThreadContact } from './InstrumentThreadContact';
import type { ThreadStrand } from './ThreadStrand';

/** Height of the swage above the surface at which the needle starts to hang (scene units). */
export const HANG_START_HEIGHT = 0.05;
/** Height over which the needle goes from lying to fully hanging (scene units). */
export const HANG_FULL_HEIGHT = 0.3;
/** How fast the needle turns toward its resting attitude (fraction per second). */
export const NEEDLE_TURN_RATE = 8;
/** Thread held in a jaw: this length of thread on each side of the grip does not collide with that jaw (scene units, as FreeKnotPractice). */
export const GRIP_EXEMPT_LENGTH = 0.36;

export function looseNeedleRequested(search = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('looseNeedle') !== '0';
}

const DOWN = new THREE.Vector3(0, -1, 0);

/**
 * Moves a loose needle so its swage (local point `eye`) sits on the thread's first point,
 * turned toward hanging when lifted and toward lying flat when on the surface, and kept
 * above the surface.
 */
export function hangNeedle(root: THREE.Object3D, needlePoints: readonly THREE.Vector3[], strand: ThreadStrand, surfaceAt: (p: THREE.Vector3) => number, dt: number) {
  const target = strand.points[0];
  const height = target.y - surfaceAt(target);
  const hang = THREE.MathUtils.clamp((height - HANG_START_HEIGHT) / HANG_FULL_HEIGHT, 0, 1);
  root.updateWorldMatrix(true, false);
  const eye = needlePoints[0].clone().applyMatrix4(root.matrixWorld);
  const centre = needlePoints[Math.floor(needlePoints.length / 2)].clone().applyMatrix4(root.matrixWorld);
  const body = centre.sub(eye);
  if (body.lengthSq() > 1e-12) {
    body.normalize();
    const flat = new THREE.Vector3(body.x, 0, body.z);
    const resting = flat.lengthSq() > 1e-6 ? flat.normalize() : new THREE.Vector3(1, 0, 0);
    const wanted = resting.lerp(DOWN, hang).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(body, wanted);
    const share = Math.min(1, NEEDLE_TURN_RATE * Math.max(0, dt));
    const worldQuaternion = root.getWorldQuaternion(new THREE.Quaternion());
    worldQuaternion.premultiply(new THREE.Quaternion().slerp(turn, share)).normalize();
    setWorldQuaternion(root, worldQuaternion);
  }
  root.updateWorldMatrix(true, false);
  const shift = target.clone().sub(needlePoints[0].clone().applyMatrix4(root.matrixWorld));
  let lift = 0;
  for (const p of needlePoints) {
    const world = p.clone().applyMatrix4(root.matrixWorld).add(shift);
    lift = Math.max(lift, surfaceAt(world) - world.y);
  }
  shift.y += lift;
  const world = root.getWorldPosition(new THREE.Vector3()).add(shift);
  if (root.parent) root.parent.worldToLocal(world);
  root.position.copy(world);
  root.updateWorldMatrix(true, false);
}

function setWorldQuaternion(root: THREE.Object3D, world: THREE.Quaternion) {
  if (root.parent) {
    root.parent.updateWorldMatrix(true, false);
    world.premultiply(root.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
  }
  root.quaternion.copy(world);
}

type ToolContact = NonNullable<Parameters<ThreadStrand['advance']>[3]>;

/** Instrument contact for the needle thread, sparing the thread a jaw grips and the thread at a held needle's swage. */
export class NeedleThreadContact {
  private readonly contact = new InstrumentThreadContact();
  /** `handleContact` (0.522): whether the realistic driver's box lock, shanks and rings meet the thread (default: on unless `?driverHandleContact=off`; during free tying the session passes the knot strands' setting). */
  callback(strand: ThreadStrand, tools: readonly Instrument[], grips: ReadonlyMap<string, number>, needleHolder: string | null, handleContact?: boolean): ToolContact {
    this.contact.configure(tools, false, true, handleContact);
    const half = Math.max(2, Math.ceil(GRIP_EXEMPT_LENGTH / strand.restLength));
    const exemptions = new Map<string, Set<number>>();
    const exempt = (id: string, from: number, to: number) => {
      const set = exemptions.get(id) ?? new Set<number>();
      for (let i = Math.max(0, from); i <= Math.min(strand.count - 1, to); i++) set.add(i);
      exemptions.set(id, set);
    };
    for (const [id, index] of grips) exempt(id, index - half, index + half);
    if (needleHolder) exempt(needleHolder, 0, 2 * half);
    return (points, previous, pinned, time) => this.contact.resolve(points, previous, pinned, time, exemptions);
  }
}
