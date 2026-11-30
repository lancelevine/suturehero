import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import {BackWallMarks} from './BackWallMarks';

const vessel = {centerY: 1, innerRadius: 0.3, outerRadius: 0.4, gap: 0.3, length: 2.6};

describe('BackWallMarks', () => {
  it('draws a thread across the lumen through the vessel axis', () => {
    const marks = new BackWallMarks();
    marks.add(Math.PI / 2, vessel);
    const thread = marks.root.children[0] as THREE.Mesh;
    expect(thread.position.y).toBeCloseTo(1);
    expect(thread.position.z).toBeCloseTo(0);
    const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(thread.quaternion);
    expect(Math.abs(axis.z)).toBeCloseTo(1);
    marks.clear();
    expect(marks.root.children).toHaveLength(0);
  });
});
