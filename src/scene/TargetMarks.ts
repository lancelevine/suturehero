import * as THREE from 'three';
import { disposeChildren } from './disposeChildren';
import type { DrillTarget } from '../gameplay/drills/needleTargeting';

/**
 * Needle targeting drill marks (2026-11-30): entry and exit rings for the current target (bright
 * cyan) and the next ones (fainter), like notes coming down a highway.
 */
const CURRENT_COLOR = 0x35e0ff;
const UPCOMING_COLOR = 0x2a7f99;
const LIFT = 0.016;

export class TargetMarks {
  readonly root = new THREE.Group();
  private readonly geometry = new THREE.RingGeometry(0.03, 0.045, 32).rotateX(-Math.PI / 2);
  private readonly current = new THREE.MeshBasicMaterial({ color: CURRENT_COLOR, toneMapped: false, side: THREE.DoubleSide });
  private readonly upcoming = new THREE.MeshBasicMaterial({ color: UPCOMING_COLOR, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
  private key = '';

  constructor(private readonly surfaceY: number) {
    this.root.name = 'target-marks';
  }

  update(targets: readonly DrillTarget[], siteZ: number) {
    this.root.visible = targets.length > 0;
    this.root.position.z = -siteZ;
    const key = targets.map((t) => `${t.entry.z}`).join(',');
    if (key === this.key) return;
    this.key = key;
    disposeChildren(this.root, new Set([this.current, this.upcoming]), new Set([this.geometry]));
    targets.forEach((target, i) => {
      for (const point of [target.entry, target.exit]) {
        const ring = new THREE.Mesh(this.geometry, i === 0 ? this.current : this.upcoming);
        ring.position.set(point.x, this.surfaceY + LIFT, point.z);
        ring.name = i === 0 ? 'target-mark-current' : 'target-mark';
        this.root.add(ring);
      }
    });
  }
}
