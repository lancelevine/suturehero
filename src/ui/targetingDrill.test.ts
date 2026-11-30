import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mountTargetingDrill, type TargetingSession } from './targetingDrill';

type Pass = TargetingSession['freePass']['passes'][number];

describe('targeting drill wiring', () => {
  it('still grades the next pass after Undo pass removed one', () => {
    const passes: Pass[] = [];
    const session: TargetingSession = { clock: { secondsSoFar: 0 }, freePass: { passes }, course: { siteZ: 0 } };
    const { drill, note } = mountTargetingDrill(new THREE.Scene(), session);
    const pass = () => {
      const target = drill.current!;
      return { entry: new THREE.Vector3(target.entry.x, 0, target.entry.z), exit: new THREE.Vector3(target.exit.x, 0, target.exit.z) };
    };
    passes.push(pass());
    note();
    expect(drill.index).toBe(1);
    passes.pop();
    note();
    passes.push(pass());
    note();
    expect(drill.index).toBe(2);
    expect(drill.results.every((r) => r.grade === 'perfect')).toBe(true);
  });
});
