/**
 * Collision capsules for the realistic Mayo-Hegar driver's box lock, shanks and finger rings (0.522).
 *
 * Before 0.522 the thread met the driver's handle only as one straight capsule down the middle (radius 0.077),
 * while the visible shanks splay out to x = ±0.2 and the rings sit at x = ±0.27. In the recordings
 * (12:53 PM and 1:13 PM, 19 December) the thread passed through the visible shanks and rings. These capsules
 * follow the shapes in realisticInstruments.ts (driver-local coordinates, scene units; 1 unit ≈ 27 mm).
 * They are for thread contact only: the driver's own skin/obstacle limits keep the simple body capsule.
 * Opt-in for now: `?driverHandleContact=1` gives them to the needle thread; add `&knotDriverHandle=1` for the knot
 * strands. Not the default yet because the Demo's scripted surgeon's knot stops locking with them, and the Demo
 * test is chaotic: slowing one Demo move by 20 ms with the old contact breaks the lock just the same. On the knot
 * strands they also broke 9 scripted tying tests (wraps near the box lock counted differently), as `?knotForcepsShaft=1` did.
 */
import * as THREE from 'three';
import { DRIVER_PIVOT_Z, DRIVER_THICKNESS, RING_CENTRE, RING_RADIUS, RING_SCALE, RING_TUBE } from '../instruments/realisticInstruments';

export interface LocalCapsule { a: THREE.Vector3; b: THREE.Vector3; radius: number }

/** Capsules around each ring's ellipse. */
export const RING_CAPSULE_SEGMENTS = 12;
/** Shank centre line per side (x across for side +1, z along), following the shank outline's middle. */
const SHANK_PATH: [number, number][] = [[0.044, DRIVER_PIVOT_Z + 0.12], [0.0725, 1.6], [0.13, 2.7], [0.17, 3.09]];
/** Shank capsule radius: half the shank's width (about 0.03) and more than half its thickness. */
const SHANK_RADIUS = 0.035;
/** Box lock: two capsules across the joint (it spans x ±0.09, z 0.30–0.49). */
const BOX_RADIUS = DRIVER_THICKNESS * 1.15 / 2 + 0.01;
const BOX_ROWS_Z = [DRIVER_PIVOT_Z, DRIVER_PIVOT_Z + 0.12];
/** Reaches the box's bevelled sides (x ≈ ±0.1). */
const BOX_HALF_WIDTH = 0.1 - BOX_RADIUS;

let cached: LocalCapsule[] | undefined;

export function driverHandleContactRequested(search = typeof location === 'undefined' ? '' : location.search) {
  return new URLSearchParams(search).get('driverHandleContact') === '1';
}

/** Knot strands meet the handle capsules only when asked (see the header). */
export function knotDriverHandleRequested(search = typeof location === 'undefined' ? '' : location.search) {
  return driverHandleContactRequested(search) && new URLSearchParams(search).get('knotDriverHandle') === '1';
}

/** The handle capsules in driver-local coordinates (radius without the thread's own radius). */
export function driverHandleCapsules(): LocalCapsule[] {
  // Built once: callers copy the points before transforming them.
  if (cached) return cached;
  const capsules: LocalCapsule[] = [];
  for (const z of BOX_ROWS_Z) capsules.push({ a: new THREE.Vector3(-BOX_HALF_WIDTH, 0, z), b: new THREE.Vector3(BOX_HALF_WIDTH, 0, z), radius: BOX_RADIUS });
  for (const side of [-1, 1]) {
    for (let i = 0; i + 1 < SHANK_PATH.length; i++) {
      const [x0, z0] = SHANK_PATH[i], [x1, z1] = SHANK_PATH[i + 1];
      capsules.push({ a: new THREE.Vector3(side * x0, 0, z0), b: new THREE.Vector3(side * x1, 0, z1), radius: SHANK_RADIUS });
    }
    const ringPoint = (k: number) => {
      const angle = k / RING_CAPSULE_SEGMENTS * Math.PI * 2;
      return new THREE.Vector3(side * RING_CENTRE.x + Math.cos(angle) * RING_RADIUS * RING_SCALE.x, 0, RING_CENTRE.z + Math.sin(angle) * RING_RADIUS * RING_SCALE.z);
    };
    for (let k = 0; k < RING_CAPSULE_SEGMENTS; k++) capsules.push({ a: ringPoint(k), b: ringPoint(k + 1), radius: RING_TUBE });
  }
  cached = capsules;
  return capsules;
}
