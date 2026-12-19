// @vitest-environment happy-dom
import { Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { WORKSPACE_SET_EVENT } from '../input/cameraPoseStore';
import type { StereoWorkspace } from '../input/stereoWorkspace';
import { mountStereoWorkspacePanel } from './StereoWorkspacePanel';

const POINTS = { neutral: new Vector3(0, 0, 600), right: new Vector3(100, 0, 600), forward: new Vector3(0, -60, 680), up: new Vector3(0, -80, 540) };

function captureAll(host: HTMLElement, feed: (mm: Vector3, now: number) => void, shift: Vector3, start: number) {
  let now = start;
  for (const [step, point] of Object.entries(POINTS)) {
    host.querySelector<HTMLButtonElement>(`[data-workspace-step="${step}"]`)!.click();
    for (let i = 0; i < 20; i++) feed(point.clone().add(shift), (now += 10));
  }
  return now;
}

it('applies the workspace after four captures, moves instruments to the work-area middle, and lets a redo replace it (0.482)', () => {
  document.body.innerHTML = '<div id="host"></div>';
  const host = document.querySelector<HTMLElement>('#host')!;
  let workspace: StereoWorkspace | null = null;
  const onChange = vi.fn((next: StereoWorkspace | null) => { workspace = next; });
  const panel = mountStereoWorkspacePanel(host, onChange, () => workspace);
  const placed = vi.fn();
  window.addEventListener(WORKSPACE_SET_EVENT, placed);
  const now = captureAll(host, panel.feed, new Vector3(), 0);
  expect(host.querySelector('[data-workspace-status]')!.textContent).toContain('Workspace set');
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(placed).toHaveBeenCalledTimes(1);
  expect(workspace!.origin.toArray()).toEqual([0, 0, 600]);
  // Redoing setup with the hands somewhere else replaces the workspace.
  captureAll(host, panel.feed, new Vector3(20, 0, 30), now);
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(placed).toHaveBeenCalledTimes(2);
  expect(workspace!.origin.toArray()).toEqual([20, 0, 630]);
  window.removeEventListener(WORKSPACE_SET_EVENT, placed);
});
