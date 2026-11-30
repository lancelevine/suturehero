import { describe, expect, it } from 'vitest';
import { mountKnotSpeedDrill, type KnotDrillSession } from './knotSpeedDrill';

const surgeons = [{ wraps: 2, direction: 1, postHeld: true }, { wraps: 1, direction: -1, postHeld: true }, { wraps: 1, direction: 1, postHeld: true }];

function tie(session: KnotDrillSession, note: () => string, startAt: number, seconds: number) {
  session.clock.secondsSoFar = startAt;
  session.freeKnot = { active: true, lockSeated: false, seatedThrows: 0, sequence: { throws: [], locked: false } };
  note();
  session.clock.secondsSoFar = startAt + seconds;
  session.freeKnot = { active: true, lockSeated: true, seatedThrows: 3, sequence: { throws: surgeons, locked: true } };
  const text = note();
  session.freeKnot = { active: false, lockSeated: false, seatedThrows: 0 };
  note();
  return text;
}

describe('knot speed round wiring', () => {
  it('times and grades each finished knot, then completes the round', () => {
    const session: KnotDrillSession = { clock: { secondsSoFar: 0 }, freeKnot: { active: false, lockSeated: false, seatedThrows: 0 } };
    const { round, note } = mountKnotSpeedDrill(session);
    expect(tie(session, note, 0, 30)).toMatch(/Knot 1\/3 · Perfect · 30\.0 s/);
    tie(session, note, 100, 25);
    tie(session, note, 200, 20);
    expect(round.finished).toBe(true);
    expect(note()).toMatch(/^Knot round complete · ★★★ · score \d+ · 75 s total/);
  });
});
