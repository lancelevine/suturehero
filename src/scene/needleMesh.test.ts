import * as THREE from 'three';
import { expect, it } from 'vitest';
import { needleRadiusScale, taperedNeedleGeometry, TIP_RADIUS_SHARE } from './needleMesh';

it('keeps full width along the body and narrows to a point at the tip', () => {
  expect(needleRadiusScale(0)).toBe(1);
  expect(needleRadiusScale(0.5)).toBe(1);
  expect(needleRadiusScale(0.95)).toBeLessThan(1);
  expect(needleRadiusScale(1)).toBe(TIP_RADIUS_SHARE);
});

it('builds a tube whose last ring sits on the tip point', () => {
  const points = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(Math.cos(i / 8) * 0.3, 0, Math.sin(i / 8) * 0.3));
  const radius = 0.02;
  const geometry = taperedNeedleGeometry(points, radius, 8, 32);
  const position = geometry.attributes.position;
  const tip = points[points.length - 1];
  const ring = 9;
  const last = position.count - ring;
  for (let j = 0; j < ring; j++) expect(new THREE.Vector3().fromBufferAttribute(position, last + j).distanceTo(tip)).toBeLessThan(radius * 0.05);
  // The first ring keeps the full radius around the swage end.
  expect(new THREE.Vector3().fromBufferAttribute(position, 0).distanceTo(points[0])).toBeCloseTo(radius, 4);
});
