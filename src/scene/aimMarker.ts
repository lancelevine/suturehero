/**
 * Needle aim marker (2026-12-21, build 0.546). Judging how high the needle tip is above the skin
 * on a flat screen took a lot of hovering before each bite (Lance: "a lot of movement and
 * positioning to try and place a stitch"). While the needle driver holds the needle with its tip
 * within SHOW_HEIGHT above the skin, a ring on the skin marks the point directly below the tip,
 * with a thin line up to the tip. The ring is green when the tip points down at least
 * GOOD_ANGLE_DEG (the angle the pass feedback calls near perpendicular), amber when flatter.
 * Visual aid only; it changes no physics or score. `?aimMarker=0` hides it.
 */
import * as THREE from 'three';
import { ENTRY_ANGLE_TOLERANCE_DEG } from '../tissue/freePassFeedback';

/** Show the marker while the tip is at most this high above the skin (scene units; ≈ 15 mm). */
export const SHOW_HEIGHT = 15 / 27;
/** Tip direction at least this steep (degrees below horizontal) reads as a good entry. */
export const GOOD_ANGLE_DEG = 90 - ENTRY_ANGLE_TOLERANCE_DEG;
const GOOD_COLOR = 0x3ccf7a;
const FLAT_COLOR = 0xf0a63a;
/** Ring radius (scene units; ≈ 3 mm) and height above the skin to avoid z-fighting. */
const RING_RADIUS = 3 / 27;
const LIFT = 0.002;

export interface AimState {
  visible: boolean;
  /** Point on the skin below the tip. */
  point: THREE.Vector3;
  height: number;
  /** Tip direction below horizontal (degrees; 90 = straight down). */
  angleDeg: number;
  good: boolean;
}

export function aimMarkerEnabled(search: string = typeof location === 'undefined' ? '' : location.search): boolean {
  return new URLSearchParams(search).get('aimMarker') !== '0';
}

/** Where and how to draw the marker for a tip position and direction, the skin height below it (null off the skin) and whether the driver holds the needle outside the tissue. */
export function aimState(tip: THREE.Vector3, tangent: THREE.Vector3, surfaceY: number | null, heldAbove: boolean): AimState {
  const height = surfaceY === null ? Infinity : tip.y - surfaceY;
  const direction = tangent.clone().normalize();
  const angleDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(-direction.y, -1, 1)));
  const visible = heldAbove && surfaceY !== null && height >= 0 && height <= SHOW_HEIGHT;
  return { visible, point: new THREE.Vector3(tip.x, surfaceY ?? tip.y, tip.z), height, angleDeg, good: angleDeg >= GOOD_ANGLE_DEG };
}

export class AimMarker {
  readonly root = new THREE.Group();
  private readonly ringMaterial = new THREE.MeshBasicMaterial({ color: GOOD_COLOR, transparent: true, opacity: 0.85, depthWrite: false });
  private readonly lineMaterial = new THREE.LineBasicMaterial({ color: GOOD_COLOR, transparent: true, opacity: 0.6 });
  private readonly ring = new THREE.Mesh(new THREE.RingGeometry(RING_RADIUS * 0.6, RING_RADIUS, 32), this.ringMaterial);
  private readonly line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), this.lineMaterial);

  constructor(private readonly enabled = aimMarkerEnabled()) {
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.renderOrder = 5;
    this.root.add(this.ring, this.line);
    this.root.visible = false;
    this.root.name = 'aim-marker';
  }

  update(state: AimState, tip: THREE.Vector3) {
    this.root.visible = this.enabled && state.visible;
    if (!this.root.visible) return;
    const color = state.good ? GOOD_COLOR : FLAT_COLOR;
    this.ringMaterial.color.setHex(color);
    this.lineMaterial.color.setHex(color);
    this.ring.position.copy(state.point).setY(state.point.y + LIFT);
    const positions = this.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    positions.setXYZ(0, state.point.x, state.point.y + LIFT, state.point.z);
    positions.setXYZ(1, tip.x, tip.y, tip.z);
    positions.needsUpdate = true;
    this.line.geometry.computeBoundingSphere();
  }
}
