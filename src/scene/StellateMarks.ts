import * as THREE from 'three';

/** Stellate wound (roadmap: "Procedural wound variety"): extra limbs radiating from the middle of the
 * practice wound, marked on the skin (not cut). Close the tips with corner stitches. */
export const STELLATE_LIMBS: ReadonlyArray<{ angleDeg: number; length: number }> = [
  { angleDeg: 35, length: 0.7 },
  { angleDeg: 150, length: 0.6 },
  { angleDeg: -110, length: 0.65 },
];

export class StellateMarks {
  readonly root = new THREE.Group();
  constructor(surfaceY: number) {
    this.root.name = 'stellate-marks';
    const material = new THREE.MeshBasicMaterial({ color: 0x7a2228 });
    for (const limb of STELLATE_LIMBS) {
      const angle = (limb.angleDeg * Math.PI) / 180;
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(limb.length, 0.04).rotateX(-Math.PI / 2), material);
      // Limbs start at the wound line (x = 0, z = 0) and run out at `angle` from +x on the skin.
      strip.position.set((Math.cos(angle) * limb.length) / 2, surfaceY + 0.004, (-Math.sin(angle) * limb.length) / 2);
      strip.rotation.y = angle;
      strip.name = 'stellate-limb';
      this.root.add(strip);
    }
    this.root.visible = false;
  }
}
