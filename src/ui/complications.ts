import * as THREE from 'three';
import { Bleeder } from '../gameplay/bleeder';
import { BREAK_MESSAGE, breakingForce, NeedleBreakCheck } from '../gameplay/needleBreak';
import type { Instrument } from '../instruments/Instrument';
import type { FreeNeedlePass } from '../tissue/FreeNeedlePass';

/** Complication events wiring (gameplay/bleeder.ts, gameplay/needleBreak.ts): the Complications
 * toggle, a bleeder after the third Sandbox pass and a needle that breaks under sustained forcing.
 * `note()` runs the frame's update and returns the instruction-line text. Moved out of main.ts. */
export interface ComplicationDeps {
  scene: THREE.Scene;
  freePass: FreeNeedlePass;
  forceps: Instrument;
  sandbox: () => boolean;
  now: () => number;
  dropNeedle: () => void;
}

/** The broken-needle event; off until forcing can tell mishandling from an ordinary threaded pass. */
export const BREAK_ENABLED = false;
/** Breaking a needle shows its message for this long (ms). */
const BREAK_MESSAGE_MS = 6000;

export function mountComplications({ scene, freePass, forceps, sandbox, now, dropNeedle }: ComplicationDeps) {
  let enabled = new URL(location.href).searchParams.get('complications') === '1';
  const button = document.querySelector<HTMLButtonElement>('#complications');
  const show = () => {
    if (!button) return;
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = `Complications: ${enabled ? 'on' : 'off'}`;
  };
  show();
  button?.addEventListener('click', () => {
    enabled = !enabled;
    const url = new URL(location.href);
    if (enabled) url.searchParams.set('complications', '1'); else url.searchParams.delete('complications');
    history.replaceState(null, '', url);
    show();
    button.blur();
  });
  const bleeder = new Bleeder();
  const needleBreak = new NeedleBreakCheck();
  let breakMessageUntil = 0;
  const pool = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12).scale(1, 0.08, 1), new THREE.MeshStandardMaterial({ color: 0x7a0d12, roughness: 0.12, metalness: 0 }));
  pool.name = 'bleeder-pool';
  pool.visible = false;
  scene.add(pool);
  let clock = 0;
  const jaw = new THREE.Vector3();
  const note = () => {
    const t = now();
    const dt = Math.max(0, Math.min(0.1, t - clock));
    clock = t;
    // Broken needle is off (2026-11-28): free-pass forcing sits near the tear limit on ordinary threaded
    // passes, so it misfired. Re-enable with a better forcing signal (BREAK_ENABLED).
    if (BREAK_ENABLED && enabled && sandbox() && needleBreak.update(freePass.inTissue, breakingForce(freePass.forcing, freePass.tearLimits), dt)) {
      freePass.abortCurrent();
      dropNeedle();
      breakMessageUntil = performance.now() + BREAK_MESSAGE_MS;
    }
    const breakText = performance.now() < breakMessageUntil ? BREAK_MESSAGE + ' · ' : '';
    const passes = freePass.passes;
    if (!enabled || !sandbox() || passes.length === 0) {
      if (bleeder.state !== 'waiting' || passes.length === 0) bleeder.reset();
      pool.visible = false;
      return breakText;
    }
    bleeder.checkStart(passes.length, passes.at(-1)?.exit ?? null);
    forceps.root.updateWorldMatrix(true, false);
    bleeder.update(dt, forceps.root.localToWorld(jaw.set(0, 0, 0.05)), forceps.openness <= 0.2);
    pool.visible = bleeder.state !== 'waiting' && bleeder.pool > 0;
    if (bleeder.site) {
      pool.position.set(bleeder.site.x, bleeder.site.y + 0.003, bleeder.site.z);
      pool.scale.setScalar(Math.max(0.001, bleeder.pool));
    }
    const text = bleeder.describe();
    return breakText + (text ? text + ' · ' : '');
  };
  return { note };
}
