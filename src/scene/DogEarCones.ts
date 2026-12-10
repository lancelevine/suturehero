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
  private readonly material = new THREE.MeshStandardMaterial({ color: 0xd99a86, roughness: 0.7 });
  private readonly surfaceY: number;
  constructor(surfaceY: number, ends: { min: number; max: number }) {
    this.root.name = 'dog-ears';
    this.surfaceY = surfaceY;
    for (const z of [ends.min, ends.max]) this.addCone(0, z);
  }

  private addCone(x: number, z: number) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(CONE_SPREAD, 1, 24, 1, true), this.material);
    cone.name = 'dog-ear';
    cone.position.set(x, this.surfaceY, z);
    cone.visible = false;
    this.cones.push(cone);
    this.root.add(cone);
  }

  /** Cones at any number of wound ends (world x, z), each sized by its excess; extra cones are hidden. */
  place(sites: readonly { world: { x: number; z: number }; excess: number }[]) {
    while (this.cones.length < sites.length) this.addCone(0, 0);
    this.cones.forEach((cone, i) => {
      const site = sites[i];
      if (site) cone.position.set(site.world.x, cone.position.y, site.world.z);
      this.size(cone, site ? site.excess : 0);
    });
  }

  private size(cone: THREE.Mesh, excess: number) {
    const height = excess * CONE_HEIGHT_PER_EXCESS;
    cone.visible = height > 0;
    if (!cone.visible) return;
    cone.scale.set(height, height, height);
    cone.position.y = this.surfaceY + height / 2;
  }

  /** Excess at the near (min z) and far (max z) ends, scene units. */
  update(near: number, far: number) {
    [near, far].forEach((excess, i) => this.size(this.cones[i], excess));
  }
}
