// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { mountVesselEndTools } from './vesselEndTools';

it('dilates one end per button and resets with the target', () => {
  const host = document.createElement('div');
  const calls: Array<[number, number | undefined]> = [];
  const twists: number[] = [];
  const tools = mountVesselEndTools({ setDilation: (f, side) => calls.push([f, side]), setFascicleTwist: (d) => twists.push(d) }, host);
  const buttons = Array.from(host.querySelectorAll('button'));
  expect(buttons.map((b) => b.textContent)).toEqual(['Turn right end +10°', 'Turn right end −10°', 'Dilate left', 'Dilate right']);
  tools.reset(true, false, 20);
  expect(buttons.every((b) => !b.hidden)).toBe(true);
  buttons[2].click();
  expect(calls.at(-1)?.[1]).toBe(-1);
  expect(tools.vesselEnds.ends.left.dilation).toBeGreaterThan(1);
  expect(tools.twist()).toBe(20);
  tools.reset(true, true, 0);
  expect(buttons[2].hidden).toBe(true);
  expect(tools.vesselEnds.ends.left.dilation).toBe(1);
});
