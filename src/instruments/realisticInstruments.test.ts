import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { adsonHalfBreadth, buildRealisticDriver, DRIVER_PIVOT_Z, forcepsGap, FORCEPS_LENGTH, realisticInstrumentsRequested, RealisticForcepsArms } from './realisticInstruments';

const box = (object: THREE.Object3D) => new THREE.Box3().setFromObject(object);

describe('realistic instruments', () => {
  it('is off unless instruments=realistic', () => {
    expect(realisticInstrumentsRequested('')).toBe(true);
    expect(realisticInstrumentsRequested('?instruments=simple')).toBe(false);
    expect(realisticInstrumentsRequested('?instruments=realistic')).toBe(true);
  });
  it('keeps the driver tip at the root, the jaw pivot and the ring end of the simple model', () => {
    const material = new THREE.MeshStandardMaterial();
    const { body, jaws } = buildRealisticDriver(material, material);
    expect(jaws).toHaveLength(2);
    for (const jaw of jaws) expect(jaw.position.z).toBe(DRIVER_PIVOT_Z);
    const extent = box(body);
    expect(extent.min.z).toBeGreaterThan(-0.1);
    expect(extent.min.z).toBeLessThan(0.02);
    expect(extent.max.z).toBeGreaterThan(3.4);
    expect(extent.max.z).toBeLessThan(3.6);
  });
  it('keeps the forceps tip gap and length, with a narrow tip and a broad grip', () => {
    const arms = new RealisticForcepsArms(new THREE.MeshStandardMaterial());
    arms.update(1);
    const extent = box(arms.root);
    expect(extent.min.z).toBeCloseTo(0, 6);
    expect(extent.max.z).toBeCloseTo(FORCEPS_LENGTH, 6);
    expect(forcepsGap(1, 0)).toBeCloseTo(0.18, 9);
    expect(adsonHalfBreadth(0.05)).toBeLessThan(adsonHalfBreadth(0.5) / 2);
  });
});
