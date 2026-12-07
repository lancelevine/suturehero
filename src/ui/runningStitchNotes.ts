import type * as THREE from 'three';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { describeLocks, RunningLockTracker } from '../gameplay/runningLock';
import { assessTieOff, describeTieOff } from '../gameplay/runningTieOff';
import { LockMarks } from '../scene/LockMarks';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';
import type { SutureModel } from '../suture/SutureModel';
import { lockThreadRequested } from '../suture/FreeThreadGuide';

/** Running stitch wiring (moved out of main.ts, 2026-11-28): lock detection and loops drawn at the
 * locked exits (gameplay/runningLock.ts), and the tie-off graded from the loop slack captured when
 * the knot starts (gameplay/runningTieOff.ts). Register `tieOff` before `lock`: the tie-off reads the
 * loop slack the lock note recorded on the previous frame. */
export function mountRunningStitch(scene: THREE.Scene, session: PracticeSession, needle: SutureModel) {
  const locks = new RunningLockTracker();
  const lockThread = lockThreadRequested();
  const marks = new LockMarks();
  scene.add(marks.root);
  let lineLoops: number[] = [];
  let tieOff: ReturnType<typeof assessTieOff> = null;
  let tieWasActive = false;
  let tiePasses = 0;
  // session.sandbox reads false while a free knot is active, so these also run then.
  const relevant = () => session.environment.id === 'skin' && (session.sandbox || session.freeKnot.active);

  const tieOffNote = () => {
    if (!relevant()) return '';
    const active = session.freeKnot.active;
    if (active && !tieWasActive) {
      tieOff = lineLoops.length ? assessTieOff(lineLoops) : null;
      tiePasses = session.freePass.passes.length;
    }
    tieWasActive = active;
    if (!active && session.freePass.passes.length !== tiePasses) tieOff = null;
    return describeTieOff(tieOff);
  };

  const lockNote = () => {
    if (!relevant()) { marks.update([]); if (lockThread) session.freeThread.lockedExits = []; return ''; }
    const passes = session.freePass.passes.filter((p) => p.exit && p.order !== undefined);
    locks.keepOnly(passes.map((p) => p.order!));
    const threaded = session.freePass.threadedPasses().length;
    const newest = passes.at(-1);
    locks.update(newest ? { order: newest.order!, exit: newest.exit! } : null, threaded, needle.getTipPose().position, session.freePass.inTissue);
    const lockedExits = passes.filter((p) => locks.locked.has(p.order!)).map((p) => p.exit!);
    marks.update(lockedExits);
    // `?lockThread=1`: the thread is pinned through each drawn loop (suture/FreeThreadGuide.ts lockedExits).
    if (lockThread) session.freeThread.lockedExits = lockedExits;
    const chain = passes.slice(-Math.min(passes.length, threaded));
    if (chain.length < 2) {
      if (!session.freeKnot.active) lineLoops = [];
      return '';
    }
    const slack = session.freeThread.loopSlackUnits();
    const loops = chain.slice(0, -1).map((p, i) => ({ locked: locks.locked.has(p.order!), slackMm: (slack[i] ?? 0) * SCENE_MM_PER_UNIT }));
    lineLoops = loops.map((l) => l.slackMm);
    return describeLocks(loops);
  };
  return { notes: { tieOff: tieOffNote, lock: lockNote } };
}
