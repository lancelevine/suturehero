import * as THREE from 'three';

/** Height of the standing cone per unit of dog-ear excess (display scale, illustrative). */
export const CONE_HEIGHT_PER_EXCESS = 1.2;
/** Cone base radius per unit of height. */
const CONE_SPREAD = 2.2;

/**
 * Dog-ears at the wound ends (gameplay/dogEar.ts): a skin-coloured cone standing at each end, sized by
 * the remaining excess and hidden when that end lies flat. Display only.
 */
export class DogEarCones {
  readonly root = new THREE.Group();
  readonly cones: THREE.Mesh[] = [];
  constructor(surfaceY: number, ends: { min: number; max: number }) {
    this.root.name = 'dog-ears';
    const material = new THREE.MeshStandardMaterial({ color: 0xd99a86, roughness: 0.7 });
    for (const z of [ends.min, ends.max]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(CONE_SPREAD, 1, 24, 1, true), material);
      cone.name = 'dog-ear';
      cone.position.set(0, surfaceY, z);
      cone.visible = false;
      cone.userData.surfaceY = surfaceY;
      this.cones.push(cone);
      this.root.add(cone);
    }
  }

  /** Excess at the near (min z) and far (max z) ends, scene units. */
  update(near: number, far: number) {
    [near, far].forEach((excess, i) => {
      const cone = this.cones[i];
      const height = excess * CONE_HEIGHT_PER_EXCESS;
      cone.visible = height > 0;
      if (!cone.visible) return;
      cone.scale.set(height, height, height);
      cone.position.y = this.surfaceY + height / 2;
    });
  }

  private get surfaceY(): number {
    return this.cones[0].userData.surfaceY as number;
  }
}
