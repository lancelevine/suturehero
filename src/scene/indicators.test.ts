import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { INDICATOR_LAYER, indicatorsWanted, markIndicator, setIndicatorsShown, tagIndicators } from './indicators';

describe('indicators', () => {
  it('moves flagged objects and their children to the indicator layer only', () => {
    const scene = new THREE.Scene();
    const guide = markIndicator(new THREE.Group());
    const part = new THREE.Mesh();
    const other = new THREE.Mesh();
    guide.add(part);
    scene.add(guide, other);
    tagIndicators(scene);
    expect(part.layers.isEnabled(INDICATOR_LAYER)).toBe(true);
    expect(part.layers.isEnabled(0)).toBe(false);
    expect(other.layers.isEnabled(0)).toBe(true);
  });

  it('is off by default, remembers the choice, and the URL wins', () => {
    expect(indicatorsWanted('', null)).toBe(false);
    expect(indicatorsWanted('', '1')).toBe(true);
    expect(indicatorsWanted('?indicators=0', '1')).toBe(false);
    expect(indicatorsWanted('?indicators=1', null)).toBe(true);
  });

  it('lets the camera draw the layer only while shown', () => {
    const camera = new THREE.PerspectiveCamera();
    setIndicatorsShown(camera, true);
    expect(camera.layers.isEnabled(INDICATOR_LAYER)).toBe(true);
    setIndicatorsShown(camera, false);
    expect(camera.layers.isEnabled(INDICATOR_LAYER)).toBe(false);
    expect(camera.layers.isEnabled(0)).toBe(true);
  });
});
