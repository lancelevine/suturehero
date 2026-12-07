import { ARTERIOTOMY_LENGTH, endToSideRequested, recipientOf } from '../tissue/endToSide';
import { CLAMP_INSET, CLAMP_PINCH } from '../tissue/clampPinch';
import { endScale, vesselMismatchRequested } from '../gameplay/vesselMismatch';
import * as THREE from 'three';
import type { MicroTargetProfile } from '../environments/MicroTargets';
import { disposeChildren } from './disposeChildren';

/**
 * Green double Acland clamp (approximator) on the microsurgery vessel (roadmap, 2026-11-27; shape after Lance's
 * photo, 2026-12-07): one spring clip across each vessel end, each a thick body at the back with two long tapered
 * jaws reaching forward over and under the vessel, both slid onto a steel bar with flattened ends that runs
 * parallel to the vessel behind it. Proportions are illustrative. The vessel runs along x; the jaws point to +z.
 */
const CLAMP_COLOR = 0x2fc25a;
const BAR_COLOR = 0xb8bcc2;
/** Jaw width along the vessel at the body and at the tip (scene units). */
const JAW_WIDTH_BACK = 0.32;
const JAW_WIDTH_TIP = 0.2;
/** Jaw thickness (scene units). */
const JAW_THICKNESS = 0.07;
/** Jaw reach past the vessel's far side, and body depth behind the vessel, × the vessel's outer radius. */
const JAW_REACH = 0.75;
const BODY_DEPTH = 0.9;
/** Body: wider than the jaws along the vessel, and taller (scene units). */
const BODY_WIDTH = 0.36;
const BODY_RISE = 0.12;
/** Recipient clamps sit this far beyond the arteriotomy's heel and toe (scene units). */
const RECIPIENT_CLAMP_MARGIN = 0.45;
const BAR_RADIUS = 0.028;
/** Bar beyond each clamp body, and its flattened end (scene units). */
const BAR_OVERHANG = 0.3;
const BAR_END = { length: 0.06, width: 0.07, thickness: 0.02 } as const;

/** A jaw's outline seen from above: wide at the body, tapering to a rounded tip. u runs along the jaw, v across. */
function jawShape(length: number): THREE.Shape {
  const back = JAW_WIDTH_BACK / 2;
  const tip = JAW_WIDTH_TIP / 2;
  const shape = new THREE.Shape();
  shape.moveTo(0, -back);
  shape.lineTo(length - tip, -tip);
  shape.absarc(length - tip, 0, tip, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(0, back);
  shape.lineTo(0, -back);
  return shape;
}

/** Shape (u, v) with extrusion w → scene (z = u, x = v, y = w). */
const SHAPE_TO_SCENE = new THREE.Matrix4().set(
  0, 1, 0, 0,
  0, 0, 1, 0,
  1, 0, 0, 0,
  0, 0, 0, 1,
);

export class AclandClamp {
  readonly root = new THREE.Group();
  private key = '';
  private readonly material = new THREE.MeshStandardMaterial({ color: CLAMP_COLOR, roughness: 0.45, metalness: 0.05 });
  private readonly barMaterial = new THREE.MeshStandardMaterial({ color: BAR_COLOR, roughness: 0.3, metalness: 0.85 });

  constructor() {
    this.root.name = 'acland-clamp';
  }

  /** Place the clamp for this vessel profile (its gap follows the clamp setting); hidden when not visible. */
  update(profile: MicroTargetProfile, visible: boolean) {
    this.root.visible = visible;
    const key = `${profile.id}:${profile.gap}:${endToSideRequested()}`;
    if (!visible || key === this.key) return;
    this.key = key;
    disposeChildren(this.root, new Set([this.material, this.barMaterial]));
    const radius = profile.outerRadius;
    const x = profile.gap / 2 + CLAMP_INSET;
    const backZ = -radius * BODY_DEPTH;
    const bodyDepth = radius * 0.9;
    const barZ = backZ - bodyDepth / 2;
    if (endToSideRequested()) {
      this.placeEndToSide(profile);
      return;
    }
    for (const side of [-1, 1]) {
      // Jaws closed onto the vessel, squeezing it flat (tissue/clampPinch.ts flattens the vessel to match).
      const head = this.head(radius, radius * endScale(side as -1 | 1, vesselMismatchRequested()) * CLAMP_PINCH);
      head.position.set(side * x, profile.centerY, 0);
      this.root.add(head);
    }
    const barLength = 2 * (x + BODY_WIDTH / 2 + BAR_OVERHANG);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(BAR_RADIUS, BAR_RADIUS, barLength, 16).rotateZ(Math.PI / 2), this.barMaterial);
    bar.name = 'clamp-bar';
    // Through the upper part of the bodies, so it shows above the vessel as in the real clamp.
    const barY = profile.centerY + radius + JAW_THICKNESS;
    bar.position.set(0, barY, barZ);
    bar.castShadow = true;
    this.root.add(bar);
    for (const side of [-1, 1]) {
      const end = new THREE.Mesh(new THREE.BoxGeometry(BAR_END.length, BAR_END.thickness, BAR_END.width), this.barMaterial);
      end.name = 'clamp-bar-end';
      end.position.set(side * (barLength / 2 + BAR_END.length / 2), barY, barZ);
      this.root.add(end);
    }
  }

  /** One spring clip: body behind the vessel and two jaws reaching forward (+z) over and under it, at `squeezed` from its axis. */
  private head(radius: number, squeezed: number) {
    const head = new THREE.Group();
    head.name = 'clamp-head';
    const backZ = -radius * BODY_DEPTH;
    const jawLength = radius * (BODY_DEPTH + JAW_REACH);
    const bodyDepth = radius * 0.9;
    for (const [name, y] of [['clamp-jaw-upper', squeezed], ['clamp-jaw-lower', -squeezed - JAW_THICKNESS]] as const) {
      const geometry = new THREE.ExtrudeGeometry(jawShape(jawLength), { depth: JAW_THICKNESS, bevelEnabled: false }).applyMatrix4(SHAPE_TO_SCENE);
      const jaw = new THREE.Mesh(geometry, this.material);
      jaw.name = name;
      jaw.position.set(0, y, backZ);
      jaw.castShadow = true;
      head.add(jaw);
    }
    // Body behind the vessel joining the jaws (the spring).
    const bodyHeight = 2 * (radius + JAW_THICKNESS) + BODY_RISE;
    const body = new THREE.Mesh(new THREE.BoxGeometry(BODY_WIDTH, bodyHeight, bodyDepth), this.material);
    body.name = 'clamp-body';
    body.position.set(0, BODY_RISE / 2, backZ - bodyDepth / 2);
    body.castShadow = true;
    head.add(body);
    return head;
  }

  /**
   * End-to-side (tissue/endToSide.ts): single clamps, no bar: one across the donor, and one across the recipient
   * on each side of the arteriotomy (the recipient runs along z, so those clips are turned to reach across it in −x).
   */
  private placeEndToSide(profile: MicroTargetProfile) {
    const donor = this.head(profile.outerRadius, profile.outerRadius * CLAMP_PINCH);
    donor.position.set(-(profile.gap / 2 + CLAMP_INSET), profile.centerY, 0);
    this.root.add(donor);
    const recipient = recipientOf(profile);
    const reach = profile.outerRadius * ARTERIOTOMY_LENGTH + RECIPIENT_CLAMP_MARGIN;
    for (const side of [-1, 1]) {
      // Resting on the recipient (its wall is not flattened, tissue/ArteryTissue.ts keeps it still).
      const clip = this.head(recipient.outerRadius, recipient.outerRadius);
      clip.name = 'recipient-clamp';
      clip.rotation.y = -Math.PI / 2;
      clip.position.set(recipient.x, recipient.centerY, side * reach);
      this.root.add(clip);
    }
  }
}
