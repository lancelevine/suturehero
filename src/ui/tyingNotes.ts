import { driverGripWarning } from '../gameplay/driverGrip';
import { describeKnotTime, KnotTimer, loadBestKnot, saveBestKnot } from '../gameplay/knotTimer';
import type { PracticeSession } from '../gameplay/PracticeSession';
import { describeCrimps, ThreadCrimpCheck } from '../gameplay/threadCrimp';
import { UNEVEN_WARNING, UnevenPullCheck } from '../gameplay/unevenPull';
import { SlipKnotConverter, slipKnotRequested } from '../suture/slipKnot';

/** Shown once the knot has flipped into a slip knot (behind ?slipKnot=1). */
const SLIP_MESSAGE = 'The square knot slipped into a sliding half hitch · add an opposing throw to lock it';
import type { Instrument } from '../instruments/Instrument';
import { PRACTICE_SETUP } from '../setup/PracticeSetup';
import type { NeedleGrasp } from '../suture/NeedleGrasp';
import { STRETCH_NOTE, stretchedKnot } from '../suture/threadStretch';
import { describeTwist, ThreadTwist } from '../suture/threadTwist';

/** Instruction-line notes about handling the needle and tying (moved out of main.ts, 2026-11-28):
 * thread twist, crimping grips, driver grip, stretched monofilament, uneven pulls and the knot timer.
 * Each note does its own per-frame update when called. */
export function mountTyingNotes(session: PracticeSession, tools: readonly Instrument[], grasp: NeedleGrasp) {
  const onSkin = () => session.environment.id === 'skin';
  const step = (() => {
    const last = new Map<string, number>();
    return (key: string) => {
      const t = session.clock.secondsSoFar;
      const dt = Math.max(0, Math.min(0.1, t - (last.get(key) ?? t)));
      last.set(key, t);
      return dt;
    };
  })();
  const twist = new ThreadTwist();
  const crimp = new ThreadCrimpCheck();
  const uneven = new UnevenPullCheck();
  const slip = new SlipKnotConverter();
  const slipOn = slipKnotRequested();
  const driverGripState = { episodes: 0, warned: false };
  const timer = new KnotTimer();
  const storage = (() => { try { return localStorage; } catch { return null; } })();
  let bestKnot = loadBestKnot(storage);
  const driver = tools[1];

  const notes = {
    twist: () => {
      const dt = step('twist');
      if (!session.sandbox || !onSkin()) return '';
      twist.update(driver.root.quaternion, grasp.holder?.kind === 'needle-driver', dt);
      return describeTwist(twist);
    },
    crimp: () => {
      const free = session.freeKnot;
      if (!onSkin()) return '';
      if (free.active) for (const tool of tools) crimp.update(tool.id, free.grips.has(tool.id) && tool.jawSensed, tool.openness);
      return free.active ? describeCrimps(crimp) : '';
    },
    driverGrip: () => {
      const warning = driverGripWarning({ sensed: driver.jawSensed, holdingNeedle: grasp.holder === driver, inTissue: session.freePass.inTissue || session.pass.phase === 'passing', openness: driver.openness, fineNeedle: session.environment.id === 'microsurgery' });
      // Count each new loose-grip warning for the scorecard.
      if (warning && !driverGripState.warned) driverGripState.episodes++;
      driverGripState.warned = Boolean(warning);
      return warning;
    },
    stretch: () => {
      const free = session.freeKnot;
      if (!onSkin() || !free.active) return '';
      const peak = Math.max(free.tension.long.peakDemand, free.tension.short.peakDemand);
      return stretchedKnot(PRACTICE_SETUP.suture.id, peak, free.lockSeated) ? STRETCH_NOTE : '';
    },
    unevenPull: () => {
      const free = session.freeKnot;
      const dt = step('uneven');
      if (!onSkin() || !free.active) { uneven.reset(); slip.reset(); return ''; }
      uneven.update(free.tension.long.demand, free.tension.short.demand, free.grips.size >= 2 && !!free.sequence?.throws.length, dt);
      // Slip-knot conversion (suture/slipKnot.ts), behind ?slipKnot=1: a one-sided pull flips the square knot.
      if (slipOn) slip.update(uneven.episodes, free.sequence as Parameters<SlipKnotConverter['update']>[1]);
      // Only while the knot is still unlocked: an opposing throw that locks it again clears the note.
      if (slipOn && slip.conversions && !free.sequence?.locked) return `${uneven.warning ? UNEVEN_WARNING + ' · ' : ''}${SLIP_MESSAGE}`;
      return uneven.warning ? UNEVEN_WARNING : '';
    },
    knotTime: () => {
      if (!onSkin()) return '';
      const free = session.freeKnot;
      const throws = free.sequence?.throws.length ?? 0;
      const now = session.clock.secondsSoFar;
      const done = timer.update(now, free.active, free.lockSeated && throws >= 3);
      if (done !== null) { saveBestKnot(storage, done); bestKnot = loadBestKnot(storage); }
      if (!free.active) return '';
      return describeKnotTime(timer, now, bestKnot, !!free.sequence?.locked, free.seatedThrows >= throws && throws > 0);
    },
  };
  return { notes, resetTwist: () => twist.reset(), checks: { uneven, crimp, driverGrip: driverGripState, knotTime: () => ({ last: timer.lastSeconds, best: bestKnot }) } };
}
