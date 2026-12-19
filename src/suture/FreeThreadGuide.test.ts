import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { tractPoint, type FreeTract } from '../tissue/FreeNeedlePass';
import { FreeThreadGuide, MAX_SLIDE_SPEED } from './FreeThreadGuide';
import { ThreadStrand } from './ThreadStrand';

const tractAt = (z: number): FreeTract => ({ centre: new THREE.Vector3(0, 0.61, z), axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-0.22, -0.2, 0), exitAngle: 1.6 });
const tract = tractAt(0.2);
const ordered = (pins: Map<number, THREE.Vector3>) => [...pins.keys()].sort((a, b) => a - b);
const pinAt = (pins: Map<number, THREE.Vector3>, point: THREE.Vector3) => ordered(pins).find((k) => pins.get(k)!.distanceTo(point) < 1e-9);

describe('thread through free passes', () => {
  it('only follows the eye before the eye reaches the tissue', () => {
    const pins = new FreeThreadGuide().anchors(new ThreadStrand(), new THREE.Vector3(1, 1, 1), [{ tract, eyeAngle: -0.2 }]);
    expect(ordered(pins)).toEqual([0]);
  });

  it('pins the thread along the path from the eye back to the entry while the eye is inside', () => {
    const strand = new ThreadStrand();
    const pins = new FreeThreadGuide().anchors(strand, tractPoint(tract, 0.8), [{ tract, eyeAngle: 0.8 }]);
    const keys = ordered(pins);
    expect(pins.get(keys.at(-1)!)!.distanceTo(tractPoint(tract, 0))).toBeLessThan(1e-9);
    for (const key of keys.slice(1)) expect(pins.get(key)!.distanceTo(tract.centre)).toBeCloseTo(tract.start.length(), 6);
    expect(pins.get(keys[1])!.distanceTo(pins.get(keys[2])!)).toBeLessThanOrEqual(strand.restLength + 1e-9);
  });

  it('once the eye is out, pins the exit with enough thread for the distance, then the whole path', () => {
    const strand = new ThreadStrand();
    const exit = tractPoint(tract, tract.exitAngle!);
    const eye = exit.clone().add(new THREE.Vector3(0.5, 0.3, 0));
    const pins = new FreeThreadGuide().anchors(strand, eye, [{ tract, eyeAngle: Infinity }]);
    const keys = ordered(pins);
    expect(pinAt(pins, exit)! * strand.restLength).toBeGreaterThanOrEqual(eye.distanceTo(exit));
    expect(pins.get(keys.at(-1)!)!.distanceTo(tractPoint(tract, 0))).toBeLessThan(1e-9);
  });

  it('threads a running stitch through several passes in order, newest first', () => {
    const strand = new ThreadStrand();
    const older = tractAt(-0.3), newer = tractAt(0.2);
    const eye = tractPoint(newer, newer.exitAngle!).add(new THREE.Vector3(0.2, 0.2, 0));
    const pins = new FreeThreadGuide().anchors(strand, eye, [{ tract: newer, eyeAngle: Infinity }, { tract: older, eyeAngle: Infinity }]);
    const order = [tractPoint(newer, newer.exitAngle!), tractPoint(newer, 0), tractPoint(older, older.exitAngle!), tractPoint(older, 0)].map((p) => pinAt(pins, p)!);
    order.forEach((index) => expect(index).toBeDefined());
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // The loose span between the passes has enough thread for the gap.
    expect((order[2] - order[1]) * strand.restLength).toBeGreaterThanOrEqual(tractPoint(newer, 0).distanceTo(tractPoint(older, older.exitAngle!)));
  });

  it('runs straight from the eye to the previous pass while a new pass has not taken the eye in yet', () => {
    const strand = new ThreadStrand();
    const older = tractAt(-0.3);
    const pins = new FreeThreadGuide().anchors(strand, new THREE.Vector3(0, 1, 0.2), [{ tract: tractAt(0.2), eyeAngle: -0.5 }, { tract: older, eyeAngle: Infinity }]);
    expect(pinAt(pins, tractPoint(older, older.exitAngle!))).toBeDefined();
  });

  it('keeps earlier passes threaded when the needle is pulled far away (the thread goes taut instead)', () => {
    const strand = new ThreadStrand();
    const older = tractAt(-0.3), newer = tractAt(0.2);
    const guide = new FreeThreadGuide();
    // Pull the needle further and further from the newest exit, up to about 25 cm (9 scene units).
    for (let d = 0.2; d <= 9; d += 0.2) {
      const eye = tractPoint(newer, newer.exitAngle!).add(new THREE.Vector3(d, d / 2, 0));
      const pins = guide.anchors(strand, eye, [{ tract: newer, eyeAngle: Infinity }, { tract: older, eyeAngle: Infinity }]);
      expect(pinAt(pins, tractPoint(older, older.exitAngle!))).toBeDefined();
      expect(pinAt(pins, tractPoint(older, 0))).toBeDefined();
      expect(Math.max(...pins.keys())).toBeLessThan(strand.count);
    }
  });

  it('leaves out passes that no longer fit on the strand', () => {
    const strand = new ThreadStrand(0.6, 20);
    const passes = [-1.2, -0.6, 0, 0.6].map((z) => ({ tract: tractAt(z), eyeAngle: Infinity }));
    const pins = new FreeThreadGuide().anchors(strand, new THREE.Vector3(0, 1, 1), passes);
    expect(Math.max(...pins.keys())).toBeLessThan(strand.count);
    expect(pinAt(pins, tractPoint(passes[3].tract, 0))).toBeUndefined();
  });
});

describe('thread drag through the tissue', () => {
  it('slides the thread through at a limited speed, so a fast pull makes it taut; a slow pull does not', async () => {
    const { tractPoint } = await import('../tissue/FreeNeedlePass');
    const tract = { centre: new THREE.Vector3(0, 0.61, 0.2), axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-0.2, -0.2, 0).normalize().multiplyScalar(0.3), exitAngle: 1.6 };
    const exit = tractPoint(tract, tract.exitAngle);
    const pull = (speed: number) => {
      const strand = new ThreadStrand();
      const guide = new FreeThreadGuide();
      let peak = 0;
      for (let t = 0; t < 1; t += 1 / 60) {
        guide.anchors(strand, exit.clone().add(new THREE.Vector3(0.05 + speed * t, 0.1, 0)), [{ tract, eyeAngle: Infinity }], 1 / 60);
        peak = Math.max(peak, guide.tension);
      }
      return peak;
    };
    expect(pull(0.2)).toBeLessThan(1.35);
    expect(pull(3)).toBeGreaterThan(1.35);
  });
});

describe('fast pulls (0.493)', () => {
  it('with ?threadDrag=stretch: slides the thread at the drag limit even when the hand moves fast, instead of jumping it through the stitch', async () => {
    const { tractPoint } = await import('../tissue/FreeNeedlePass');
    const tract = { centre: new THREE.Vector3(0, 0.61, 0.2), axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-0.2, -0.2, 0).normalize().multiplyScalar(0.3), exitAngle: 1.6 };
    const exit = tractPoint(tract, tract.exitAngle);
    const strand = new ThreadStrand();
    const guide = new FreeThreadGuide();
    guide.dragStretches = true;
    const dt = 1 / 60;
    const entryIndex = (pins: Map<number, THREE.Vector3>) => Math.max(...pins.keys());
    let eye = exit.clone().add(new THREE.Vector3(0.1, 0.1, 0));
    let previous = entryIndex(guide.anchors(strand, eye, [{ tract, eyeAngle: Infinity }], dt));
    // 0.5 units per frame at 60 frames/s ≈ 0.8 m/s: a quick but real hand move.
    let largestStep = 0;
    for (let frame = 0; frame < 6; frame++) {
      eye = eye.clone().add(new THREE.Vector3(0.5, 0.1, 0));
      const index = entryIndex(guide.anchors(strand, eye, [{ tract, eyeAngle: Infinity }], dt));
      largestStep = Math.max(largestStep, index - previous);
      previous = index;
    }
    const dragLimitSegments = Math.ceil((MAX_SLIDE_SPEED * dt) / strand.restLength) + 1;
    expect(largestStep).toBeLessThanOrEqual(dragLimitSegments);
    expect(guide.tension).toBeGreaterThan(1);
  });
});

describe('drag as tension only (0.495)', () => {
  it('lets out as much thread as the needle moved, never a catch-up jump, and still reads a fast pull as taut', async () => {
    const { tractPoint } = await import('../tissue/FreeNeedlePass');
    const tract = { centre: new THREE.Vector3(0, 0.61, 0.2), axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-0.2, -0.2, 0).normalize().multiplyScalar(0.3), exitAngle: 1.6 };
    const exit = tractPoint(tract, tract.exitAngle);
    const strand = new ThreadStrand();
    const guide = new FreeThreadGuide();
    guide.dragStretches = false;
    const dt = 1 / 60;
    const exitIndex = (pins: Map<number, THREE.Vector3>) => [...pins].find(([, p]) => p.distanceTo(exit) < 1e-9)![0];
    let eye = exit.clone().add(new THREE.Vector3(0.1, 0.1, 0));
    let previous = exitIndex(guide.anchors(strand, eye, [{ tract, eyeAngle: Infinity }], dt));
    const step = new THREE.Vector3(0.3, 0.05, 0);
    let peakTension = 0;
    for (let frame = 0; frame < 6; frame++) {
      eye = eye.clone().add(step);
      const pins = guide.anchors(strand, eye, [{ tract, eyeAngle: Infinity }], dt);
      const index = exitIndex(pins);
      // The thread outside follows the needle: about one segment per rest length the eye moved away.
      expect(index - previous).toBeLessThanOrEqual(Math.ceil(step.length() / strand.restLength) + 1);
      expect(index * strand.restLength).toBeGreaterThanOrEqual(eye.distanceTo(exit) - 1e-9);
      previous = index;
      peakTension = Math.max(peakTension, guide.tension);
    }
    expect(peakTension).toBeGreaterThan(1.35);
  });
});

describe('slack stays outside (0.498)', () => {
  it('does not slide thread back through the stitch when the needle comes closer, unless ?threadSlack=return', async () => {
    const { tractPoint } = await import('../tissue/FreeNeedlePass');
    const { slackReturnsThroughTissue } = await import('./FreeThreadGuide');
    const tract = { centre: new THREE.Vector3(0, 0.61, 0.2), axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-0.2, -0.2, 0).normalize().multiplyScalar(0.3), exitAngle: 1.6 };
    const exit = tractPoint(tract, tract.exitAngle);
    const exitIndexAfter = (slackReturns: boolean) => {
      const strand = new ThreadStrand();
      const guide = new FreeThreadGuide();
      guide.slackReturns = slackReturns;
      const exitIndex = (pins: Map<number, THREE.Vector3>) => [...pins].find(([, p]) => p.distanceTo(exit) < 1e-9)![0];
      const far = exit.clone().add(new THREE.Vector3(1.2, 0.3, 0));
      const near = exit.clone().add(new THREE.Vector3(0.2, 0.1, 0));
      let atFar = 0;
      for (let frame = 0; frame < 120; frame++) atFar = exitIndex(guide.anchors(strand, far, [{ tract, eyeAngle: Infinity }], 1 / 60));
      let atNear = 0;
      for (let frame = 0; frame < 30; frame++) atNear = exitIndex(guide.anchors(strand, near, [{ tract, eyeAngle: Infinity }], 1 / 60));
      return { atFar, atNear };
    };
    const kept = exitIndexAfter(false);
    expect(kept.atNear).toBe(kept.atFar);
    const returned = exitIndexAfter(true);
    expect(returned.atNear).toBeLessThan(returned.atFar);
    expect(slackReturnsThroughTissue('')).toBe(false);
    expect(slackReturnsThroughTissue('?threadSlack=return')).toBe(true);
  });
});

describe('earlier stitches keep their thread (0.499)', () => {
  it('does not slide thread back or forth through the first stitch while the next bite is taken', async () => {
    const { tractPoint } = await import('../tissue/FreeNeedlePass');
    const tractAt = (z: number) => ({ centre: new THREE.Vector3(0, 0.61, z), axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-0.2, -0.2, 0).normalize().multiplyScalar(0.3), exitAngle: 1.6 });
    const first = tractAt(0.2), second = tractAt(0.6);
    const firstExit = tractPoint(first, 1.6);
    const strand = new ThreadStrand(5.7, 120);
    const guide = new FreeThreadGuide();
    guide.slackReturns = false;
    const exitIndex = (pins: Map<number, THREE.Vector3>) => [...pins].find(([, p]) => p.distanceTo(firstExit) < 1e-9)![0];
    let pulledOut = 0;
    for (let frame = 0; frame < 120; frame++) pulledOut = exitIndex(guide.anchors(strand, firstExit.clone().add(new THREE.Vector3(1.4, 0.4, 0)), [{ tract: first, eyeAngle: Infinity }], 1 / 60));
    for (const eyeAngle of [0.01, 0.4, 0.8, 1.2, 1.6, 1.7]) {
      const pins = guide.anchors(strand, tractPoint(second, Math.min(eyeAngle, 1.6)), [{ tract: second, eyeAngle }, { tract: first, eyeAngle: Infinity }], 1 / 60);
      expect(exitIndex(pins)).toBe(pulledOut);
    }
  });
});

describe('tension hold on running stitches', () => {
  it('lets earlier loops go slack while the thread is not held taut, and tightens them when pulled', () => {
    const strand = new ThreadStrand();
    const older = tractAt(-0.3), newer = tractAt(0.2);
    const guide = new FreeThreadGuide();
    const passes = [{ tract: newer, eyeAngle: Infinity }, { tract: older, eyeAngle: Infinity }];
    const exit = tractPoint(newer, newer.exitAngle!);
    // Eye resting near the newest exit with plenty of thread out: not taut.
    guide.anchors(strand, exit.clone().add(new THREE.Vector3(0.6, 0.3, 0)), passes, 0.05);
    for (let i = 0; i < 80; i++) guide.anchors(strand, exit.clone().add(new THREE.Vector3(0.1, 0.05, 0)), passes, 0.05);
    const slack = guide.loopSlackUnits();
    expect(slack).toHaveLength(1);
    expect(slack[0]).toBeGreaterThan(0);
    // Pull the needle steadily away so the thread runs taut: the loop tightens again.
    for (let d = 0.2; d <= 6; d += 0.05) guide.anchors(strand, exit.clone().add(new THREE.Vector3(d, d / 2, 0)), passes, 0.05);
    expect(guide.loopSlackUnits()[0]).toBeLessThan(slack[0]);
  });
});

describe('material friction through the tissue', () => {
  it('a grippier suture slides more slowly, so the same pull goes tauter', () => {
    const tract = { centre: new THREE.Vector3(0, 0.61, 0.2), axis: new THREE.Vector3(0, 0, 1), start: new THREE.Vector3(-0.2, -0.2, 0).normalize().multiplyScalar(0.3), exitAngle: 1.6 };
    const exit = tractPoint(tract, tract.exitAngle);
    const peak = (friction: number) => {
      const strand = new ThreadStrand();
      const guide = new FreeThreadGuide();
      guide.materialFriction = friction;
      let max = 0;
      for (let t = 0; t < 1; t += 1 / 60) {
        guide.anchors(strand, exit.clone().add(new THREE.Vector3(0.05 + 1 * t, 0.1, 0)), [{ tract, eyeAngle: Infinity }], 1 / 60);
        max = Math.max(max, guide.tension);
      }
      return max;
    };
    expect(peak(1.45)).toBeGreaterThan(peak(1));
  });
});

describe('locked running stitch thread (lockThread)', () => {
  it('pins the loose thread through the loop above a locked exit, and not otherwise', async () => {
    const { LOCK_LOOP_LIFT } = await import('./FreeThreadGuide');
    const older = tractAt(-0.3), newer = tractAt(0.2);
    const passes = [{ tract: newer, eyeAngle: Infinity }, { tract: older, eyeAngle: Infinity }];
    const eye = tractPoint(newer, newer.exitAngle!).add(new THREE.Vector3(0.3, 0.2, 0));
    const olderExit = tractPoint(older, older.exitAngle!);
    const loopPin = (pins: Map<number, THREE.Vector3>) => [...pins.values()].some((p) => Math.hypot(p.x - olderExit.x, p.z - olderExit.z) < 1e-9 && Math.abs(p.y - olderExit.y - LOCK_LOOP_LIFT) < 1e-9);
    const plain = new FreeThreadGuide();
    expect(loopPin(plain.anchors(new ThreadStrand(), eye, passes))).toBe(false);
    const locked = new FreeThreadGuide();
    locked.lockedExits = [olderExit.clone().add(new THREE.Vector3(0.005, 0, 0))];
    const pins = locked.anchors(new ThreadStrand(), eye, passes);
    expect(loopPin(pins)).toBe(true);
    // The loop pin sits on the strand right after the exit pin (towards the needle).
    const exitIndex = [...pins].find(([, p]) => p.distanceTo(olderExit) < 1e-9)![0];
    expect(pins.get(exitIndex - 1)!.y).toBeCloseTo(olderExit.y + LOCK_LOOP_LIFT);
  });
});
