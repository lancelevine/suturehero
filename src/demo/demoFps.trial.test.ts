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
  let frames = 0, technique: string | undefined, locked = false, seated = false, throws = 0, worstMs = 0, totalMs = 0;
  while (dance.step(dt)) {
    const t0 = performance.now(); session.update(dt); const ms = performance.now() - t0; totalMs += ms; worstMs = Math.max(worstMs, ms);
    if (session.freeKnot.active) { technique = session.freeKnot.sequence?.technique; locked = !!session.freeKnot.sequence?.locked; throws = session.freeKnot.sequence?.throws.length ?? 0; seated ||= session.canFinishSandboxStitch; }
    if (++frames % 60 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  const review = session.course.completed[0]?.review.join(' | ') ?? 'no stitch kept';
  console.log(`RESULT fps=${fps} technique=${technique} throws=${throws} locked=${locked} seated=${seated} kept=${session.course.completed.length} secure=${/Knot: secure/.test(review)} avgMs=${(totalMs / frames).toFixed(2)} worstMs=${worstMs.toFixed(1)}`);
  expect(technique).toBe('surgeon');
  expect(seated).toBe(true);
  expect(review).toMatch(/Knot: secure/);
}, 900000);
