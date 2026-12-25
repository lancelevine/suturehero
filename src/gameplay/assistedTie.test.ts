import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { AssistedTie, SCENE_MM_PER_UNIT } from './assistedTie';

const mm = (value: number) => value / SCENE_MM_PER_UNIT;
const tail = new THREE.Vector3(0.3, 0.4, 0);
const across = new THREE.Vector3(1, 0, 0);

/** Drive one throw: wrap `turns` times in `direction`, grasp the tail, pull apart. */
function tieThrow(tie: AssistedTie, turns: number, direction: 1 | -1) {
  const driver = new THREE.Vector3(0, 0.6, 0);
  const steps = Math.round(turns * 60);
  for (let i = 0; i <= steps; i++) {
    const a = direction * (i / 60) * Math.PI * 2;
    tie.update({ driverTip: driver, forcepsTip: driver.clone().add(new THREE.Vector3(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3)), driverJaw: 1, forcepsJaw: 0, tail, across, dt: 1 / 60 });
  }
  const forceps = new THREE.Vector3(-0.2, 0.5, 0);
  tie.update({ driverTip: tail.clone(), forcepsTip: forceps, driverJaw: 0, forcepsJaw: 0, tail, across, dt: 1 / 60 });
  for (let i = 1; i <= 30; i++) {
    tie.update({ driverTip: tail.clone().add(new THREE.Vector3(mm(i * 1.5), 0, 0)), forcepsTip: forceps.clone().add(new THREE.Vector3(-mm(i * 1.5), 0, 0)), driverJaw: 0, forcepsJaw: 0, tail, across, dt: 1 / 60 });
  }
  for (let i = 0; i < 60; i++) tie.update({ driverTip: tail, forcepsTip: forceps, driverJaw: 1, forcepsJaw: 0, tail, across, dt: 1 / 60 });
}

describe('assisted instrument tie', () => {
  it('forms a surgeon’s square knot from a double wrap then two opposite single wraps', () => {
    const tie = new AssistedTie();
    tieThrow(tie, 2, 1);
    tieThrow(tie, 1, -1);
    tieThrow(tie, 1, 1);
    expect(tie.throws.map((t) => [t.wraps, t.direction])).toEqual([[2, 1], [1, -1], [1, 1]]);
  });

  it('records what was done, so same-direction throws stay visible to scoring', () => {
    const tie = new AssistedTie();
    tieThrow(tie, 1, 1);
    tieThrow(tie, 1, 1);
    expect(tie.throws.map((t) => t.direction)).toEqual([1, 1]);
  });

  it('does not seat a throw without a wrap, or when the driver closes away from the tail', () => {
    const tie = new AssistedTie();
    const forceps = new THREE.Vector3(-0.2, 0.5, 0);
    tie.update({ driverTip: tail.clone(), forcepsTip: forceps, driverJaw: 0, forcepsJaw: 0, tail, across, dt: 1 / 60 });
    expect(tie.phase).toBe('wrap');
    const wrapped = new AssistedTie();
    tieThrow(wrapped, 1, 1);
    expect(wrapped.throws).toHaveLength(1);
    const far = new AssistedTie();
    const driver = new THREE.Vector3(0, 0.6, 0);
    for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2; far.update({ driverTip: driver, forcepsTip: driver.clone().add(new THREE.Vector3(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3)), driverJaw: 1, forcepsJaw: 0, tail, across, dt: 1 / 60 }); }
    far.update({ driverTip: tail.clone().add(new THREE.Vector3(mm(40), 0, 0)), forcepsTip: forceps, driverJaw: 0, forcepsJaw: 0, tail, across, dt: 1 / 60 });
    expect(far.phase).toBe('grasp');
  });

  it('opening the driver during the pull goes back to grasping', () => {
    const tie = new AssistedTie();
    const driver = new THREE.Vector3(0, 0.6, 0);
    for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2; tie.update({ driverTip: driver, forcepsTip: driver.clone().add(new THREE.Vector3(Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3)), driverJaw: 1, forcepsJaw: 0, tail, across, dt: 1 / 60 }); }
    tie.update({ driverTip: tail.clone(), forcepsTip: new THREE.Vector3(-0.2, 0.5, 0), driverJaw: 0, forcepsJaw: 0, tail, across, dt: 1 / 60 });
    expect(tie.phase).toBe('pull');
    tie.update({ driverTip: tail.clone(), forcepsTip: new THREE.Vector3(-0.2, 0.5, 0), driverJaw: 1, forcepsJaw: 0, tail, across, dt: 1 / 60 });
    expect(tie.phase).toBe('grasp');
  });
});
