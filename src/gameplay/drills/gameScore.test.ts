import { describe, expect, it } from 'vitest';
import { GameScore } from './gameScore';

describe('GameScore', () => {
  it('raises the multiplier every three hits in a row and resets it on a miss', () => {
    const game = new GameScore();
    for (let i = 0; i < 3; i++) game.record('perfect');
    expect(game.multiplier).toBe(2);
    game.record('off');
    expect(game.streak).toBe(0);
    expect(game.multiplier).toBe(1);
    expect(game.longestStreak).toBe(3);
  });

  it('fails the run when the meter empties', () => {
    const game = new GameScore();
    for (let i = 0; i < 3; i++) game.record('off');
    expect(game.failed).toBe(true);
    expect(game.summary(10, 60).stars).toBe(0);
  });

  it('gives stars from accuracy, not speed', () => {
    const careful = new GameScore(), rushed = new GameScore();
    for (let i = 0; i < 6; i++) careful.record('perfect');
    for (let i = 0; i < 6; i++) rushed.record(i % 2 ? 'good' : 'off');
    expect(careful.summary(120, 60).stars).toBe(3);
    expect(rushed.summary(5, 60).stars).toBeLessThan(2);
  });

  it('never lets a fast sloppy run outscore a slow careful one', () => {
    const careful = new GameScore(), fast = new GameScore();
    for (let i = 0; i < 6; i++) careful.record('perfect');
    for (let i = 0; i < 6; i++) fast.record('good');
    expect(careful.summary(200, 60).score).toBeGreaterThan(fast.summary(1, 60).score);
  });
});
