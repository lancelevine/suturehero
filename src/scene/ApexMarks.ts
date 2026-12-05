import * as THREE from 'three';
import { markIndicator } from './indicators';
import { WOUND_ENDS } from '../gameplay/stitchOrder';

/** Wound apex marks (roadmap: "Closing the wound ends", 2026-12-01): a small mark at each end of the
 * scored wound, where the end stitch should sit at or just past the apex. */
export const APEX_MARK_RADIUS = 0.1;
/** Height above the flat skin (scene units), clear of the wound-edge shading like the ideal path. */
const APEX_LIFT = 0.016;

export class ApexMarks {
  readonly root = markIndicator(new THREE.Group());
  constructor(surfaceY: number, ends: { min: number; max: number } = WOUND_ENDS) {
    this.root.name = 'apex-marks';
    const material = new THREE.MeshBasicMaterial({ color: 0xf28c28, side: THREE.DoubleSide });
    for (const z of [ends.min, ends.max]) {
      const mark = new THREE.Mesh(new THREE.RingGeometry(APEX_MARK_RADIUS * 0.6, APEX_MARK_RADIUS, 20).rotateX(-Math.PI / 2), material);
      mark.position.set(0, surfaceY + APEX_LIFT, z);
      mark.name = 'apex-mark';
      this.root.add(mark);
    }
  }
}
