/**
 * Points along a free pass's needle path (2026-12-21, build 0.547) for the cross-section view's
 * bite depth cutaway (roadmap "Bite depth gauge": the depth was only a text line). From the entry
 * to the exit, or to the swage end of the arc for a pass that has not come out yet.
 */
import * as THREE from 'three';
import type { FreeTract } from './FreeNeedlePass';

export function tractPoints(tract: FreeTract, endAngle: number, steps = 32): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const turn = new THREE.Quaternion();
  for (let i = 0; i <= steps; i++) {
    turn.setFromAxisAngle(tract.axis, (endAngle * i) / steps);
    points.push(tract.start.clone().applyQuaternion(turn).add(tract.centre));
  }
  return points;
}
