import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {BackWallMarks} from './BackWallMarks';

const vessel = {centerY: 1, innerRadius: 0.3, outerRadius: 0.4, gap: 0.3, length: 2.6};

describe('BackWallMarks', () => {
  it('draws a thread across the lumen through the vessel axis', () => {
    const marks = new BackWallMarks();
    marks.add(Math.PI / 2, vessel);
    const thread = marks.root.getObjectByName('back-wall-stitch') as THREE.Mesh;
    const fold = marks.root.getObjectByName('back-wall-fold')!;
    // Stitch at the side (angle π/2): the back wall is at +z, and the fold rises from it toward -z.
    expect(fold.position.z).toBeGreaterThan(0);
    expect(fold.position.z).toBeLessThan(0.3);
    expect(thread.position.y).toBeCloseTo(1);
    expect(thread.position.z).toBeCloseTo(0);
    const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(thread.quaternion);
    expect(Math.abs(axis.z)).toBeCloseTo(1);
    marks.clear();
    expect(marks.root.children).toHaveLength(0);
  });
});
