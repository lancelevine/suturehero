import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fitRidge, ridgeSlope, meshBodyRequested, placedGeometry, MESH_SINK, EDGE_TUCK, STRIP_HALF_WIDTH, type BodyMeshData } from './MeshBodyPart';

/** A ring of points (radius r) repeated along z, centred at (cx, cy). */
function cylinder(r: number, cx: number, cy: number) {
  const positions: number[] = [];
  for (let z = -1; z <= 1; z += 0.2) {
    for (let a = 0; a < 360; a += 2) positions.push(cx + r * Math.sin(a * Math.PI / 180), cy + r * Math.cos(a * Math.PI / 180), z);
  }
  return positions;
}

describe('MeshBodyPart', () => {
  it('is off unless bodyModel=mesh', () => {
    expect(meshBodyRequested('?caseBuilder=1')).toBe(false);
    expect(meshBodyRequested('?bodyModel=mesh')).toBe(true);
  });
  it('finds the ridge and fits y = top − k·x² through the strip edges of a cylinder', () => {
    const r = 1.2;
    const ridge = fitRidge(cylinder(r, 0.3, -2));
    expect(ridge.x).toBeCloseTo(0.3, 2);
    expect(ridge.y).toBeCloseTo(-2 + r, 3);
    const drop = r - Math.sqrt(r * r - STRIP_HALF_WIDTH ** 2);
    expect(ridge.k * STRIP_HALF_WIDTH ** 2).toBeCloseTo(drop + EDGE_TUCK, 2);
  });
  it('places the forearm mesh ridge just under the pad top', () => {
    const data = JSON.parse(readFileSync('public/models/forearm.json', 'utf8')) as BodyMeshData;
    const { geometry, ridge } = placedGeometry(data, 1);
    const placed = fitRidge(geometry.getAttribute('position').array);
    expect(placed.x).toBeCloseTo(0, 5);
    expect(placed.y).toBeCloseTo(1 - MESH_SINK, 5);
    console.log('forearm ridge', ridge);
    expect(ridge.k).toBeGreaterThan(0);
    expect(ridgeSlope(geometry.getAttribute('position').array)).toBeCloseTo(0, 2);
  });
});
