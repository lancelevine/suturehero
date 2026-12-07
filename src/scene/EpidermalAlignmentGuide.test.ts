import * as THREE from 'three';
import { expect, it } from 'vitest';
import { EpidermalAlignmentGuide } from './EpidermalAlignmentGuide';

it('reads the alignment only while shown', () => {
  const guide = new EpidermalAlignmentGuide();
  let reads = 0;
  const alignment = () => { reads++; return { left: new THREE.Vector3(-0.1, 0, 0), right: new THREE.Vector3(0.1, 0, 0), aligned: true }; };
  guide.show(false, alignment);
  expect(guide.root.visible).toBe(false);
  expect(reads).toBe(0);
  guide.show(true, alignment);
  expect(guide.root.visible).toBe(true);
  expect(reads).toBe(1);
});
