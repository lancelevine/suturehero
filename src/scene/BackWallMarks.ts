import * as THREE from 'three';
import {surfacePoint, type VesselShape} from './PatencyFlow';

/** Marks each saved stitch that caught the back wall (roadmap step 8, 2026-11-30): a dark thread
 * across the lumen from the front wall to the back wall at the anastomosis, so the error is visible
 * when looking into the cut ends or after the patency test. A fold of back wall is drawn pulled up
 * toward the front wall under the stitch (2026-12-01), narrowing the lumen there. Illustrative: the
 * vessel mesh itself is not deformed. Children are in the vessel frame's coordinates. */

/** Thread colour and radius as a share of the vessel's inner radius. */
const THREAD_COLOR = 0x1c2433;
const THREAD_RADIUS_SHARE = 0.04;
/** Back-wall fold: colour of the inner wall, how far it is pulled toward the front (share of the
 * lumen diameter) and its width along the vessel (share of the inner radius). */
const FOLD_COLOR = 0xb95161;
export const FOLD_LIFT_SHARE = 0.45;
const FOLD_WIDTH_SHARE = 0.6;

export class BackWallMarks {
  readonly root = new THREE.Group();
  private readonly material = new THREE.MeshStandardMaterial({color: THREAD_COLOR, roughness: 0.5});
  private readonly foldMaterial = new THREE.MeshStandardMaterial({color: FOLD_COLOR, roughness: 0.6});

  constructor() {
    this.root.name = 'back-wall-marks';
  }

  /** `angle`: the vessel frame's turn when the stitch was placed at the top. */
  add(angle: number, vessel: VesselShape) {
    const front = surfacePoint(angle, vessel.innerRadius, 0, vessel.centerY);
    const back = surfacePoint(angle + Math.PI, vessel.innerRadius, 0, vessel.centerY);
    const radius = vessel.innerRadius * THREAD_RADIUS_SHARE;
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, front.distanceTo(back), 8), this.material);
    thread.position.copy(front).add(back).multiplyScalar(0.5);
    thread.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), back.clone().sub(front).normalize());
    thread.name = 'back-wall-stitch';
    this.root.add(thread);
    // The back wall caught by the stitch tents up toward the front wall: a fold from the back wall
    // reaching FOLD_LIFT_SHARE of the way across the lumen.
    const diameter = 2 * vessel.innerRadius;
    const fold = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), this.foldMaterial);
    fold.scale.set(vessel.innerRadius * FOLD_WIDTH_SHARE, (diameter * FOLD_LIFT_SHARE) / 2, vessel.innerRadius * FOLD_WIDTH_SHARE);
    fold.position.copy(back).lerp(front, FOLD_LIFT_SHARE / 2);
    fold.quaternion.copy(thread.quaternion);
    fold.name = 'back-wall-fold';
    this.root.add(fold);
  }

  clear() {
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    this.root.clear();
  }
}
