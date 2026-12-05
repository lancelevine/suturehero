import * as THREE from 'three';
import { WOUND_ENDS } from '../gameplay/stitchOrder';

/** Elliptical excision (roadmap: "Procedural wound variety", 2026-12-01): the outline of a 3:1
 * ellipse around the practice wound, marked on the skin (the wound itself stays a straight cut), with
 * the two ends where dog-ears (standing cones) form if the closure bunches there. Illustrative only. */
export const ELLIPSE_RATIO = 3;
/** Outline points around the ellipse. */
const OUTLINE_POINTS = 96;

/** Half-length along the wound (z) and half-width across it (x), scene units. */
export function ellipseAxes(ends: { min: number; max: number } = WOUND_ENDS, ratio = ELLIPSE_RATIO) {
  const halfLength = (ends.max - ends.min) / 2;
  return { halfLength, halfWidth: halfLength / ratio };
}

export class EllipseMarks {
  readonly root = new THREE.Group();
  constructor(surfaceY: number, ratio = ELLIPSE_RATIO) {
    this.root.name = 'ellipse-marks';
    const { halfLength, halfWidth } = ellipseAxes(WOUND_ENDS, ratio);
    const points = Array.from({ length: OUTLINE_POINTS + 1 }, (_, i) => {
      const t = (i / OUTLINE_POINTS) * Math.PI * 2;
      return new THREE.Vector3(Math.sin(t) * halfWidth, surfaceY + 0.004, Math.cos(t) * halfLength);
    });
    const outline = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: 0x7a2228 }));
    outline.name = 'ellipse-outline';
    this.root.add(outline);
    // Dog-ear zones at both ends: small rings where the closure tends to bunch.
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x8a5cc8, side: THREE.DoubleSide });
    for (const end of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.08, 24).rotateX(-Math.PI / 2), ringMaterial);
      ring.position.set(0, surfaceY + 0.005, end * halfLength);
      ring.name = 'ellipse-dog-ear';
      this.root.add(ring);
    }
    this.root.visible = false;
  }
}
