import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AimMarker, aimMarkerEnabled, aimState, SHOW_HEIGHT } from './aimMarker';

const down = new THREE.Vector3(0, -1, 0);
const flat = new THREE.Vector3(1, -0.2, 0);

describe('needle aim marker', () => {
  it('shows below a held tip just above the skin, green when pointing down', () => {
    const state = aimState(new THREE.Vector3(0.3, 0.6, 0.1), down, 0.45, true);
    expect(state.visible).toBe(true);
    expect(state.point.toArray()).toEqual([0.3, 0.45, 0.1]);
    expect(state.good).toBe(true);
    expect(aimState(new THREE.Vector3(0.3, 0.6, 0.1), flat, 0.45, true).good).toBe(false);
  });
  it('hides when too high, below the skin, off the skin or not held', () => {
    expect(aimState(new THREE.Vector3(0, 0.45 + SHOW_HEIGHT + 0.01, 0), down, 0.45, true).visible).toBe(false);
    expect(aimState(new THREE.Vector3(0, 0.4, 0), down, 0.45, true).visible).toBe(false);
    expect(aimState(new THREE.Vector3(0, 0.5, 0), down, null, true).visible).toBe(false);
    expect(aimState(new THREE.Vector3(0, 0.5, 0), down, 0.45, false).visible).toBe(false);
  });
  it('can be switched off', () => {
    expect(aimMarkerEnabled('?aimMarker=0')).toBe(false);
    const marker = new AimMarker(false);
    const tip = new THREE.Vector3(0, 0.5, 0);
    marker.update(aimState(tip, down, 0.45, true), tip);
    expect(marker.root.visible).toBe(false);
  });
});
