import * as THREE from 'three';
import type { OpenSpan } from '../gameplay/gapScan';
import { disposeChildren } from './disposeChildren';

/** Open stretches of the wound after a closure (src/gameplay/gapScan.ts), drawn as red bars on the skin. */
const OPEN_COLOR = 0xff5a4f;
const BAR_WIDTH = 0.03;
const SURFACE_LIFT = 0.016;

export class GapScanView {
  readonly root = new THREE.Group();
  private key = '';
  private readonly material = new THREE.MeshBasicMaterial({ color: OPEN_COLOR, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  /** Fat bulging up between open edges on a tight wound (roadmap "Fat that bulges into the wound"). */
  private readonly fatMaterial = new THREE.MeshStandardMaterial({ color: 0xf2d27a, roughness: 0.35 });

  constructor(private readonly surfaceY: number) {
    this.root.name = 'gap-scan';
    this.root.renderOrder = 3;
  }

  /** Show `spans` (wound z, scene units) following the course's current site like the other stitch views. */
  /** `fatBulge`: the wound is under enough tension for fat to push up into the open stretches. */
  update(spans: readonly OpenSpan[], siteZ: number, fatBulge = false) {
    this.root.position.z = -siteZ;
    const key = `${fatBulge}|` + spans.map((s) => `${s.from.toFixed(3)}:${s.to.toFixed(3)}`).join(';');
    if (key === this.key) return;
    this.key = key;
    disposeChildren(this.root, new Set([this.material, this.fatMaterial]));
    for (const span of spans) {
      const length = Math.max(span.to - span.from, BAR_WIDTH);
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(BAR_WIDTH, length).rotateX(-Math.PI / 2), this.material);
      bar.position.set(0, this.surfaceY + SURFACE_LIFT, (span.from + span.to) / 2);
      bar.name = 'gap-scan-open';
      this.root.add(bar);
      if (fatBulge) {
        // A soft yellow ridge just below the skin surface, as wide as the widest gap in the span.
        const radius = Math.max(0.01, span.widest / 2);
        const fat = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 4, 10).rotateX(Math.PI / 2), this.fatMaterial);
        fat.scale.y = 0.6;
        fat.position.set(0, this.surfaceY - radius * 0.4, (span.from + span.to) / 2);
        fat.name = 'gap-scan-fat';
        this.root.add(fat);
      }
    }
  }
}
