import * as THREE from 'three';
import type { PracticeSession } from '../gameplay/PracticeSession';
import type { NeedleGrasp } from '../suture/NeedleGrasp';
import { woundRecord } from '../tissue/woundLayout';
import { provideSceneSource, rounded, type SceneState, type Vec3, type Quat } from '../trackingLab/sceneRecording';

/** Keep every Nth thread point in recordings (the needle thread has 65). */
export const THREAD_POINT_STEP = 2;

const everyOther = (points: readonly THREE.Vector3[]): Vec3[] =>
  points.filter((_, i) => i % THREAD_POINT_STEP === 0 || i === points.length - 1).map((p) => rounded(p.toArray() as Vec3));

/** The page's address settings, or '' outside a browser. */
const pageSearch = () => (typeof location === 'undefined' ? '' : location.search);

/** The practice scene's state for Tracking Lab recordings (src/trackingLab/sceneRecording.ts). */
export function practiceSceneState(session: PracticeSession, grasp: NeedleGrasp, instruction: () => string): SceneState {
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const pose = (object: THREE.Object3D) => {
    object.getWorldPosition(position);
    object.getWorldQuaternion(quaternion);
    return { position: rounded(position.toArray() as Vec3), quaternion: rounded(quaternion.toArray() as Quat) };
  };
  const pass = session.freePass;
  const tying = session.freeKnot.strands.some((strand) => strand.points.length > 0) && session.freeKnot.grips.size > 0;
  return {
    environment: session.environment.id,
    needleHolder: grasp.holder?.id ?? null,
    needle: pose(grasp.needle.root),
    instruments: session.instruments.map((tool) => ({ id: tool.id, kind: tool.kind, openness: rounded([tool.openness])[0], ...pose(tool.root) })),
    thread: everyOther(grasp.needle.strand.points),
    knotStrands: tying ? session.freeKnot.strands.map((strand) => everyOther(strand.points)) : [],
    passes: pass.passes.length,
    passPoints: pass.passes.map((record) => ({ entry: rounded(record.entry.toArray() as Vec3), exit: record.exit ? rounded(record.exit.toArray() as Vec3) : null })),
    inTissue: pass.inTissue,
    rejection: pass.rejection,
    instruction: instruction(),
    wound: woundRecord(pageSearch()),
    search: pageSearch(),
  };
}

/** Register the practice page as the scene source for Tracking Lab recordings. */
export function mountSceneRecording(session: PracticeSession, grasp: NeedleGrasp, requestImage: () => Promise<string | null>) {
  const instruction = () => document.querySelector('#exercise-readout')?.textContent?.trim() ?? '';
  provideSceneSource({ state: () => practiceSceneState(session, grasp, instruction), image: requestImage });
}
