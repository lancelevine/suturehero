import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MICRO_TARGETS } from '../environments/MicroTargets';
import { describeFreeVesselBite, gradeFreeVesselBite, vesselPassReadout, vesselStitchBite } from './freeVesselBite';

const artery = MICRO_TARGETS.artery;
const top = artery.centerY + artery.outerRadius;
/** A needle circle (radius 0.3 by default) in the x/y plane whose lowest point is `deepestY`, entering from -x. */
function tract(deepestY: number, z = 0, radius = 0.3) {
  const centre = new THREE.Vector3(0, deepestY + radius, z);
  const startAngle = Math.acos(Math.min(1, (centre.y - top) / radius));
  return { centre, axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-Math.sin(startAngle) * radius, -Math.cos(startAngle) * radius, 0), exitAngle: 2 * startAngle };
}

describe('free vessel bite grading', () => {
  it('grades the near wall layers and the lumen', () => {
    const wall = artery.outerRadius - artery.innerRadius;
    expect(gradeFreeVesselBite(tract(top - wall * 0.2), Math.PI, artery).verdict).toBe('adventitia only');
    expect(gradeFreeVesselBite(tract(top - wall * 0.6), Math.PI, artery).verdict).toBe('missed intima');
    const full = gradeFreeVesselBite(tract(artery.centerY + artery.innerRadius * 0.5), Math.PI, artery);
    expect(full.verdict).toBe('full thickness');
    expect(full.backWall).toBe(false);
  });
  it('flags a bite that reaches the back wall', () => {
    expect(gradeFreeVesselBite(tract(artery.centerY - artery.innerRadius - 0.01, 0, 0.6), Math.PI, artery).backWall).toBe(true);
  });
  it('measures an off-centre bite from the vessel axis', () => {
    const z = 0.25;
    const sideTop = artery.centerY + Math.sqrt(artery.outerRadius ** 2 - z ** 2);
    const bite = gradeFreeVesselBite(tract(sideTop - 0.005, z), Math.PI, artery);
    expect(bite.radialDepth).toBeGreaterThan(artery.innerRadius);
    expect(bite.verdict).toBe('adventitia only');
  });
  it('adds the entry angle against the vessel wall', () => {
    const text = describeFreeVesselBite({ tract: tract(artery.centerY + artery.innerRadius * 0.5), entryAngleDeg: 45 }, artery);
    expect(text).toContain('entered at 45°');
    expect(text).toContain('aim nearer 90°');
  });
});

describe('free vessel bite readout', () => {
  it('says what the bite caught and is only used with the switch in microsurgery', () => {
    expect(describeFreeVesselBite({ tract: tract(artery.centerY + artery.innerRadius * 0.5) }, artery)).toBe('Vessel bite: full thickness, intima caught ✓');
    expect(describeFreeVesselBite({ tract: tract(top - 0.01) }, artery)).toContain('adventitia only');
    expect(vesselPassReadout({ id: 'microsurgery', microTarget: 'artery' }, true)).toBeTypeOf('function');
    expect(vesselPassReadout({ id: 'microsurgery', microTarget: 'artery' }, false)).toBeUndefined();
    expect(vesselPassReadout({ id: 'skin' }, true)).toBeUndefined();
  });
  it('adds the entry angle against the vessel wall', () => {
    const text = describeFreeVesselBite({ tract: tract(artery.centerY + artery.innerRadius * 0.5), entryAngleDeg: 45 }, artery);
    expect(text).toContain('entered at 45°');
    expect(text).toContain('aim nearer 90°');
  });
});

describe('saving a vessel stitch', () => {
  const guided = { entry: new THREE.Vector3(0.3, 0.4, 0), exit: new THREE.Vector3(-0.3, 0.4, 0) };
  it('keeps the guided bite for a guided stitch', () => {
    expect(vesselStitchBite(guided, null, undefined, artery)).toEqual({ entry: guided.entry, exit: guided.exit, backWall: null });
  });
  it('uses the free pass and its back-wall grade for a knot tied on a free pass', () => {
    const anchors = { entry: new THREE.Vector3(-0.26, 0.42, 0), exit: new THREE.Vector3(0.26, 0.42, 0) };
    const shallow = vesselStitchBite(guided, anchors, { tract: tract(artery.centerY + artery.innerRadius * 0.5) }, artery);
    expect(shallow.entry).toBe(anchors.entry);
    expect(shallow.backWall).toBe(false);
    const deep = vesselStitchBite(guided, anchors, { tract: tract(artery.centerY - artery.innerRadius - 0.01, 0, 0.6) }, artery);
    expect(deep.backWall).toBe(true);
  });
});
