import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MICRO_TARGETS } from '../environments/MicroTargets';
import { freeVesselPassRequested, overVessel, vesselArea, vesselTopAt } from './vesselFreeSurface';

const artery = MICRO_TARGETS.artery;

describe('free vessel pass surface', () => {
  it('is the top of the outer wall over each end and empty over the gap', () => {
    expect(vesselTopAt(artery, 1, 0)).toBeCloseTo(artery.centerY + artery.outerRadius + 0.013);
    expect(vesselTopAt(artery, -1, 0.2)!).toBeLessThan(vesselTopAt(artery, -1, 0)!);
    expect(vesselTopAt(artery, 0, 0)).toBeNull();
    expect(vesselTopAt(artery, 1, artery.outerRadius + 0.01)).toBeNull();
    expect(overVessel(artery, artery.gap / 2 + artery.length + 0.01, 0)).toBe(false);
  });
  it('covers the gap in its search area and is off by default', () => {
    expect(vesselArea(artery)(new THREE.Vector3(0, 0, 0))).toBe(true);
    expect(vesselArea(artery)(new THREE.Vector3(0, 0, 1))).toBe(false);
    expect(freeVesselPassRequested('')).toBe(false);
    expect(freeVesselPassRequested('?freeVesselPass=1')).toBe(true);
  });
});

describe('a free pass across the vessel gap', () => {
  it('enters one vessel end, crosses the gap and comes out of the other end', async () => {
    const { FreeNeedlePass } = await import('./FreeNeedlePass');
    const radius = 0.3;
    const arc = Math.PI * 0.75;
    const pass = new FreeNeedlePass(radius, arc);
    pass.surfaceAt = (x, z) => vesselTopAt(artery, x, z);
    pass.halfGapAt = () => artery.gap / 2;
    pass.withinTissueArea = vesselArea(artery);
    pass.gapeMessage = null;
    const top = vesselTopAt(artery, 1, 0)!;
    const centre = new THREE.Vector3(0, top + 0.15, 0);
    const base = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
    for (let turn = 0; turn <= Math.PI * 1.9; turn += 0.01) {
      const quaternion = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), turn).multiply(base);
      pass.update({ position: centre.clone(), quaternion }, true, true);
    }
    expect(pass.passes).toHaveLength(1);
    const record = pass.passes[0];
    expect(Math.abs(record.entry.x)).toBeGreaterThan(artery.gap / 2);
    expect(Math.abs(record.exit!.x)).toBeGreaterThan(artery.gap / 2);
    expect(record.crossesWound).toBe(true);
    expect(pass.rejection).toBeNull();
  });
});
