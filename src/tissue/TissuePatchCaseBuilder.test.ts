import * as THREE from 'three';
import { expect, it, vi } from 'vitest';

it('bends the case-builder muscle and bone slabs with the site curvature', async () => {
  vi.stubGlobal('location', { search: '?caseBuilder=1' });
  vi.resetModules();
  const { TissuePatch } = await import('./TissuePatch');
  const pad = new TissuePatch();
  const edgeDrop = (name: string) => {
    const mesh = pad.root.getObjectByName(name) as THREE.Mesh;
    const position = mesh.geometry.getAttribute('position');
    let centre = -Infinity;
    let edge = -Infinity;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i);
      if (Math.abs(x) < 1e-6) centre = Math.max(centre, position.getY(i));
      if (Math.abs(x - 2.67) < 1e-6) edge = Math.max(edge, position.getY(i));
    }
    return centre - edge;
  };
  expect(edgeDrop('bone-layer')).toBeCloseTo(0, 6);
  pad.setCurvature(0.04);
  for (const name of ['muscle-layer', 'bone-layer']) expect(edgeDrop(name)).toBeCloseTo(0.04 * 2.67 * 2.67, 4);
  vi.unstubAllGlobals();
});
