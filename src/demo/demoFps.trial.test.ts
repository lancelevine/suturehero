// Opt-in frame-rate trial for the knot rework: DEMO_FPS=15 npx vitest run src/demo/demoFps.trial.test.ts
// runs the Demo at that frame rate and prints the knot outcome and physics cost per frame.
// Baseline 2026-11-30 (Node 24): 15 fps reads square and never seats; 20, 30 and 60 fps tie a seated, secure surgeon's knot.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { PracticeSession } from '../gameplay/PracticeSession';
import { Instrument } from '../instruments/Instrument';
import { NeedleGrasp } from '../suture/NeedleGrasp';
import { SutureModel } from '../suture/SutureModel';
import { Choreography } from './choreography';
import { physicsDemoSegments } from './physicsDemo';

const DEMO_FPS = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.DEMO_FPS;

it.runIf(DEMO_FPS)('ties a secure surgeon’s knot in the Demo at DEMO_FPS', async () => {
  const fps = Number(DEMO_FPS ?? 60), dt = 1 / fps;
  const needle = new SutureModel(), left = new Instrument('left', 0), right = new Instrument('right', 0);
  const scene = new THREE.Scene(); scene.add(needle.root, left.root, right.root);
  const grasp = new NeedleGrasp(needle);
  const session = new PracticeSession({ sample: () => ({ translation: [0, 0, 0], rotation: [0, 0, 0], jaw: 0 }), dispose: () => {} }, [left, right], grasp);
  const dance = new Choreography(physicsDemoSegments({ session, needle, grasp, left, right }));
  let maxFrozen = 0, lastHint = '', maxSeated = 0, frames = 0, technique: string | undefined, locked = false, seated = false, throws = 0, worstMs = 0, totalMs = 0;
  while (dance.step(dt)) {
    const t0 = performance.now(); session.update(dt); const ms = performance.now() - t0; totalMs += ms; worstMs = Math.max(worstMs, ms);
    if (session.freeKnot.active) { technique = session.freeKnot.sequence?.technique; locked = !!session.freeKnot.sequence?.locked; throws = session.freeKnot.sequence?.throws.length ?? 0; seated ||= session.canFinishSandboxStitch; maxFrozen = Math.max(maxFrozen, (session.freeKnot as { frozenThrows?: { count: number } }).frozenThrows?.count ?? 0); maxSeated = Math.max(maxSeated, (session.freeKnot as { seatedThrows?: number }).seatedThrows ?? 0); lastHint = String((session.freeKnot as { instruction?: string }).instruction ?? lastHint); }
    if ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.DEMO_TRACE && session.freeKnot.active && frames % Math.round(fps / 4) === 0) {
      const seat = (session.freeKnot as unknown as { tissueSeat: { load: number; contact: boolean; clearance: number; radius: number; lateral: number } }).tissueSeat;
      console.log(`T ${(frames / fps).toFixed(2)} ${dance.caption ?? ''} | load=${seat.load.toFixed(2)} contact=${seat.contact} clear=${seat.clearance.toFixed(3)} r=${seat.radius.toFixed(3)} lat=${seat.lateral.toFixed(3)} seated=${(session.freeKnot as { seatedThrows?: number }).seatedThrows}`);
    }
    if (++frames % 60 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  const review = session.course.completed[0]?.review.join(' | ') ?? 'no stitch kept';
  console.log(`RESULT fps=${fps} technique=${technique} throws=${throws} locked=${locked} seated=${seated} kept=${session.course.completed.length} secure=${/Knot: secure/.test(review)} avgMs=${(totalMs / frames).toFixed(2)} worstMs=${worstMs.toFixed(1)} maxFrozen=${maxFrozen} maxSeated=${maxSeated} hint=${lastHint}`);
  expect(technique).toBe('surgeon');
  expect(seated).toBe(true);
  expect(review).toMatch(/Knot: secure/);
}, 900000);
