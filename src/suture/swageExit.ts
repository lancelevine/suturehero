/**
 * Thread leaving the swage in line with the needle (Lance's screenshot, 2026-12-22, build 0.553).
 * The thread was pinned only at the needle's swage end, so its first segment could leave at any
 * angle, and a ball capped the joint. A swaged suture leaves straight out of the needle's end, so
 * the thread's second point is now pinned one segment along the needle's outward line (a loose
 * needle, which hangs from the thread, is instead drawn with that point LOOSE_ALIGN_SHARE of the way
 * onto the line; its physics is unchanged), and the ball is replaced by a slight
 * thickening of the needle's end, like a crimped swage. `?swageExit=0` restores the old free first
 * segment (the end shape stays).
 */
import * as THREE from 'three';

/** Swage thickening: length along the needle and end radius, as multiples of the needle body radius. */
export const SLEEVE_LENGTH_RADII = 4;
export const SLEEVE_END_RADII = 1.12;
/** Share of the way a loose needle's second thread point is drawn onto the swage line (drawing only).*/
export const LOOSE_ALIGN_SHARE = 1;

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

/** Loose needle: the points to draw, with the second point moved LOOSE_ALIGN_SHARE of the way onto the swage line. Drawing only: the
 * physics points are untouched, because changing them upset knot tying in the demo test (0.553). */
export function looseSwageDrawPoints(strandPoints: readonly THREE.Vector3[], needlePoints: readonly THREE.Vector3[], matrixWorld: THREE.Matrix4, restLength: number, enabled = swageExitEnabled()): THREE.Vector3[] {
  const drawn = strandPoints.slice() as THREE.Vector3[];
  if (!enabled || drawn.length < 2) return drawn;
  const target = swageExitPin(drawn[0], swageDirection(needlePoints, matrixWorld), restLength);
  drawn[1] = drawn[1].clone().lerp(target, LOOSE_ALIGN_SHARE);
  return drawn;
}

/** The swage end: a short sleeve along local +Y, from the slightly thicker end (at the origin) back to the body radius. Place it at the swage end pointing into the needle. */
export function swageSleeveGeometry(bodyRadius: number): THREE.BufferGeometry {
  const length = bodyRadius * SLEEVE_LENGTH_RADII;
  const geometry = new THREE.CylinderGeometry(bodyRadius, bodyRadius * SLEEVE_END_RADII, length, 12, 1, false);
  geometry.translate(0, length / 2, 0);
  return geometry;
}
