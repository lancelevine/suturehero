import { expect, it } from 'vitest';
import * as THREE from 'three';
import { Instrument } from '../instruments/Instrument';
import { buildRealisticDriver, DRIVER_PIVOT_Z, RING_CENTRE } from '../instruments/realisticInstruments';
import { driverHandleCapsules, driverHandleContactRequested, knotDriverHandleRequested } from './driverHandleCapsules';
import { InstrumentThreadContact } from './InstrumentThreadContact';

const distanceToCapsule = (point: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => new THREE.Line3(a, b).closestPointToPoint(point, true, new THREE.Vector3()).distanceTo(point);

it('covers the visible box lock, shanks and rings of the realistic driver', () => {
  const { body } = buildRealisticDriver(new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial());
  body.updateMatrixWorld(true);
  // With the shaft capsule every driver has (InstrumentThreadContact.configure), which covers the ratchet teeth.
  const capsules = [...driverHandleCapsules(), { a: new THREE.Vector3(0, 0, 0.3), b: new THREE.Vector3(0, 0, 2.9), radius: 0.077 }];
  let checked = 0, worst = 0;
  body.children.forEach(part => part.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const position = object.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const vertex = new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld);
      // The jaws (and the screw head inside the box) are covered by the jaw capsules; check the handle only.
      if (vertex.z < DRIVER_PIVOT_Z - 0.05) continue;
      const gap = Math.min(...capsules.map(c => distanceToCapsule(vertex, c.a, c.b) - c.radius));
      worst = Math.max(worst, gap);
      checked++;
    }
  }));
  expect(checked).toBeGreaterThan(500);
  // Mesh corners and bevels may stick out a little past the rounded capsules.
  expect(worst).toBeLessThan(0.02);
});

it('stops thread crossing a finger ring; ?driverHandleContact=off keeps the old single shaft capsule', () => {
  expect(driverHandleContactRequested('')).toBe(true);
  expect(driverHandleContactRequested('?driverHandleContact=off')).toBe(false);
  expect(knotDriverHandleRequested('')).toBe(false);
  expect(knotDriverHandleRequested('?knotDriverHandle=1')).toBe(true);
  expect(knotDriverHandleRequested('?driverHandleContact=off&knotDriverHandle=1')).toBe(false);
  const driver = new Instrument('right', 0);
  driver.root.position.set(0, 1, 0);
  driver.root.quaternion.identity();
  const crossRing = (handleContact: boolean) => {
    const contact = new InstrumentThreadContact();
    contact.configure([driver], false, false, handleContact);
    // A segment lying across the ring's rim, through the metal (ring rim at x = 0.27 + 0.198).
    const rimX = RING_CENTRE.x + 0.198;
    const points = [new THREE.Vector3(rimX, 0.9, RING_CENTRE.z), new THREE.Vector3(rimX, 1.1, RING_CENTRE.z)];
    const previous = points.map(p => p.clone());
    for (let i = 0; i < 12; i++) contact.resolve(points, previous, new Set());
    return Math.abs(points[0].x - rimX) + Math.abs(points[1].x - rimX);
  };
  expect(crossRing(true)).toBeGreaterThan(0.04);
  expect(crossRing(false)).toBe(0);
});

it('leaves the driver\'s own skin limit on the simple body capsule', () => {
  const lift = (handleContact: boolean) => {
    const driver = new Instrument('right', 0);
    // Tilted so the rings dip below the surface while the shaft stays above it.
    driver.root.position.set(0, 0.5, 0);
    driver.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
    const contact = new InstrumentThreadContact();
    contact.configure([driver], false, false, handleContact);
    contact.constrainDriverToSurface(driver, () => 0.42);
    return driver.root.position.y;
  };
  expect(lift(true)).toBeCloseTo(lift(false), 10);
});

it('switching the handle capsules off does not sweep the jaws from where a handle part was', () => {
  const driver = new Instrument('right', 0);
  driver.root.position.set(0, 1, 0);
  driver.root.quaternion.identity();
  const contact = new InstrumentThreadContact();
  contact.configure([driver], false, false, true);
  // The driver has not moved: only the set of parts changes (free tying starts).
  contact.configure([driver], false, false, false);
  // Thread points beside the jaws, clear of every part: before the fix a jaw took its sweep start from a box-lock
  // capsule and swept across these.
  for (const [x, z] of [[0.06, 0.18], [0.08, 0.14], [0.08, 0.2], [0.1, 0.14]]) {
    const point = [new THREE.Vector3(x, 1, z)];
    contact.resolve(point, [point[0].clone()], new Set());
    expect(point[0].distanceTo(new THREE.Vector3(x, 1, z))).toBeLessThan(1e-9);
  }
});
