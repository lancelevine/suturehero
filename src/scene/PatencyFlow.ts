import * as THREE from 'three';
import type {PatencyResult} from '../gameplay/patencyTest';
import {ARTERIOTOMY_LENGTH, RECIPIENT_LENGTH, openingHalfHeight, recipientOf} from '../tissue/endToSide';

/** Shows the patency test result in the scene (roadmap step 8, 2026-11-30): after the clamp is
 * released, blood fills the lumen. Patent: both ends fill. Back-walled: flow stops at the
 * anastomosis with a dark clot. Leaks: blood fills and drops appear at each wide gap. Illustrative
 * only; not a flow simulation. Children are in the vessel frame's coordinates (axis along x). */

/** Blood colour, clot colour and how see-through the blood inside the lumen is. */
const BLOOD_COLOR = 0xb3121b;
const CLOT_COLOR = 0x3a0709;
const BLOOD_OPACITY = 0.75;
/** Blood fills this share of the lumen radius. */
const BLOOD_RADIUS_SHARE = 0.9;
/** Leak drops: count per gap and drop radius as a share of the vessel's outer radius. */
const DROPS_PER_LEAK = 3;
const DROP_RADIUS_SHARE = 0.18;

export interface VesselShape { centerY: number; innerRadius: number; outerRadius: number; gap: number; length: number }

/** Mid-gap angle (radians, vessel-frame turn) for each leak, from the saved stitch angles. */
export function leakAngles(result: PatencyResult, angles: readonly number[]): number[] {
  const full = Math.PI * 2;
  return result.leaks.map((leak) => {
    const start = leak.after ? angles[leak.after - 1] : 0;
    return (((start + (leak.degrees * Math.PI) / 360) % full) + full) % full;
  });
}

/** Position on the vessel surface for a stitch placed at the top while the frame was turned by `angle`. */
export function surfacePoint(angle: number, radius: number, x: number, centerY: number) {
  return new THREE.Vector3(x, centerY + radius * Math.cos(angle), -radius * Math.sin(angle));
}

export class PatencyFlow {
  readonly root = new THREE.Group();

  constructor() {
    this.root.name = 'patency-flow';
  }

  show(result: PatencyResult, angles: readonly number[], vessel: VesselShape) {
    this.clear();
    const blood = new THREE.MeshStandardMaterial({color: BLOOD_COLOR, roughness: 0.3, transparent: true, opacity: BLOOD_OPACITY});
    const span = vessel.gap + 2 * vessel.length;
    const radius = vessel.innerRadius * BLOOD_RADIUS_SHARE;
    const blocked = result.backWalled.length > 0;
    // Blocked: blood fills only the inflow (−x) end up to the anastomosis.
    const fillLength = blocked ? span / 2 : span;
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, fillLength, 32), blood);
    fill.geometry.rotateZ(Math.PI / 2);
    fill.position.set(blocked ? -fillLength / 2 : 0, vessel.centerY, 0);
    fill.name = 'patency-blood';
    this.root.add(fill);
    if (blocked) {
      const clot = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 12), new THREE.MeshStandardMaterial({color: CLOT_COLOR, roughness: 0.6}));
      clot.scale.set(0.5, 1, 1);
      clot.position.set(0, vessel.centerY, 0);
      clot.name = 'patency-clot';
      this.root.add(clot);
    }
    const dropRadius = vessel.outerRadius * DROP_RADIUS_SHARE;
    for (const angle of leakAngles(result, angles)) {
      for (let n = 0; n < DROPS_PER_LEAK; n++) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(dropRadius * (1 - n * 0.2), 12, 8), blood);
        drop.position.copy(surfacePoint(angle, vessel.outerRadius + dropRadius * (1 + 2 * n), 0, vessel.centerY));
        drop.name = 'patency-leak';
        this.root.add(drop);
      }
    }
  }

  /**
   * End-to-side (tissue/endToSide.ts): blood fills the recipient (along z) and the donor up to the opening;
   * back-walled stops the donor short with a clot at the opening; leak drops sit outside the opening's edge at
   * each wide gap. `angles` are the stitches' edge angles (gameplay/endToSideStitches.ts edgeAngle).
   */
  showEndToSide(result: PatencyResult, angles: readonly number[], vessel: VesselShape) {
    this.clear();
    const blood = new THREE.MeshStandardMaterial({color: BLOOD_COLOR, roughness: 0.3, transparent: true, opacity: BLOOD_OPACITY});
    const recipient = recipientOf(vessel);
    const recipientFill = new THREE.Mesh(new THREE.CylinderGeometry(recipient.innerRadius * BLOOD_RADIUS_SHARE, recipient.innerRadius * BLOOD_RADIUS_SHARE, RECIPIENT_LENGTH, 32), blood);
    recipientFill.geometry.rotateX(Math.PI / 2);
    recipientFill.position.set(recipient.x, recipient.centerY, 0);
    recipientFill.name = 'patency-blood';
    this.root.add(recipientFill);
    const radius = vessel.innerRadius * BLOOD_RADIUS_SHARE;
    const start = -(vessel.gap / 2 + vessel.length);
    const blocked = result.backWalled.length > 0;
    const end = blocked ? -vessel.gap / 2 : recipient.x;
    const donorFill = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, end - start, 32), blood);
    donorFill.geometry.rotateZ(Math.PI / 2);
    donorFill.position.set((start + end) / 2, vessel.centerY, 0);
    donorFill.name = 'patency-blood';
    this.root.add(donorFill);
    if (blocked) {
      const clot = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 12), new THREE.MeshStandardMaterial({color: CLOT_COLOR, roughness: 0.6}));
      clot.scale.set(0.5, 1, 1);
      clot.position.set(end, vessel.centerY, 0);
      clot.name = 'patency-clot';
      this.root.add(clot);
    }
    const dropRadius = vessel.outerRadius * DROP_RADIUS_SHARE;
    const half = vessel.outerRadius * ARTERIOTOMY_LENGTH;
    for (const angle of leakAngles(result, angles)) {
      const y = vessel.centerY + openingHalfHeight(vessel) * Math.sin(angle);
      const fromAxis = y - recipient.centerY;
      const x = recipient.x - Math.sqrt(Math.max(0, recipient.outerRadius ** 2 - fromAxis * fromAxis));
      for (let n = 0; n < DROPS_PER_LEAK; n++) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(dropRadius * (1 - n * 0.2), 12, 8), blood);
        drop.position.set(x - dropRadius * (1 + 2 * n), y, half * Math.cos(angle));
        drop.name = 'patency-leak';
        this.root.add(drop);
      }
    }
  }

  clear() {
    const materials = new Set<THREE.Material>();
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        materials.add(object.material as THREE.Material);
      }
    });
    materials.forEach((material) => material.dispose());
    this.root.clear();
  }
}
