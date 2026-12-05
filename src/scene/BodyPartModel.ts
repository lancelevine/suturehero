import * as THREE from 'three';
import { BASE_LOOK } from '../environments/siteBase';

/**
 * Stylised 3D body part around the practice pad (case builder, Lance 2026-12-05): the wound sits in a
 * recognisable limb, hand, head or back, built from simple shapes. Every site shows skin, subcutaneous
 * fat, muscle and bone as nested layers; at the cut ends each inner layer stands a little proud, so the
 * cross-section reads as steps. Display only: the needle, thread and wound physics still use the pad.
 * Shapes and sizes are illustrative, not anatomical measurements.
 */
export type BodyShape = 'limb' | 'dome' | 'slab';

export interface BodyPartSpec {
  shape: BodyShape;
  /** Outer radius (limb/dome) or half-width (slab), scene units. */
  radius: number;
  /** Vertical squash of a limb (1 = round). */
  flatten: number;
  /** Length along the wound (z) for limbs and slabs, scene units. */
  length: number;
  /** Layer thicknesses at this site (scene units, 27 mm per unit; illustrative). */
  layers: LayerThickness;
  /** Hand only: finger stubs past the far end. */
  fingers?: boolean;
  /** Dome only: squash along x/y/z (a cheek is longer than it is tall). */
  domeScale?: [number, number, number];
}

export const BODY_PARTS: Readonly<Record<string, BodyPartSpec>> = {
  // Thicknesses (2026-12-05): thin skin and fat on the hand and face, a thick fat layer on the back,
  // a thin scalp over the skull. Relative, illustrative values, not measurements.
  forearm: { shape: 'limb', radius: 3.4, flatten: 0.75, length: 7, layers: { skin: 0.3, fat: 0.55, muscle: 1.0 } },
  fragile: { shape: 'limb', radius: 3.4, flatten: 0.75, length: 7, layers: { skin: 0.18, fat: 0.35, muscle: 0.9 } },
  hand: { shape: 'limb', radius: 3.2, flatten: 0.45, length: 5, layers: { skin: 0.2, fat: 0.15, muscle: 0.3 }, fingers: true },
  scalp: { shape: 'dome', radius: 6, flatten: 1, length: 0, layers: { skin: 0.35, fat: 0.25, muscle: 0.15 } },
  face: { shape: 'dome', radius: 5, flatten: 1, length: 0, layers: { skin: 0.2, fat: 0.45, muscle: 0.35 }, domeScale: [0.8, 0.75, 1.25] },
  back: { shape: 'slab', radius: 5, flatten: 1, length: 7, layers: { skin: 0.5, fat: 1.1, muscle: 1.3 } },
};

/** Layer thicknesses from the outside in (scene units); bone fills the rest. */
export interface LayerThickness {
  skin: number;
  fat: number;
  muscle: number;
}

/** Default layer thicknesses (forearm), scene units. */
export const BODY_LAYER_THICKNESS: LayerThickness = { skin: 0.3, fat: 0.55, muscle: 1.0 };
/** Finger stubs on the hand: count, radius, length (scene units). */
const FINGER_COUNT = 4;
const FINGER_RADIUS = 0.42;
const FINGER_LENGTH = 2.6;

const LAYER_COLORS = { skin: 0xd99a86, fat: 0xf0d58c, muscle: BASE_LOOK.muscle.color, bone: BASE_LOOK.bone.color } as const;
/** How far each inner layer stands proud of the one outside it at the cut ends (scene units). */
const END_STEP = 0.25;
/** Domes leave out a quarter (radians) so their layers can be seen. */
const DOME_CUT_START = Math.PI;
const DOME_CUT_LENGTH = Math.PI * 1.5;

export function bodyPartFor(siteId: string | undefined): BodyPartSpec {
  return (siteId && BODY_PARTS[siteId]) || BODY_PARTS.forearm;
}

/** Radii of the nested layers, outside in; never below a small bone core. */
export function layerRadii(outer: number, t: LayerThickness) {
  const skin = outer;
  const fat = Math.max(outer * 0.5, skin - t.skin);
  const muscle = Math.max(outer * 0.35, fat - t.fat);
  const bone = Math.max(outer * 0.15, muscle - t.muscle);
  return { skin, fat, muscle, bone };
}

/**
 * Builds the model so its top surface sits at `topY` under the pad's centre (x = 0, z = 0), with the
 * wound running along z.
 */
export function buildBodyPart(spec: BodyPartSpec, thickness: LayerThickness, topY: number) {
  const root = new THREE.Group();
  root.name = 'body-part';
  const radii = layerRadii(spec.radius, thickness);
  const layers = (['skin', 'fat', 'muscle', 'bone'] as const).map((name, i) => ({ name, radius: radii[name], step: i * END_STEP }));
  for (const layer of layers) {
    const material = new THREE.MeshStandardMaterial({ color: LAYER_COLORS[layer.name], roughness: layer.name === 'bone' ? 0.75 : 0.6 });
    let mesh: THREE.Mesh;
    if (spec.shape === 'limb') {
      mesh = new THREE.Mesh(new THREE.CylinderGeometry(layer.radius, layer.radius, spec.length + 2 * layer.step, 48), material);
      mesh.rotation.x = Math.PI / 2;
      mesh.scale.set(1, 1, spec.flatten);
      mesh.position.set(0, topY - spec.radius * spec.flatten, 0);
    } else if (spec.shape === 'dome') {
      // Upper part of a sphere with a quarter cut away (towards the viewer) so the nested layers show.
      material.side = THREE.DoubleSide;
      mesh = new THREE.Mesh(new THREE.SphereGeometry(layer.radius, 48, 24, DOME_CUT_START, DOME_CUT_LENGTH, 0, Math.PI / 2.4), material);
      mesh.position.set(0, topY - spec.radius, 0);
      if (spec.domeScale) {
        mesh.scale.set(...spec.domeScale);
        mesh.position.y = topY - spec.radius * spec.domeScale[1];
      }
    } else {
      const depth = spec.radius * 0.6;
      const height = Math.max(0.05, depth - (spec.radius - layer.radius));
      mesh = new THREE.Mesh(new THREE.BoxGeometry(spec.radius * 2 - (spec.radius - layer.radius), height, spec.length + 2 * layer.step), material);
      mesh.position.set(0, topY - (spec.radius - layer.radius) - height / 2, 0);
    }
    mesh.name = `body-${layer.name}`;
    root.add(mesh);
  }
  if (spec.fingers) root.add(buildFingers(spec, topY));
  return root;
}

/** Finger stubs past the hand's far end (+z), skin only, slightly curled down. Illustrative. */
function buildFingers(spec: BodyPartSpec, topY: number) {
  const group = new THREE.Group();
  group.name = 'body-fingers';
  const material = new THREE.MeshStandardMaterial({ color: LAYER_COLORS.skin, roughness: 0.6 });
  const centreY = topY - spec.radius * spec.flatten;
  const spread = (spec.radius * 1.5) / FINGER_COUNT;
  for (let i = 0; i < FINGER_COUNT; i++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(FINGER_RADIUS, FINGER_LENGTH, 6, 16), material);
    finger.rotation.x = Math.PI / 2 + 0.25;
    finger.position.set((i - (FINGER_COUNT - 1) / 2) * spread, centreY + spec.radius * spec.flatten * 0.35, spec.length / 2 + FINGER_LENGTH / 2);
    finger.name = 'body-finger';
    group.add(finger);
  }
  return group;
}
