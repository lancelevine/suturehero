import * as THREE from 'three';
import { readFileSync } from 'node:fs';
import { PAD_HALF_LENGTH } from '../tissue/padGeometry';
import { describe, expect, it } from 'vitest';
import { fitRidge, surfaceHeightAt, meshBodyRequested, placedGeometry, placeInFrame, type SitePlacement, MESH_SINK, EDGE_TUCK, STRIP_HALF_WIDTH, type BodyMeshData } from './MeshBodyPart';

/** Upper half of a cylinder (radius r, axis along z, centred at (cx, cy)) as a triangle grid. */
function cylinder(r: number, cx: number, cy: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  const rings = 21, around = 91;
  for (let j = 0; j < rings; j++) {
    const z = -2 + (4 * j) / (rings - 1);
    for (let k = 0; k < around; k++) {
      const a = -Math.PI / 2 + (Math.PI * k) / (around - 1);
      positions.push(cx + r * Math.sin(a), cy + r * Math.cos(a), z);
    }
  }
  for (let j = 0; j < rings - 1; j++) for (let k = 0; k < around - 1; k++) {
    const i = j * around + k;
    indices.push(i, i + around, i + 1, i + 1, i + around, i + around + 1);
  }
  return { positions, indices };
}

describe('MeshBodyPart', () => {
  it('moves a placement into the wound frame: anchor to origin, normal to +y, direction to +z', () => {
    const points = Float32Array.from([1, 2, 3, 2, 2, 3, 1, 3, 3, 1, 2, 4]);
    placeInFrame(points, { mesh: '', anchor: [1, 2, 3], normal: [0, 0, 1], direction: [1, 0, 0] });
    const round = Array.from(points, (v) => Math.round(v * 1e6) / 1e6 + 0);
    expect(round).toEqual([0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0]);
  });
  it('is off unless bodyModel=mesh', () => {
    expect(meshBodyRequested('?caseBuilder=1')).toBe(false);
    expect(meshBodyRequested('?bodyModel=mesh')).toBe(true);
  });
  it('finds the ridge and fits y = top − k·x² through the strip edges of a cylinder', () => {
    const r = 1.2;
    const c = cylinder(r, 0.3, -2);
    const ridge = fitRidge(c.positions, c.indices);
    expect(ridge.x).toBeCloseTo(0.3, 2);
    expect(ridge.y).toBeCloseTo(-2 + r, 3);
    const drop = r - Math.sqrt(r * r - STRIP_HALF_WIDTH ** 2);
    expect(ridge.k * STRIP_HALF_WIDTH ** 2).toBeCloseTo(drop + EDGE_TUCK, 3);
  });
  it('bends the strip along the wound on a dome (kAlong) and stays level along a cylinder', () => {
    expect(fitRidge(cylinder(1.2, 0, 0).positions, cylinder(1.2, 0, 0).indices).kAlong).toBe(0);
    // The same cylinder turned to run across x: along z the skin falls away like a dome.
    const c = cylinder(3, 0, 0);
    const turned = c.positions.slice();
    for (let i = 0; i < turned.length; i += 3) { turned[i] = c.positions[i + 2]; turned[i + 2] = c.positions[i]; }
    const ridge = fitRidge(turned, c.indices, 0);
    expect(ridge.kAlong).toBeGreaterThan(0);
    for (let z = -1.5; z <= 1.5; z += 0.5) expect(ridge.y - ridge.kAlong * z * z).toBeLessThanOrEqual(surfaceHeightAt(turned, c.indices, 0, z) + 1e-6);
  });
  it('lowers the skin at the hole rim onto the strip, so no slit shows beside it', () => {
    const data = JSON.parse(readFileSync('public/models/forearm.json', 'utf8')) as BodyMeshData;
    const placement = (JSON.parse(readFileSync('public/models/sites.json', 'utf8')) as Record<string, SitePlacement>).forearm;
    const { geometry, ridge } = placedGeometry(data, 1, placement);
    const position = geometry.getAttribute('position').array;
    let rimVertices = 0;
    for (const v of new Set(geometry.getIndex()!.array)) {
      const [x, y, z] = [position[v * 3], position[v * 3 + 1], position[v * 3 + 2]];
      if (Math.abs(x) > STRIP_HALF_WIDTH || Math.abs(z) > PAD_HALF_LENGTH) continue;
      rimVertices++;
      // Either sealed under the strip, or skin standing well proud (over 6 mm), which is left alone.
      const height = y - (1 - ridge.k * x * x - ridge.kAlong * z * z);
      expect(height < 0 || height > 6 / 27).toBe(true);
    }
    expect(rimVertices).toBeGreaterThan(0);
  });
  it('places the forearm mesh ridge just under the pad top', () => {
    const data = JSON.parse(readFileSync('public/models/forearm.json', 'utf8')) as BodyMeshData;
    const placement = (JSON.parse(readFileSync('public/models/sites.json', 'utf8')) as Record<string, SitePlacement>).forearm;
    // The fit is judged on the unsealed skin (sealing deliberately lowers the hole's rim onto the strip).
    const { geometry, ridge } = placedGeometry(data, 1, placement, false);
    const placed = fitRidge(geometry.getAttribute('position').array, data.indices);
    expect(placed.x).toBeCloseTo(0, 1);
    // Both strip edges are at or under the arm's skin along the whole pad.
    const position = geometry.getAttribute('position').array;
    for (let z = -1.6; z <= 1.6; z += 0.2) for (const x of [-STRIP_HALF_WIDTH, STRIP_HALF_WIDTH]) {
      expect(surfaceHeightAt(position, data.indices, x, z)).toBeGreaterThanOrEqual(1 - ridge.k * x * x - 1e-6);
    }
    expect(placed.y).toBeCloseTo(1 - MESH_SINK, 2);
    // Nothing of the arm's top surface covers the open wound (x = 0 along the incision); the underside stays.
    const kept = geometry.getIndex()!.array;
    for (let z = -1.4; z <= 1.4; z += 0.1) expect(surfaceHeightAt(position, kept, 0, z)).toBeLessThan(0);
    expect(ridge.k).toBeGreaterThan(0);
    // The placement keeps the skin level along the wound (within 1.5 mm at the pad's ends).
    expect(Math.abs(surfaceHeightAt(position, data.indices, 0, -1.6) - surfaceHeightAt(position, data.indices, 0, 1.6))).toBeLessThan(1.5 / 27);
  });
});

it('keeps a cut in the mesh’s own coordinates whatever the wound direction', async () => {
  const { cutPlane } = await import('./MeshBodyPart');
  const plane = cutPlane({ mesh: 'x.json', anchor: [0, 0, 0], normal: [0, 1, 0], direction: [1, 0, 0], cut: { point: [0, 0, -2], normal: [0, 0, 1] } })!;
  // Wound runs along mesh x, so mesh z is the frame's −x: the cut keeps frame x ≤ 2.
  expect(plane.distanceToPoint(new THREE.Vector3(1, 0, 0))).toBeGreaterThan(0);
  expect(plane.distanceToPoint(new THREE.Vector3(3, 0, 0))).toBeLessThan(0);
});

it('reports a good strip fit along the forearm and a poor one across it', async () => {
  const { placementFit } = await import('./MeshBodyPart');
  const data = JSON.parse(readFileSync('public/models/forearm.json', 'utf8')) as BodyMeshData;
  const along = (JSON.parse(readFileSync('public/models/sites.json', 'utf8')) as Record<string, SitePlacement>).forearm;
  expect(placementFit(data, along).errorMm).toBeLessThan(2);
  const across = { ...along, direction: [1, 0, 0] as [number, number, number] };
  expect(placementFit(data, across).errorMm).toBeGreaterThan(2);
});
