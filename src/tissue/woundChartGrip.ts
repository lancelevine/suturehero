/**
 * An instrument grip in wound coordinates (unified wound model): the jaw position through the wound chart and the
 * rotation turned about the vertical so the local cut runs along +z, as straight-wound code (EdgeEversion) expects.
 */
import * as THREE from 'three';
import type { WoundChart } from './woundChart';

const UP = new THREE.Vector3(0, 1, 0);

export function gripThroughChart(chart: WoundChart, jaw: THREE.Vector3, rotation: THREE.Quaternion) {
  if (chart.straight) return { jaw, rotation };
  const w = chart.toWound(jaw.x, jaw.z);
  const [tx, tz] = chart.tangentAt(w.v);
  const turn = new THREE.Quaternion().setFromAxisAngle(UP, -Math.atan2(tx, tz));
  return { jaw: new THREE.Vector3(w.u, jaw.y, w.v), rotation: turn.multiply(rotation.clone()) };
}
