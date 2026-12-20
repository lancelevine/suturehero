import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cutCapGeometry, geometryArea } from './cutCap';

describe('cut cap', () => {
  it('fills the cross-section of a cylinder cut across its axis', () => {
    const tube = new THREE.CylinderGeometry(2, 2, 10, 48, 4, true);
    const positions = tube.getAttribute('position').array;
    const cap = cutCapGeometry(positions, tube.getIndex()!.array, new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.3));
    expect(cap).not.toBeNull();
    // A 48-sided polygon inscribed in a radius-2 circle.
    expect(geometryArea(cap!)).toBeCloseTo(0.5 * 48 * 4 * Math.sin((2 * Math.PI) / 48), 2);
  });

  it('returns null when the plane misses the mesh', () => {
    const tube = new THREE.CylinderGeometry(2, 2, 10, 16, 1, true);
    expect(cutCapGeometry(tube.getAttribute('position').array, tube.getIndex()!.array, new THREE.Plane(new THREE.Vector3(0, 1, 0), -20))).toBeNull();
  });

  it('fills a concave outline without covering the notch', () => {
    // An L-shaped prism along z, cut across z.
    const outline = [[0, 0], [4, 0], [4, 1], [1, 1], [1, 4], [0, 4]];
    const positions: number[] = [];
    for (let i = 0; i < outline.length; i++) {
      const [x0, y0] = outline[i], [x1, y1] = outline[(i + 1) % outline.length];
      positions.push(x0, y0, -1, x1, y1, -1, x1, y1, 1, x0, y0, -1, x1, y1, 1, x0, y0, 1);
    }
    const cap = cutCapGeometry(positions, null, new THREE.Plane(new THREE.Vector3(0, 0, 1), 0));
    expect(geometryArea(cap!)).toBeCloseTo(7, 5);
  });
});
