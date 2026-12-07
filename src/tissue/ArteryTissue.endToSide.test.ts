import { afterEach, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ArteryTissue } from './ArteryTissue';
import type { WoundApproximation } from './WoundApproximation';
import type { EdgeEversion } from './EdgeEversion';

afterEach(() => vi.unstubAllGlobals());

it('keeps the end-to-side recipient still while closure moves the donor', () => {
  vi.stubGlobal('location', { search: '?endToSide=1' });
  const artery = new ArteryTissue();
  const shift = (point: THREE.Vector3, out: THREE.Vector3) => out.set(point.x + 0.1, point.y, point.z);
  const wound = { closure: 0, deformPoint: shift } as unknown as WoundApproximation;
  const eversion = { deformPoint: (p: THREE.Vector3, out: THREE.Vector3) => out.copy(p) } as unknown as EdgeEversion;
  const firstX = (name: string) => ((artery.root.getObjectByName(name) as THREE.Mesh).geometry.getAttribute('position').getX(0));
  const recipient = firstX('recipient-wall');
  const donor = firstX('outer-wall--1');
  artery.update(wound, eversion);
  expect(firstX('recipient-wall')).toBe(recipient);
  expect(firstX('outer-wall--1')).toBeCloseTo(donor + 0.2); // the donor travels the whole gap (END_TO_SIDE_DONOR_TRAVEL)
});
