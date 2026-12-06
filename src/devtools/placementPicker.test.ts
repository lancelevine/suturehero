import * as THREE from 'three';
import { expect, it } from 'vitest';
import { manifestEntry, placementFromPicks } from './placementPicker';
import { placementOverride, encodePlacement } from '../scene/MeshBodyPart';

it('builds a placement from two clicks, direction in the skin plane', () => {
  const placement = placementFromPicks('arm.json', new THREE.Vector3(1, 2, 3), new THREE.Vector3(0, 2, 0), new THREE.Vector3(1, 2.5, 5), { point: [0, 0, -3], normal: [0, 0, 1] });
  expect(placement).toEqual({ mesh: 'arm.json', anchor: [1, 2, 3], normal: [0, 1, 0], direction: [0, 0, 1], cut: { point: [0, 0, -3], normal: [0, 0, 1] } });
  expect(manifestEntry('hand', placement)).toBe('"hand": {"mesh":"arm.json","anchor":[1,2,3],"normal":[0,1,0],"direction":[0,0,1],"cut":{"point":[0,0,-3],"normal":[0,0,1]}}');
});

it('round-trips through the URL and rejects bad overrides', () => {
  const placement = placementFromPicks('arm.json', new THREE.Vector3(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1));
  expect(placementOverride(`?placement=${encodeURIComponent(encodePlacement(placement))}`)).toEqual(placement);
  expect(placementOverride('?placement=nope')).toBeNull();
  expect(placementOverride(`?placement=${encodeURIComponent('{"mesh":"../x.json","anchor":[0,0,0],"normal":[0,1,0],"direction":[0,0,1]}')}`)).toBeNull();
  expect(placementOverride('')).toBeNull();
});
