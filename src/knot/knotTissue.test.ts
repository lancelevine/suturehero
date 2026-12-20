import * as THREE from 'three';
import { expect, it } from 'vitest';
import { knotSurfaceAt, knotSurfaceUpperBound, microEnvironment } from './knotTissue';

const skin = { environment: 'skin' as const, siteZ: 0, field: [] };

it('gives the skin pad, tray and floor heights', () => {
  expect(knotSurfaceAt(skin, new THREE.Vector3(0, 0, 0))).toBeCloseTo(0.423);
  expect(knotSurfaceAt(skin, new THREE.Vector3(3, 0, 0))).toBeCloseTo(0.055);
  expect(knotSurfaceAt(skin, new THREE.Vector3(10, 0, 0))).toBeCloseTo(-0.075);
});

it('places the pad relative to the current stitch site', () => {
  // 1.5 along the pad is on it at site 0, off it once the site has moved 0.5 further.
  expect(knotSurfaceAt(skin, new THREE.Vector3(0, 0, 1.5))).toBeCloseTo(0.423);
  expect(knotSurfaceAt({ ...skin, siteZ: 0.5 }, new THREE.Vector3(0, 0, 1.5))).toBeCloseTo(0.055);
});

it('uses the microsurgery target surface and builds each environment once', () => {
  const micro = { environment: 'microsurgery' as const, microTarget: 'artery' as const, siteZ: 0, field: [] };
  const p = new THREE.Vector3(0, 0, 0);
  expect(knotSurfaceAt(micro, p)).toBe(microEnvironment('artery').surfaceAt(p));
  expect(microEnvironment('artery')).toBe(microEnvironment('artery'));
});

it('the surface upper bound is never below the skin surface (2026-12-20)', () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let trial = 0; trial < 40; trial++) {
    const field = Array.from({ length: 1 + Math.floor(random() * 4) }, (_, i) => ({ siteZ: -1.5 + i * (0.3 + random()), closure: random(), initialGap: 0.1 + random() * 0.2, eversion: random() * 0.03, pucker: random() * 0.03, compression: random() * 0.01, mismatch: (random() - 0.5) * 0.04 })).sort((a, b) => a.siteZ - b.siteZ);
    const tissue = { environment: 'skin' as const, siteZ: (random() - 0.5) * 2, field };
    for (let k = 0; k < 400; k++) {
      const p = new THREE.Vector3((random() - 0.5) * 3, random(), (random() - 0.5) * 6);
      expect(knotSurfaceUpperBound(tissue, p)).toBeGreaterThanOrEqual(knotSurfaceAt(tissue, p));
    }
  }
});
