import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BODY_LAYER_THICKNESS, BODY_PARTS, bodyPartFor, buildBodyPart, layerRadii } from './BodyPartModel';

describe('BodyPartModel', () => {
  it('nests skin, fat, muscle and bone from the outside in', () => {
    const r = layerRadii(3, BODY_LAYER_THICKNESS);
    expect(r.skin).toBeGreaterThan(r.fat);
    expect(r.fat).toBeGreaterThan(r.muscle);
    expect(r.muscle).toBeGreaterThan(r.bone);
    expect(r.bone).toBeGreaterThan(0);
  });

  it('falls back to the forearm for unknown sites', () => {
    expect(bodyPartFor('nowhere')).toBe(BODY_PARTS.forearm);
    expect(bodyPartFor(undefined)).toBe(BODY_PARTS.forearm);
  });

  it.each(Object.keys(BODY_PARTS))('%s: four layers with the top at topY', (site) => {
    const model = buildBodyPart(bodyPartFor(site), BODY_LAYER_THICKNESS, 0.02);
    expect(model.children.slice(0, 4).map((c) => c.name)).toEqual(['body-skin', 'body-fat', 'body-muscle', 'body-bone']);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model.children[0]);
    expect(box.max.y).toBeCloseTo(0.02, 2);
  });
});

describe('per-site anatomy', () => {
  it('gives the back the thickest fat and the hand fingers', () => {
    expect(BODY_PARTS.back.layers.fat).toBeGreaterThan(BODY_PARTS.hand.layers.fat);
    expect(BODY_PARTS.back.layers.fat).toBeGreaterThan(BODY_PARTS.face.layers.fat);
    const hand = buildBodyPart(BODY_PARTS.hand, BODY_PARTS.hand.layers, 0.02);
    expect(hand.getObjectByName('body-fingers')!.children.length).toBe(4);
    expect(buildBodyPart(BODY_PARTS.forearm, BODY_PARTS.forearm.layers, 0.02).getObjectByName('body-fingers')).toBeUndefined();
  });
});
