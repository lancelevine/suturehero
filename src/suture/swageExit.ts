/**
 * Thread leaving the swage in line with the needle (Lance's screenshot, 2026-12-22, build 0.553).
 * The thread was pinned only at the needle's swage end, so its first segment could leave at any
 * angle, and a ball capped the joint. A swaged suture leaves straight out of the needle's end, so
 * the thread's second point is now pinned one segment along the needle's outward line (a loose
 * needle, which hangs from the thread, instead has that point pulled LOOSE_ALIGN_SHARE of the way
 * onto the line each frame, so the thread can still drag it), and the ball is replaced by a slight
 * thickening of the needle's end, like a crimped swage. `?swageExit=0` restores the old free first
 * segment (the end shape stays).
 */
import * as THREE from 'three';

/** Swage thickening: length along the needle and end radius, as multiples of the needle body radius. */
export const SLEEVE_LENGTH_RADII = 4;
export const SLEEVE_END_RADII = 1.12;
/** Share of the way a loose needle's second thread point is pulled onto the swage line each frame. */
export const LOOSE_ALIGN_SHARE = 0.5;

export function swageExitEnabled(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('swageExit') !== '0';
}

/** Outward direction of the needle at its swage end (local points[0] away from points[1]), in world space. */
export function swageDirection(points: readonly THREE.Vector3[], matrixWorld: THREE.Matrix4): THREE.Vector3 {
  const end = points[0].clone().applyMatrix4(matrixWorld);
  const next = points[1].clone().applyMatrix4(matrixWorld);
  return end.sub(next).normalize();
}

/** Where the thread's second point goes: one rest length straight out of the swage. */
export function swageExitPin(eye: THREE.Vector3, direction: THREE.Vector3, restLength: number): THREE.Vector3 {
  return eye.clone().addScaledVector(direction, restLength);
}

/** Pin the thread's second point in line with the needle, unless something else already pins it. */
export function pinSwageExit(pins: Map<number, THREE.Vector3>, points: readonly THREE.Vector3[], matrixWorld: THREE.Matrix4, restLength: number, enabled = swageExitEnabled()) {
  const eye = pins.get(0);
  if (!enabled || !eye || pins.has(1)) return;
  pins.set(1, swageExitPin(eye, swageDirection(points, matrixWorld), restLength));
}

/** Loose needle: pull the thread's second point part of the way onto the swage line (after the needle has settled on the thread). */
export function alignLooseSwageExit(strand: { points: THREE.Vector3[]; restLength: number; stillPoints(indices: Iterable<number>): void }, points: readonly THREE.Vector3[], matrixWorld: THREE.Matrix4, enabled = swageExitEnabled()) {
  if (!enabled || strand.points.length < 2) return;
  const target = swageExitPin(strand.points[0], swageDirection(points, matrixWorld), strand.restLength);
  strand.points[1].lerp(target, LOOSE_ALIGN_SHARE);
  strand.stillPoints([1]);
}

/** The swage end: a short sleeve along local +Y, from the slightly thicker end (at the origin) back to the body radius. Place it at the swage end pointing into the needle. */
export function swageSleeveGeometry(bodyRadius: number): THREE.BufferGeometry {
  const length = bodyRadius * SLEEVE_LENGTH_RADII;
  const geometry = new THREE.CylinderGeometry(bodyRadius, bodyRadius * SLEEVE_END_RADII, length, 12, 1, false);
  geometry.translate(0, length / 2, 0);
  return geometry;
}
