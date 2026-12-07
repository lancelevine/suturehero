/**
 * Needle passes in wound coordinates (unified wound model, scoring on any wound; ROADMAP step 2). Scoring modules
 * were written for a straight wound on x = 0 along z; this gives them the same records with entry and exit moved
 * into the wound chart's (u, v), so a bite's x is its distance across the cut and z its place along the cut. Both
 * ends of a pass are measured against the limb under its middle. Records are unchanged on the straight wound.
 * Use only for scoring; drawing needs the world positions.
 */
import * as THREE from 'three';
import type { FreePassRecord } from './FreeNeedlePass';
import type { WoundChart } from './woundChart';

export function passInWound<T extends Pick<FreePassRecord, 'entry' | 'exit'>>(chart: WoundChart, pass: T): T {
  if (chart.straight) return pass;
  const end = pass.exit ?? pass.entry;
  const limb = chart.toWound((pass.entry.x + end.x) / 2, (pass.entry.z + end.z) / 2).limb;
  const map = (point: THREE.Vector3) => {
    const w = chart.toWoundOnLimb(point.x, point.z, limb);
    return new THREE.Vector3(w.u, point.y, w.v);
  };
  return { ...pass, entry: map(pass.entry), exit: pass.exit ? map(pass.exit) : null };
}

export function passesInWound<T extends Pick<FreePassRecord, 'entry' | 'exit'>>(chart: WoundChart, passes: readonly T[]): T[] {
  return chart.straight ? [...passes] : passes.map((pass) => passInWound(chart, pass));
}
