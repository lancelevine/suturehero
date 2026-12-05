import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { KNOT_GRAB_RADIUS, KNOT_SLIDE_MAX, KnotSlider, knotSlideRequested } from './knotSlide';

const setup = () => {
  const group = new THREE.Group();
  const knotMarker = new THREE.Object3D();
  knotMarker.position.set(0, 1, 0);
  group.add(knotMarker);
  const slider = new KnotSlider();
  slider.add(group, new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0.5, 0), 0);
  return { group, knotMarker, slider };
};

describe('knot slide', () => {
  it('is off unless ?knotSlide=1', () => {
    expect(knotSlideRequested('')).toBe(false);
    expect(knotSlideRequested('?knotSlide=1')).toBe(true);
  });

  it('grabs a knot with closed forceps nearby and turns the stitch toward the tip', () => {
    const { group, knotMarker, slider } = setup();
    expect(slider.update(new THREE.Vector3(0.5, 1, 0), true)).toBeNull();
    expect(slider.update(new THREE.Vector3(0, 1 + KNOT_GRAB_RADIUS / 2, 0), true)).toBeNull();
    const moved = slider.update(new THREE.Vector3(0.1, 1, 0), true)!;
    expect(moved.knot.x).toBeGreaterThan(0.05);
    group.updateMatrixWorld(true);
    expect(knotMarker.getWorldPosition(new THREE.Vector3()).distanceTo(moved.knot)).toBeLessThan(1e-9);
    // Distance from the loop centre is kept (a turn, not a stretch).
    expect(moved.knot.distanceTo(moved.center)).toBeCloseTo(0.5);
  });

  it('caps the turn and lets go when the jaws open', () => {
    const { slider } = setup();
    slider.update(new THREE.Vector3(0, 1, 0), true);
    const moved = slider.update(new THREE.Vector3(5, 0.5, 0), true)!;
    expect(Math.abs(moved.angle)).toBeCloseTo(KNOT_SLIDE_MAX);
    slider.update(new THREE.Vector3(5, 0.5, 0), false);
    expect(slider.update(new THREE.Vector3(-5, 0.5, 0), true)).toBeNull();
    expect(moved.angle).toBeCloseTo(-KNOT_SLIDE_MAX);
  });
});

describe('KnotSlider.pruneDetached', () => {
  it('drops stitches whose frozen copy was removed', () => {
    const parent = new THREE.Group();
    const kept = new THREE.Group();
    const removed = new THREE.Group();
    parent.add(kept, removed);
    const slider = new KnotSlider();
    slider.add(kept, new THREE.Vector3(0.1, 0.4, 0), new THREE.Vector3(0, 0.3, 0), 0);
    slider.add(removed, new THREE.Vector3(0.1, 0.4, 0.5), new THREE.Vector3(0, 0.3, 0.5), 1);
    parent.remove(removed);
    slider.pruneDetached();
    expect(slider.stitches.map((s) => s.group)).toEqual([kept]);
  });
});
