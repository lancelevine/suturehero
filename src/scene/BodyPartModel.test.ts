import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BODY_PARTS, bodyOutline, bodyPartFor, buildBodyPart, PAD, padAlignedUvs } from './BodyPartModel';

const top = 0.41;
const k = 0.04;

describe('BodyPartModel', () => {
  it('falls back to the forearm for unknown sites', () => {
    expect(bodyPartFor('nowhere')).toBe(BODY_PARTS.forearm);
  });

  it('follows the pad surface at the pad edge, and notches down to the pad bottom', () => {
    const spec = BODY_PARTS.forearm;
    const whole = bodyOutline(spec, top, k, false);
    const atEdge = whole.filter((p) => Math.abs(Math.abs(p.x) - PAD.halfWidth) < 1e-9);
    for (const p of atEdge) expect(p.y).toBeCloseTo(top - k * PAD.halfWidth ** 2, 9);
    const notched = bodyOutline(spec, top, k, true);
    const centre = notched.find((p) => Math.abs(p.x) < 0.2 && p.y > -0.5)!;
    expect(centre.y).toBeLessThanOrEqual(PAD.bottom + 1e-9);
    expect(Math.max(...whole.map((p) => p.y))).toBeCloseTo(top, 2);
  });

  it('nests the inner layers inside the skin', () => {
    const spec = BODY_PARTS.back;
    const outer = Math.max(...bodyOutline(spec, top, 0, false).map((p) => p.y));
    const fat = Math.max(...bodyOutline(spec, top, 0, false, spec.layers.skin).map((p) => p.y));
    const bone = Math.max(...bodyOutline(spec, top, 0, false, spec.layers.skin + spec.layers.fat + spec.layers.muscle).map((p) => p.y));
    expect(outer).toBeGreaterThan(fat);
    expect(fat).toBeGreaterThan(bone);
  });

  it.each(Object.keys(BODY_PARTS))('%s: skin shell around the pad plus fat, muscle and bone', (site) => {
    const skin = new THREE.MeshStandardMaterial({ vertexColors: true });
    const model = buildBodyPart(bodyPartFor(site), top, k, skin);
    const names = model.children.map((c) => c.name);
    expect(names).toEqual(expect.arrayContaining(['body-skin', 'body-skin-notched', 'body-fat', 'body-muscle', 'body-bone']));
    const shell = model.getObjectByName('body-skin-notched') as THREE.Mesh;
    expect(shell.material).toBe(skin);
    expect(shell.geometry.getAttribute('color')).toBeDefined();
    expect(model.getObjectByName('body-fingers') !== undefined).toBe(!!bodyPartFor(site).fingers);
  });
});

it('continues the pad texture coordinates across the join', () => {
  const mesh = padAlignedUvs(new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([PAD.halfWidth, 0.4, PAD.halfLength, -PAD.halfWidth, 0.4, -PAD.halfLength], 3))));
  const uv = mesh.geometry.getAttribute('uv');
  expect(uv.getX(0)).toBeCloseTo(1, 6);
  expect(uv.getY(0)).toBeCloseTo(0, 6);
  expect(uv.getX(1)).toBeCloseTo(0, 6);
  expect(uv.getY(1)).toBeCloseTo(1, 6);
});
