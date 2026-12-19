/**
 * 3D practice-scene state in Tracking Lab recordings (build 0.491, Lance: "Can we make it so tracking
 * lab tracks the 3d scene?"). Before, a recording held only the camera images and tracking, so the
 * suture's behaviour could not be reviewed from it.
 *
 * The practice page registers a source (src/ui/sceneRecordingSource.ts); while recording, each camera-1
 * frame's diagnostics get a `scene` snapshot: instrument poses and jaw opening, who holds the needle,
 * the needle pose, the thread (every other point), knot strands while tying, pass counts and the
 * on-screen instruction. A small screenshot of the 3D view is added every SCENE_IMAGE_INTERVAL_MS.
 * The standalone tracking page has no source, so its recordings have no scene.
 */

/** A small screenshot of the 3D view is taken this often while recording (ms). */
export const SCENE_IMAGE_INTERVAL_MS = 500;
/** Decimal places kept for scene coordinates (practice units, 1 unit ≈ 28 mm, so 0.0001 ≈ 3 µm). */
export const SCENE_DECIMALS = 4;

export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

export interface SceneState {
  environment: string;
  /** Instrument id holding the needle, or null. */
  needleHolder: string | null;
  needle: { position: Vec3; quaternion: Quat };
  instruments: { id: string; kind: string; openness: number; position: Vec3; quaternion: Quat }[];
  /** Needle thread points (every other point, swage to free end). */
  thread: Vec3[];
  /** Knot strands while free tying (every other point), else empty. */
  knotStrands: Vec3[][];
  passes: number;
  /** Each pass's skin entry and exit (null until the tip comes out), build 0.493. */
  passPoints?: { entry: Vec3; exit: Vec3 | null }[];
  inTissue: boolean;
  /** Why the last pass was refused, if it was. */
  rejection: string | null;
  instruction: string;
  /**
   * The wound on screen (build 0.513): its shape and seed, or hand-designed case, and the wound model, so a
   * generated wound can be rebuilt when reviewing a recording (woundShape=…&woundSeed=…).
   */
  wound?: { kind: string; seed: number | null; model: string; caseId?: string };
  /** The page's address settings (location.search) while recording, build 0.513. */
  search?: string;
}

export interface SceneSnapshot extends SceneState {
  at: number;
  /** JPEG data URL of the 3D view, about every SCENE_IMAGE_INTERVAL_MS. */
  image?: string;
}

export interface SceneSource {
  state(): SceneState | null;
  /** Resolves with a JPEG data URL of the 3D view after its next render, or null. */
  image(): Promise<string | null>;
}

const SOURCE_KEY = Symbol.for('suturehero.sceneRecordingSource');
type Holder = { [SOURCE_KEY]?: SceneSource };

/** Called by the practice page. Tracking runs in the same window, so a global registration reaches it. */
export function provideSceneSource(source: SceneSource | null) {
  (globalThis as Holder)[SOURCE_KEY] = source ?? undefined;
}

export function sceneSource(): SceneSource | undefined {
  return (globalThis as Holder)[SOURCE_KEY];
}

/** Round to SCENE_DECIMALS to keep recordings small. */
export function rounded<T extends number[]>(values: T): T {
  const scale = 10 ** SCENE_DECIMALS;
  return values.map((value) => Math.round(value * scale) / scale) as T;
}

/** One recording's scene snapshots: state every call, a screenshot every interval. */
export class SceneRecorder {
  private lastImageRequest = -Infinity;
  private pendingImage: string | null = null;

  constructor(private readonly source: SceneSource | undefined = sceneSource(), private readonly imageIntervalMs = SCENE_IMAGE_INTERVAL_MS) {}

  snapshot(now: number): SceneSnapshot | undefined {
    if (!this.source) return undefined;
    let state: SceneState | null;
    try {
      state = this.source.state();
    } catch {
      return undefined;
    }
    if (!state) return undefined;
    if (now - this.lastImageRequest >= this.imageIntervalMs) {
      this.lastImageRequest = now;
      void this.source.image().then((image) => { if (image) this.pendingImage = image; }, () => {});
    }
    const snapshot: SceneSnapshot = { ...state, at: now };
    if (this.pendingImage) {
      snapshot.image = this.pendingImage;
      this.pendingImage = null;
    }
    return snapshot;
  }
}

/** Camera-1 recording diagnostics with this moment's scene snapshot added (other cameras unchanged). */
export function withScene<D extends object>(diagnostics: D, camera: number, scene: SceneRecorder, now = performance.now()): D & { scene?: SceneSnapshot } {
  if (camera !== 0) return diagnostics;
  const snapshot = scene.snapshot(now);
  return snapshot ? { ...diagnostics, scene: snapshot } : diagnostics;
}
