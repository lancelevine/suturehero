import { acrossWound, distanceFromEdge, straightWound, type WoundGeometry } from './woundGeometry';
import { SKID_MESSAGE, skids } from './needleSkid';
import * as THREE from 'three';
import { TISSUE_LAYERS } from './anatomy';
import { PAD_HALF_BOX_WIDTH, PAD_HALF_LENGTH } from './padGeometry';
import { PULL_OUT_SECONDS, PULL_OUT_UNITS } from './needleEscape';
import { assistedAngle } from './passAssist';

/**
 * Free needle passes for the Sandbox (Stage B1, 2026-11-15): the needle can
 * enter the skin anywhere on the pad, at any angle. Once the tip is in, a
 * curved needle can only advance (or back out) along its own circle, so the
 * pose the holder wants is reduced to a rotation about the needle's arc
 * axis through its arc centre, both fixed at entry. The difference between
 * the wanted and the allowed pose is "forcing" (tissue trauma in reality).
 *
 * Needle geometry (src/suture/SutureModel.ts): an arc of radius `radius` in
 * the needle's local XZ plane around its local origin, swage at angle 0,
 * tip at `arc`. Advancing the tip is a rotation about local −Y.
 */

/** The skin surface (scene units) and the pad's extent. */
export const SKIN_SURFACE_Y = TISSUE_LAYERS.epidermis.top;
/** Central part of the pad (half of one half's width) where a resting needle lies on the skin. */
const PAD_HALF_X = PAD_HALF_BOX_WIDTH / 2;
const PAD_HALF_Z = PAD_HALF_LENGTH;
/** The wound runs along z at x = 0. */
export const WOUND_X = 0;
/** Forcing warning thresholds: rotation off the curve (degrees) and arc-centre displacement (scene units, ≈ 3 mm). */
export const FORCING_DEGREES = 15;
export const FORCING_UNITS = 0.11;
/**
 * Tearing (2026-11-15): forcing well past the warning (more than TEAR_DEGREES
 * off the curve, or the arc centre more than TEAR_UNITS ≈ 7 mm away) for
 * TEAR_SECONDS tears the needle out of the tissue. A brief flick does not.
 */
export const TEAR_DEGREES = 35;
export const TEAR_UNITS = 0.26;
export const TEAR_SECONDS = 0.4;
/** Tear limits per tissue (src/environments/SkinTypes.ts); the defaults are TEAR_*. */
export interface TearLimits {
  degrees: number;
  units: number;
  seconds: number;
}
export const DEFAULT_TEAR_LIMITS: TearLimits = { degrees: TEAR_DEGREES, units: TEAR_UNITS, seconds: TEAR_SECONDS };
/**
 * Tracking jitter (2026-11-15): forcing is low-passed with this time constant (s) so camera
 * noise on a held needle does not read as forcing or tear the tissue; twists smaller than
 * ANGLE_DEADBAND (rad, about 0.25 deg) are ignored while in tissue.
 */
export const FORCING_SMOOTHING_S = 0.12;
export const ANGLE_DEADBAND = 0.0045;
/** Where the needle driver usually grips the needle: this share of the arc from the swage. */
export const GRIP_ARC_SHARE = 0.3;
/** A skin tear (rent) runs this long at least / at most (scene units, about 1.4-5.4 mm). */
const RENT_MIN = 0.05;
const RENT_MAX = 0.2;
/** A needle entering within this distance (scene units, about 0.8 mm) of a rent finds no purchase. */
const RENT_CLEARANCE = 0.03;
/** Lifting the tip this far above the skin (scene units, ≈ 4 mm) clears a "no purchase" note. */
const REJECTION_CLEAR_HEIGHT = 0.15;
/**
 * Tip in the open wound (0.498): shown when the driver pushes the tip below the skin's level into the gape, where there
 * is no skin to enter (Lance's 12/19 9:09 AM recording: four such tries, no message).
 */
export const GAPE_MESSAGE = 'Tip in the open wound · there is no skin there · enter the skin beside the cut';
/** The tip must emerge this far (scene units, ≈ 1 mm) from the entry to count as an exit. */
const MIN_EXIT_DISTANCE = 0.037;

/** False with `?gapeExit=0` (see FreeNeedlePass.gapeExit). */
export function gapeExitRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? ''): boolean {
  return new URLSearchParams(search).get('gapeExit') !== '0';
}

export type PassLayer = 'epidermis' | 'dermis' | 'subcutaneous fat';

export interface FreePassRecord {
  entry: THREE.Vector3;
  exit: THREE.Vector3 | null;
  /** Deepest needle point below the skin surface (scene units). */
  depth: number;
  deepestLayer: PassLayer;
  /** Distance (scene units) from the wound edge at entry / exit (the edge moves with the wound gap). */
  entryEdge: number;
  exitEdge: number | null;
  /** How far the skin at the entry was raised above flat (scene units): positive when the edge was everted. */
  entryLift?: number;
  /** Needle path angle to the skin surface at entry (degrees; 90 = perpendicular). */
  entryAngleDeg: number;
  /** Entry and exit on opposite sides of the wound. */
  crossesWound: boolean;
  /** Buried stitch (`buriedStitch=1`): the needle went in through the wound wall from the open wound. */
  entryWall?: boolean;
  /** Buried stitch: the tip came out through the wound wall into the open wound (exit height is the tip's). */
  exitWall?: boolean;
  /** The needle was forced out of the tissue (torn) instead of completing the pass. */
  torn?: boolean;
  /** The thread was pulled so hard it cut through the tissue (cheese-wiring). */
  cutThrough?: boolean;
  /** Sequence number among passes and tears (for undo). */
  order?: number;
  /** The path through the tissue (Stage B2 thread): the needle's circle from the entry. */
  tract: FreeTract;
}

/**
 * A pass's path through the tissue: the needle's circle (centre, advancing
 * axis) starting at `start` (centre → tip at entry). A point `angle` along
 * it is `start` turned by `angle` about `axis`, plus `centre`.
 */
export interface FreeTract {
  centre: THREE.Vector3;
  axis: THREE.Vector3;
  start: THREE.Vector3;
  /** Angle along the tract where the tip came out, or null before it has. */
  exitAngle: number | null;
}

/** A tear in the skin left by a forced needle: a split from `from` to `to` on the surface. */
export interface SkinRent {
  from: THREE.Vector3;
  to: THREE.Vector3;
  /** Torn from a buried bite in the wound wall (wallBites): the split stays at the bite's depth, not on the skin. */
  wall?: boolean;
}

/** Distance from `p` to the segment a-b, horizontally (x, z). */
export function horizontalSegmentDistance(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const ax = b.x - a.x, az = b.z - a.z;
  const t = THREE.MathUtils.clamp(((p.x - a.x) * ax + (p.z - a.z) * az) / Math.max(1e-12, ax * ax + az * az), 0, 1);
  return Math.hypot(p.x - (a.x + ax * t), p.z - (a.z + az * t));
}

/** The point `angle` along a tract (world). */
export function tractPoint(tract: FreeTract, angle: number): THREE.Vector3 {
  return tract.start.clone().applyAxisAngle(tract.axis, angle).add(tract.centre);
}

export function layerAtDepth(depth: number): PassLayer {
  const y = SKIN_SURFACE_Y - depth;
  return y >= TISSUE_LAYERS.dermis.top ? 'epidermis' : y >= TISSUE_LAYERS.dermis.bottom ? 'dermis' : 'subcutaneous fat';
}

/** A wall bite starts at least this far below the skin (scene units, ≈ 0.5 mm), so a skin entry is never taken for one. */
const WALL_MIN_DEPTH = 0.02;
/** Over the skin pad (the default free-pass tissue area). */
export const padArea = (p: THREE.Vector3) => Math.abs(p.x) <= PAD_HALF_X && Math.abs(p.z) <= PAD_HALF_Z;

interface Engagement {
  centre: THREE.Vector3;
  /** World axis whose positive rotation advances the tip. */
  axis: THREE.Vector3;
  baseQuaternion: THREE.Quaternion;
  basePosition: THREE.Vector3;
  angle: number;
  /** Advance angle at which the tip came out, or null before it has. */
  exitAngle: number | null;
  record: FreePassRecord;
}

export class FreeNeedlePass {
  private engagement: Engagement | null = null;
  private previousTip: THREE.Vector3 | null = null;
  /** Completed passes (tip in and out), oldest first. */
  readonly passes: FreePassRecord[] = [];
  /** Passes that tore out (forced off the curve), oldest first. */
  readonly torn: FreePassRecord[] = [];
  /** How long the needle has been forced hard (s). */
  private tearTime = 0;
  /** Counter for FreePassRecord.order. */
  private order = 0;
  /** Skin tears left by torn passes, oldest first. */
  readonly rents: SkinRent[] = [];
  /** Why the last attempted entry found no purchase (torn skin), or null. */
  rejection: string | null = null;
  /** Times the tip skidded off the skin (too flat an entry). */
  skidCount = 0;
  /**
   * The skin surface height at (x, z), or null where there is no skin (the open wound gap).
   * Set by the session from the live tissue (edge eversion, stitch closure); flat by default.
   */
  surfaceAt: (x: number, z: number) => number | null = () => SKIN_SURFACE_Y;
  /** Where surfaceAt applies (the pad by default; the vessel in free vessel passes, 0.548). */
  withinTissueArea: (p: THREE.Vector3) => boolean = padArea;
  /** Note for a tip in the open wound gap; null turns that check off (free vessel passes, where the gap is empty space). */
  gapeMessage: string | null = GAPE_MESSAGE;
  /** Half the wound gap at z (scene units), for distances from the wound edge. */
  halfGapAt: (z: number) => number = () => 0;
  /** A generated wound's geometry (tissue/woundGeometry.ts); null for the standard straight wound at x = 0. */
  woundAt: WoundGeometry | null = null;
  /** The wound's local frame at (x, z): the generated wound's, or the straight wound's. */
  private frameAt(x: number, z: number) {
    return (this.woundAt ?? straightWound(this.halfGapAt))(x, z);
  }
  /** Tear limits for the current tissue. */
  tearLimits: TearLimits = DEFAULT_TEAR_LIMITS;
  /** Whether sustained forcing tears the needle out (tissue/tearingSwitch.ts; the practice page sets it, off by default since 0.484). */
  tearing = true;
  /** Advance by the hand's grip position along the curve as well as by its turn (0.487; `?needleAdvance=rotation` turns it off). */
  advanceFromGrip = true;
  /** Either reading can back the needle out, and a sustained pull removes it when tearing is off (tissue/needleEscape.ts). */
  escape = false;
  /** Assisted mode: forward progress along the curve is amplified (tissue/passAssist.ts). */
  assist = false;
  /** The hand's own angle along the curve this frame (assist measures forcing against it). */
  private handAngle: number | null = null;
  /** Last twist and grip readings along the curve, and the movement not yet past the deadband (escape/assist). */
  private lastTwist: number | null = null;
  private lastGrip: number | null = null;
  private pendingStep = 0;
  private pullOutTime = 0;
  /**
   * A tip that rises out through the open wound (above the skin's level over the gape) counts as out: one half of a
   * two-bite stitch (0.498). Before, only skin counted, so the needle stayed locked with its eye at the entry
   * (Lance's 12/19 9:09 AM recording: stuck 11 s). `?gapeExit=0` restores the old behaviour.
   */
  gapeExit = gapeExitRequested();
  /** Buried stitch switch (`buriedStitch=1`): passes may start and end at the wound wall, below the skin. */
  wallBites = false;
  /** Raw (unsmoothed) forcing this frame. */
  rawForcing = { degrees: 0, units: 0 };
  /** Completed passes before this index no longer carry the thread (Reset needle). */
  private threadStart = 0;
  /** How far the holder is forcing the needle off its curve this frame. */
  forcing = { degrees: 0, units: 0 };

  constructor(private readonly radius: number, private readonly arc: number) {}

  get inTissue() {
    return this.engagement !== null;
  }

  /** The pass in progress, or null. */
  get current(): FreePassRecord | null {
    return this.engagement?.record ?? null;
  }

  /**
   * Where the needle's eye is along the current pass's tract (the thread
   * trails behind it): tip angle minus the needle's arc; negative while the
   * eye is still outside the entry. Null when no pass is in progress.
   */
  get eyeAngle(): number | null {
    return this.engagement ? this.engagement.angle - this.arc : null;
  }

  get forcingWarning() {
    return this.inTissue && (this.forcing.degrees > FORCING_DEGREES || this.forcing.units > FORCING_UNITS);
  }

  /** Skin height under `p`, or null in the wound gap / off the pad (public for the aim marker, src/scene/aimMarker.ts). */
  skinBelow(p: THREE.Vector3): number | null {
    return this.surface(p);
  }

  /** Skin height under `p`, or null in the wound gap / off the pad. */
  private surface(p: THREE.Vector3): number | null {
    return this.withinTissueArea(p) ? this.surfaceAt(p.x, p.z) : null;
  }

  /** Needle tip (world) for a needle root pose. */
  private tip(position: THREE.Vector3, quaternion: THREE.Quaternion) {
    return new THREE.Vector3(Math.cos(this.arc) * this.radius, 0, Math.sin(this.arc) * this.radius).applyQuaternion(quaternion).add(position);
  }

  /**
   * One frame. `wanted` is the needle pose the holder would give it (null if
   * nobody holds it); `driverHolds` whether the needle driver holds it.
   * Returns the pose to give the needle (unchanged when not in tissue).
   */
  update(wanted: { position: THREE.Vector3; quaternion: THREE.Quaternion }, held: boolean, driverHolds: boolean, dt = 1 / 60): { position: THREE.Vector3; quaternion: THREE.Quaternion } {
    const e = this.engagement;
    if (!e) {
      this.tearTime = 0;
      const tip = this.tip(wanted.position, wanted.quaternion);
      const previous = this.previousTip;
      this.previousTip = tip.clone();
      this.forcing = { degrees: 0, units: 0 };
      this.rawForcing = { degrees: 0, units: 0 };
      const surfaceBelow = this.surface(tip);
      const surfaceAbove = previous ? this.surface(previous) ?? surfaceBelow : null;
      // The "no purchase" note lasts until the needle is lifted clear of the skin.
      if (surfaceBelow === null || tip.y > surfaceBelow + REJECTION_CLEAR_HEIGHT) this.rejection = null;
      if (driverHolds && !this.wallBites && this.gapeMessage !== null && this.inOpenWound(tip)) this.rejection = this.gapeMessage;
      if (driverHolds && previous && surfaceBelow !== null && surfaceAbove !== null && previous.y >= surfaceAbove && tip.y < surfaceBelow) {
        if (this.rents.some((rent) => !rent.wall && horizontalSegmentDistance(tip, rent.from, rent.to) < RENT_CLEARANCE)) this.rejection = 'torn skin holds no stitch';
        else {
          this.rejection = null;
          this.engage(wanted, previous, tip, surfaceAbove, surfaceBelow);
        }
      } else if (this.wallBites && driverHolds && previous && surfaceBelow !== null && tip.y < surfaceBelow - WALL_MIN_DEPTH && this.inOpenWound(previous)) {
        this.engageWall(wanted, tip, surfaceBelow);
      }
      return wanted;
    }
    if (held) {
      // The wanted pose as a rotation about the fixed arc axis, relative to entry.
      const delta = wanted.quaternion.clone().multiply(e.baseQuaternion.clone().invert()).normalize();
      if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
      const wrapped = 2 * Math.atan2(delta.x * e.axis.x + delta.y * e.axis.y + delta.z * e.axis.z, delta.w);
      // Before the tip exits, the swage stops at the entry; after, the needle can travel until the swage leaves the exit.
      const limit = e.exitAngle === null ? this.arc : e.exitAngle + this.arc;
      const clampAngle = (angle: number) => Math.min(Math.max(angle, -0.05), limit + 0.05);
      if (this.escape || this.assist) {
        // Follow each reading's change this frame (tissue/needleEscape.ts, passAssist.ts): the twist and the
        // grip position along the curve each move the needle, the one that moved more wins, in either
        // direction. A lagging reading no longer holds the needle back or drags it back.
        const lastTwist = this.lastTwist ?? e.angle;
        const twist = wrapped + 2 * Math.PI * Math.round((lastTwist - wrapped) / (2 * Math.PI));
        const lastGrip = this.lastGrip ?? e.angle;
        const grip = this.advanceFromGrip ? this.gripAngle(e, wanted, lastGrip) : null;
        const twistStep = twist - lastTwist;
        const gripStep = grip === null ? 0 : grip - lastGrip;
        this.lastTwist = twist;
        this.lastGrip = grip;
        // Tracking jitter: steps accumulate until they pass the deadband, so slow movement still counts.
        this.pendingStep += Math.abs(gripStep) > Math.abs(twistStep) ? gripStep : twistStep;
        if (Math.abs(this.pendingStep) >= ANGLE_DEADBAND) {
          const step = this.pendingStep;
          this.pendingStep = 0;
          this.handAngle = clampAngle((this.handAngle ?? e.angle) + step);
          e.angle = clampAngle(this.assist ? assistedAngle(e.angle, 0, step) : e.angle + step);
        }
      } else {
        // A complete pass turns past 180°: take the equivalent angle nearest the previous one.
        const unwrapped = wrapped + 2 * Math.PI * Math.round((e.angle - wrapped) / (2 * Math.PI));
        // Ignore tracking jitter: tiny twists keep the needle where it is.
        const twist = Math.abs(unwrapped - e.angle) < ANGLE_DEADBAND ? e.angle : unwrapped;
        // Also read how far along the curve the hand has carried the grip (0.487); the needle goes as far as either reading says.
        const fromGrip = this.advanceFromGrip ? this.gripAngle(e, wanted, e.angle) : null;
        const gripAngle = fromGrip !== null && Math.abs(fromGrip - e.angle) >= ANGLE_DEADBAND ? fromGrip : e.angle;
        e.angle = fromGrip === null ? clampAngle(twist) : clampAngle(Math.max(twist, gripAngle));
      }
    }
    const pose = this.poseAt(e, e.angle);
    const forcingPose = held && this.assist && this.handAngle !== null ? this.poseAt(e, this.handAngle) : pose;
    this.rawForcing = held ? { degrees: THREE.MathUtils.radToDeg(wanted.quaternion.angleTo(forcingPose.quaternion)), units: wanted.position.distanceTo(forcingPose.position) } : { degrees: 0, units: 0 };
    // Low-pass the forcing so tracking noise does not count; a sustained push still does.
    const blend = 1 - Math.exp(-Math.max(0, dt) / FORCING_SMOOTHING_S);
    this.forcing = {
      degrees: this.forcing.degrees + (this.rawForcing.degrees - this.forcing.degrees) * blend,
      units: this.forcing.units + (this.rawForcing.units - this.forcing.units) * blend,
    };
    // Sustained hard forcing tears the needle out: the pass ends, the skin splits, and the needle follows the hand again.
    const limits = this.tearLimits;
    const hard = this.forcing.degrees > limits.degrees || this.forcing.units > limits.units;
    this.tearTime = hard && this.tearing ? this.tearTime + Math.max(0, dt) : 0;
    // Tearing off: a sustained hard pull away from the curve backs the needle out cleanly instead.
    const pulling = held && this.escape && !this.tearing && this.rawForcing.units > PULL_OUT_UNITS;
    this.pullOutTime = pulling ? this.pullOutTime + Math.max(0, dt) : 0;
    if (this.pullOutTime >= PULL_OUT_SECONDS) {
      this.pullOutTime = 0;
      this.backOuts++;
      this.engagement = null;
      this.previousTip = this.tip(wanted.position, wanted.quaternion);
      this.forcing = { degrees: 0, units: 0 };
      return wanted;
    }
    if (this.tearTime >= limits.seconds) {
      e.record.torn = true;
      this.torn.push(e.record);
      this.rents.push(this.rentFor(e, wanted.position.clone().sub(pose.position)));
      this.engagement = null;
      this.previousTip = this.tip(wanted.position, wanted.quaternion);
      this.tearTime = 0;
      this.forcing = { degrees: 0, units: 0 };
      return wanted;
    }
    this.observe(e, pose);
    if (e.angle < 0) {
      // Backed fully out: the pass is abandoned.
      this.backOuts++;
      this.engagement = null;
      this.previousTip = this.tip(pose.position, pose.quaternion);
    } else if (e.exitAngle !== null && e.angle >= e.exitAngle + this.arc) {
      // The swage has left the exit: the pass is complete and the needle is free again.
      this.finish(e);
    }
    return pose;
  }

  /** The split a torn pass leaves: from the entry along the forced direction (horizontal), longer the harder it was forced. */
  private rentFor(e: Engagement, push: THREE.Vector3): SkinRent {
    const from = e.record.entry.clone();
    const direction = new THREE.Vector3(push.x, 0, push.z);
    if (direction.lengthSq() < 1e-10) direction.set(e.axis.z, 0, -e.axis.x);
    if (direction.lengthSq() < 1e-10) direction.set(1, 0, 0);
    direction.normalize();
    const length = THREE.MathUtils.clamp(RENT_MIN + this.forcing.units * 0.5, RENT_MIN, RENT_MAX);
    const to = from.clone().addScaledVector(direction, length);
    if (e.record.entryWall) return { from, to, wall: true };
    to.y = this.surface(to) ?? from.y;
    return { from, to };
  }

  /** The arc angle whose grip point is nearest the hand's grip point (unwrapped near `near`), radians. */
  private gripAngle(e: Engagement, wanted: { position: THREE.Vector3; quaternion: THREE.Quaternion }, near: number): number | null {
    const gripLocal = new THREE.Vector3(Math.cos(this.arc * GRIP_ARC_SHARE) * this.radius, 0, Math.sin(this.arc * GRIP_ARC_SHARE) * this.radius);
    const atEntry = this.poseAt(e, 0);
    const from = gripLocal.clone().applyQuaternion(atEntry.quaternion).add(atEntry.position).sub(e.centre);
    const to = gripLocal.clone().applyQuaternion(wanted.quaternion).add(wanted.position).sub(e.centre);
    from.addScaledVector(e.axis, -from.dot(e.axis));
    to.addScaledVector(e.axis, -to.dot(e.axis));
    if (from.lengthSq() < 1e-12 || to.lengthSq() < 1e-12) return null;
    const wrapped = Math.atan2(from.clone().cross(to).dot(e.axis), from.dot(to));
    return wrapped + 2 * Math.PI * Math.round((near - wrapped) / (2 * Math.PI));
  }

  /** Needle pose after advancing `angle` along the curve from the entry pose. */
  private poseAt(e: Engagement, angle: number) {
    const turn = new THREE.Quaternion().setFromAxisAngle(e.axis, angle);
    const position = e.basePosition.clone().sub(e.centre).applyQuaternion(turn).add(e.centre);
    return { position, quaternion: turn.multiply(e.baseQuaternion).normalize() };
  }

  private engage(wanted: { position: THREE.Vector3; quaternion: THREE.Quaternion }, above: THREE.Vector3, below: THREE.Vector3, surfaceAbove: number, surfaceBelow: number) {
    // Where the tip path crosses the (locally linear) surface between the two frames.
    const t = THREE.MathUtils.clamp((above.y - surfaceAbove) / Math.max(1e-9, above.y - surfaceAbove - (below.y - surfaceBelow)), 0, 1);
    const entry = above.clone().lerp(below, t);
    entry.y = THREE.MathUtils.lerp(surfaceAbove, surfaceBelow, t);
    const depth = Math.max(0, surfaceBelow - below.y);
    // Angle of the needle path to the local surface (normal from the surface slope).
    const h = 0.01;
    const sx = (this.surfaceAt(entry.x + h, entry.z) ?? entry.y) - (this.surfaceAt(entry.x - h, entry.z) ?? entry.y);
    const sz = (this.surfaceAt(entry.x, entry.z + h) ?? entry.y) - (this.surfaceAt(entry.x, entry.z - h) ?? entry.y);
    const normal = new THREE.Vector3(-sx / (2 * h), 1, -sz / (2 * h)).normalize();
    // The path direction is the tip's tangent on the needle circle (frame-to-frame motion is too noisy).
    const circleAxis = new THREE.Vector3(0, -1, 0).applyQuaternion(wanted.quaternion).normalize();
    const tangent = new THREE.Vector3().crossVectors(circleAxis, below.clone().sub(wanted.position)).normalize();
    if (tangent.dot(below.clone().sub(above)) < 0) tangent.negate();
    const entryAngleDeg = THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(-tangent.dot(normal), -1, 1)));
    // Needles that skid (tissue/needleSkid.ts): too flat a tip slides over the skin instead of biting.
    if (skids(entryAngleDeg)) {
      this.rejection = SKID_MESSAGE;
      this.skidCount++;
      return;
    }
    this.order++;
    this.handAngle = null;
    this.lastTwist = null;
    this.lastGrip = null;
    this.pendingStep = 0;
    this.engagement = {
      centre: wanted.position.clone(),
      axis: new THREE.Vector3(0, -1, 0).applyQuaternion(wanted.quaternion).normalize(),
      baseQuaternion: wanted.quaternion.clone(),
      basePosition: wanted.position.clone(),
      angle: 0,
      exitAngle: null,
      record: { entry, exit: null, depth, deepestLayer: layerAtDepth(depth), crossesWound: false, order: this.order,
        entryEdge: distanceFromEdge(this.frameAt(entry.x, entry.z)), exitEdge: null, entryAngleDeg, entryLift: entry.y - SKIN_SURFACE_Y,
        tract: { centre: wanted.position.clone(), axis: new THREE.Vector3(0, -1, 0).applyQuaternion(wanted.quaternion).normalize(), start: below.clone().sub(wanted.position), exitAngle: null } },
    };
  }

  /** In the open wound: over the pad, in the gap (no skin above) and below the skin's level beside it. */
  private inOpenWound(p: THREE.Vector3) {
    return this.overGape(p) && p.y < SKIN_SURFACE_Y;
  }

  /** Over the open wound: over the pad where there is no skin (the gape). */
  private overGape(p: THREE.Vector3) {
    return this.withinTissueArea(p) && this.surface(p) === null;
  }

  /** Buried bite: the tip pushed from the open wound into its wall, below the skin. */
  private engageWall(wanted: { position: THREE.Vector3; quaternion: THREE.Quaternion }, tip: THREE.Vector3, surfaceAbove: number) {
    this.order++;
    const axis = new THREE.Vector3(0, -1, 0).applyQuaternion(wanted.quaternion).normalize();
    this.handAngle = null;
    this.lastTwist = null;
    this.lastGrip = null;
    this.pendingStep = 0;
    this.engagement = {
      centre: wanted.position.clone(),
      axis,
      baseQuaternion: wanted.quaternion.clone(),
      basePosition: wanted.position.clone(),
      angle: 0,
      exitAngle: null,
      record: { entry: tip.clone(), exit: null, depth: surfaceAbove - tip.y, deepestLayer: layerAtDepth(surfaceAbove - tip.y), crossesWound: false, order: this.order,
        entryEdge: 0, exitEdge: null, entryAngleDeg: 90, entryLift: 0, entryWall: true,
        tract: { centre: wanted.position.clone(), axis: axis.clone(), start: tip.clone().sub(wanted.position), exitAngle: null } },
    };
  }

  /** Deepest point and exit from the current pose. */
  private observe(e: Engagement, pose: { position: THREE.Vector3; quaternion: THREE.Quaternion }) {
    const r = e.record;
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * this.arc;
      const p = new THREE.Vector3(Math.cos(a) * this.radius, 0, Math.sin(a) * this.radius).applyQuaternion(pose.quaternion).add(pose.position);
      const top = this.surface(p);
      if (top !== null && p.y < top) r.depth = Math.max(r.depth, top - p.y);
    }
    r.deepestLayer = layerAtDepth(r.depth);
    const tip = this.tip(pose.position, pose.quaternion);
    const tipSurface = this.surface(tip);
    if (!r.exit && tipSurface !== null && tip.y >= tipSurface && tip.distanceTo(r.entry) > MIN_EXIT_DISTANCE) {
      r.exit = tip.clone();
      r.exit.y = tipSurface;
      const exitFrame = this.frameAt(r.exit.x, r.exit.z);
      r.exitEdge = distanceFromEdge(exitFrame);
      r.crossesWound = this.woundAt ? acrossWound(this.frameAt(r.entry.x, r.entry.z), exitFrame) : Math.sign(r.entry.x - WOUND_X) !== Math.sign(r.exit.x - WOUND_X);
      e.exitAngle = e.angle;
      r.tract.exitAngle = e.angle;
    } else if (!r.exit && this.gapeExit && !r.entryWall && this.overGape(tip) && tip.y >= SKIN_SURFACE_Y && tip.distanceTo(r.entry) > MIN_EXIT_DISTANCE) {
      // Out through the open wound (0.498): the tip came out of the wound wall and up through the gape.
      r.exit = tip.clone();
      r.exit.y = SKIN_SURFACE_Y;
      r.exitWall = true;
      r.exitEdge = 0;
      r.crossesWound = false;
      e.exitAngle = e.angle;
      r.tract.exitAngle = e.angle;
    } else if (!r.exit && r.entryWall && this.inOpenWound(tip) && tip.distanceTo(r.entry) > MIN_EXIT_DISTANCE) {
      // Buried bite: back out through the wound wall into the open wound.
      r.exit = tip.clone();
      r.exitWall = true;
      r.exitEdge = 0;
      r.crossesWound = false;
      e.exitAngle = e.angle;
      r.tract.exitAngle = e.angle;
    }
  }

  private finish(e: Engagement) {
    if (e.record.exit) this.passes.push(e.record);
    this.engagement = null;
    this.previousTip = null;
  }

  /**
   * The passes the thread runs through, newest first (src/suture/FreeThreadGuide.ts):
   * the pass in progress with its eye position, then completed passes (eye through).
   */
  threadedPasses(): Array<{ tract: FreeTract; eyeAngle: number }> {
    const chain: Array<{ tract: FreeTract; eyeAngle: number }> = [];
    if (this.engagement) chain.push({ tract: this.engagement.record.tract, eyeAngle: this.engagement.angle - this.arc });
    for (let i = this.passes.length - 1; i >= this.threadStart; i--) chain.push({ tract: this.passes[i].tract, eyeAngle: Infinity });
    return chain;
  }

  /**
   * Thread cut-through (2026-11-15): the newest threaded completed pass tears out
   * through the skin toward the wound (a rent from its exit to the wound edge) and no
   * longer holds the thread. Returns the pass, or null if there is none.
   */
  cutThrough(): FreePassRecord | null {
    if (this.passes.length <= this.threadStart) return null;
    const record = this.passes.pop()!;
    if (!record.exit) return null;
    record.torn = true;
    record.cutThrough = true;
    this.torn.push(record);
    const from = record.exit.clone();
    // The rent runs from the exit straight to the nearest wound edge.
    const frame = this.frameAt(from.x, from.z);
    const away = new THREE.Vector3(from.x - frame.point[0], 0, from.z - frame.point[1]);
    if (away.lengthSq() < 1e-12) away.set(1, 0, 0);
    away.normalize();
    const to = new THREE.Vector3(frame.point[0], from.y, frame.point[1]).addScaledVector(away, frame.halfGap);
    if (from.distanceTo(to) < RENT_MIN) to.copy(from).addScaledVector(away, -RENT_MIN);
    this.rents.push({ from, to });
    return record;
  }

  /** Takes the thread out of every completed pass (they keep their marks and feedback). */
  unthreadAll() {
    this.threadStart = this.passes.length;
  }

  /** Cancels the pass in progress (e.g. the needle was reset), keeping completed ones. */
  abortCurrent() {
    if (this.engagement) this.backOuts++;
    this.engagement = null;
    this.previousTip = null;
    this.forcing = { degrees: 0, units: 0 };
  }

  /**
   * Undo (2026-11-15): takes back the most recent pass, torn or completed (its marks,
   * thread and skin tear), or cancels a pass in progress. Returns whether anything was undone.
   */
  undoLast(): boolean {
    if (this.engagement) {
      this.abortCurrent();
      return true;
    }
    const lastPass = this.passes.length > this.threadStart ? this.passes[this.passes.length - 1] : undefined;
    const lastTorn = this.torn[this.torn.length - 1];
    if (!lastPass && !lastTorn) return false;
    if (lastTorn && (!lastPass || (lastTorn.order ?? 0) > (lastPass.order ?? 0))) {
      this.torn.pop();
      this.rents.pop();
    } else {
      const undone = this.passes.pop()!;
      this.undonePasses++;
      // Needle holes that last (tissue/punctureHoles.ts): the punctures stay after an undo.
      // Buried bites (entryWall/exitWall) go in and out through the wound wall: no hole in the skin there.
      if (!undone.entryWall) this.undoneHoles.push(undone.entry.clone());
      if (undone.exit && !undone.exitWall) this.undoneHoles.push(undone.exit.clone());
    }
    return true;
  }

  /** Punctures left so far: every pass's entry and exit, torn and undone ones included. */
  readonly undoneHoles: THREE.Vector3[] = [];
  /** Bites backed out or cancelled before completing (first-pass rate). */
  backOuts = 0;
  /** Completed passes taken back with Undo (first-pass rate). */
  undonePasses = 0;
  holes(): THREE.Vector3[] {
    const holes = [...this.undoneHoles];
    for (const record of [...this.passes, ...this.torn]) {
      if (!record.entryWall) holes.push(record.entry);
      if (record.exit && !record.exitWall) holes.push(record.exit);
    }
    return holes;
  }

  /** Ends any pass in progress and forgets completed ones. */
  reset() {
    this.undoneHoles.length = 0;
    this.backOuts = 0;
    this.undonePasses = 0;
    this.engagement = null;
    this.previousTip = null;
    this.passes.length = 0;
    this.torn.length = 0;
    this.rents.length = 0;
    this.rejection = null;
    this.tearTime = 0;
    this.order = 0;
    this.threadStart = 0;
    this.forcing = { degrees: 0, units: 0 };
  }
}
