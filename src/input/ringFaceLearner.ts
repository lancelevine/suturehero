import type { MarkerObservation } from './arucoTracking';
import { trackerGeometry, type TrackerType } from './prismPose';
import { correctionFromPoses, nominalCorners, type RingFaceCorrections } from './ringFaceCorrections';
import type { StereoCalibration } from './stereoGeometry';
import { fitStereoRigPose, STRICT } from './stereoRigPose';

type Size = { width: number; height: number };

/** The fit without the marker must be at least this good (RMS px) to teach its position. */
export const LEARN_BODY_FIT_PX = 2;
/** ...and the marker's own fit (nominal corners) at least this good (RMS px). */
export const LEARN_FACE_FIT_PX = 2;

/**
 * One learning step for one instrument's ring (see ringFaceCorrections.ts): for each marker seen in
 * this camera pair, fit the body from the other markers (both cameras must still see one), fit it
 * from that marker alone with its nominal corners, and add the difference as a sample. Returns
 * the marker IDs that got a sample.
 */
export function learnRingFaces(
  store: RingFaceCorrections,
  cal: StereoCalibration,
  first: MarkerObservation[],
  second: MarkerObservation[],
  size1: Size,
  size2: Size,
  firstId: number,
  type: TrackerType,
): number[] {
  if (!store.enabled) return [];
  store.useTrackerType(type);
  const own = (m: MarkerObservation) => m.id >= firstId && m.id < firstId + trackerGeometry(type).faceCount;
  const a = first.filter(own);
  const b = second.filter(own);
  const learned: number[] = [];
  for (const id of new Set([...a, ...b].map((m) => m.id))) {
    const restFirst = a.filter((m) => m.id !== id);
    const restSecond = b.filter((m) => m.id !== id);
    if (!restFirst.length || !restSecond.length) continue;
    const body = fitStereoRigPose(cal, restFirst, restSecond, size1, size2, firstId, type, undefined, undefined, STRICT);
    if (!body || body.errorPx > LEARN_BODY_FIT_PX) continue;
    const faceFirst = a.filter((m) => m.id === id);
    const faceSecond = b.filter((m) => m.id === id);
    const singleCamera = !faceFirst.length ? 1 : !faceSecond.length ? 0 : undefined;
    const face = fitStereoRigPose(cal, faceFirst, faceSecond, size1, size2, firstId, type, body, undefined, STRICT, singleCamera, nominalCorners, true);
    if (!face || face.errorPx > LEARN_FACE_FIT_PX) continue;
    store.addSample(id, correctionFromPoses(body, face));
    learned.push(id);
  }
  return learned;
}
