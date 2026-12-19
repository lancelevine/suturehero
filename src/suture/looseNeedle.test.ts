import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { hangNeedle, looseNeedleRequested } from './looseNeedle';
import { ThreadStrand } from './ThreadStrand';

const needlePoints = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(Math.cos(i / 8 * 2) * .3, 0, Math.sin(i / 8 * 2) * .3));
const floor = () => 0;

describe('looseNeedleRequested', () => {
  it('is on by default and off with ?looseNeedle=0', () => {
    expect(looseNeedleRequested('')).toBe(true);
    expect(looseNeedleRequested('?looseNeedle=0')).toBe(false);
  });
});

describe('hangNeedle', () => {
  it('puts the swage on the thread end, lying flat above the surface', () => {
    const root = new THREE.Group();
    const strand = new ThreadStrand(1, 10);
    strand.points[0].set(1, 0.01, 2);
    for (let i = 0; i < 60; i++) hangNeedle(root, needlePoints, strand, floor, 1 / 60);
    const eye = needlePoints[0].clone().applyMatrix4(root.matrixWorld);
    expect(eye.distanceTo(strand.points[0])).toBeLessThan(1e-6);
    for (const p of needlePoints) expect(p.clone().applyMatrix4(root.matrixWorld).y).toBeGreaterThan(-1e-6);
  });
  it('turns the needle to hang below a lifted swage', () => {
    const root = new THREE.Group();
    const strand = new ThreadStrand(1, 10);
    strand.points[0].set(0, 2, 0);
    for (let i = 0; i < 120; i++) hangNeedle(root, needlePoints, strand, floor, 1 / 60);
    const eye = needlePoints[0].clone().applyMatrix4(root.matrixWorld);
    const centre = needlePoints[4].clone().applyMatrix4(root.matrixWorld);
    expect(eye.distanceTo(strand.points[0])).toBeLessThan(1e-6);
    expect(centre.clone().sub(eye).normalize().y).toBeLessThan(-0.99);
  });
});

describe('NeedleThreadContact', () => {
  it('pushes the thread out of an instrument, but not out of the jaw that grips it', async () => {
    const { NeedleThreadContact } = await import('./looseNeedle');
    const { Instrument } = await import('../instruments/Instrument');
    const tool = new Instrument('right', 0);
    tool.root.updateWorldMatrix(true, false);
    const inside = tool.root.localToWorld(new THREE.Vector3(0, 0, 1.5));
    const run = (grips: Map<string, number>) => {
      const strand = new ThreadStrand(1, 10);
      strand.points[5].copy(inside);
      const points = strand.points.map((p) => p.clone());
      new NeedleThreadContact().callback(strand, [tool], grips, null)(points, points.map((p) => p.clone()), new Set(), { from: 0, to: 1 });
      return points[5].distanceTo(inside);
    };
    expect(run(new Map())).toBeGreaterThan(0.05);
    expect(run(new Map([['right', 5]]))).toBe(0);
  });
});
