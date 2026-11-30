import * as THREE from 'three';
import {surfacePoint, type VesselShape} from './PatencyFlow';

/** Marks each saved stitch that caught the back wall (roadmap step 8, 2026-11-30): a dark thread
 * across the lumen from the front wall to the back wall at the anastomosis, so the error is visible
 * when looking into the cut ends or after the patency test. Illustrative: the thread is drawn
 * straight, the walls are not deformed. Children are in the vessel frame's coordinates. */

/** Thread colour and radius as a share of the vessel's inner radius. */
const THREAD_COLOR = 0x1c2433;
const THREAD_RADIUS_SHARE = 0.04;

export class BackWallMarks {
  readonly root = new THREE.Group();
  private readonly material = new THREE.MeshStandardMaterial({color: THREAD_COLOR, roughness: 0.5});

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
  }

  clear() {
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) object.geometry.dispose();
    });
    this.root.clear();
  }
}
