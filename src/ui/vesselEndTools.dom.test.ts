// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { INK_LINE_STORAGE_KEY, mountVesselEndTools } from './vesselEndTools';

it('dilates one end per button and resets with the target', () => {
  const host = document.createElement('div');
  const calls: Array<[number, number | undefined]> = [];
  const twists: number[] = [];
  const tools = mountVesselEndTools({ setDilation: (f, side) => calls.push([f, side]), setFascicleTwist: (d) => twists.push(d), setInkLine: () => {} }, host, null);
  const buttons = Array.from(host.querySelectorAll('button')).slice(1);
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

it('shows the ink line only when switched on (off by default) and remembers it', () => {
  const host = document.createElement('div');
  const ink: boolean[] = [];
  const saved = new Map<string, string>();
  const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) };
  const tools = mountVesselEndTools({ setDilation: () => {}, setFascicleTwist: () => {}, setInkLine: (v) => ink.push(v) }, host, storage);
  const button = host.querySelector('button')!;
  expect(button.textContent).toBe('Ink line: off');
  expect(ink.at(-1)).toBe(false);
  tools.reset(true, true, 0);
  expect(button.hidden).toBe(true);
  tools.reset(true, false, 0);
  expect(button.hidden).toBe(false);
  button.click();
  expect(ink.at(-1)).toBe(true);
  expect(tools.inkShown()).toBe(true);
  expect(saved.get(INK_LINE_STORAGE_KEY)).toBe('1');
});
