import * as THREE from 'three';
import { GhostRecorder, ghostDuration, loadGhost, sampleGhost, saveGhost } from '../gameplay/ghostTrack';
import { Instrument } from '../instruments/Instrument';

/** Expert ghost replay wiring (gameplay/ghostTrack.ts): records the Demo's instruments while it runs
 * and plays them back on see-through instruments when the Ghost button is on. Call `update()` once a
 * frame. Moved out of main.ts (2026-11-28). */
export interface GhostReplayDeps {
  scene: THREE.Scene;
  toolsHost: Element | null;
  tools: readonly Instrument[];
  now: () => number;
  demoRunning: () => boolean;
}

export function mountGhostReplay({ scene, toolsHost, tools, now, demoRunning }: GhostReplayDeps) {
  const storage = (() => { try { return localStorage; } catch { return null; } })();
  let track = loadGhost(storage);
  const recorder = new GhostRecorder();
  let demoWasRunning = false;
  let start: number | null = null;
  const ghosts = [new Instrument('left', 0), new Instrument('right', 0)];
  for (const ghost of ghosts) {
    ghost.root.name = `ghost-${ghost.id}`;
    ghost.root.visible = false;
    ghost.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const material = (o.material as THREE.Material).clone();
      material.transparent = true;
      material.opacity = 0.3;
      material.depthWrite = false;
      o.material = material;
      o.castShadow = false;
    });
    scene.add(ghost.root);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'vessel-turn';
  button.title = "Follow the expert: replay the Demo's instrument motion as see-through instruments (run the Demo once to record it)";
  const show = () => {
    button.textContent = start !== null ? 'Ghost: on' : 'Ghost: off';
    button.disabled = !track.length && start === null;
    button.setAttribute('aria-pressed', String(start !== null));
  };
  button.addEventListener('click', () => {
    start = start === null ? now() : null;
    if (start === null) ghosts.forEach((g) => (g.root.visible = false));
    show();
    button.blur();
  });
  toolsHost?.prepend(button);
  show();
  const update = () => {
    const running = demoRunning();
    if (running) {
      if (!demoWasRunning) recorder.reset();
      recorder.add(now(), tools.map((t) => ({ position: t.root.position, quaternion: t.root.quaternion, openness: t.openness })));
    } else if (demoWasRunning && recorder.samples.length > 10) {
      track = recorder.samples;
      saveGhost(storage, track);
      show();
    }
    demoWasRunning = running;
    if (start === null || running) return;
    const duration = ghostDuration(track);
    if (!duration) return;
    const values = sampleGhost(track, (now() - start) % duration);
    if (!values) return;
    ghosts.forEach((g, i) => {
      const v = values[i];
      if (!v) return;
      g.root.visible = true;
      g.root.position.set(v[0], v[1], v[2]);
      g.root.quaternion.set(v[3], v[4], v[5], v[6]).normalize();
      g.setTrackedOpening(v[7]);
    });
  };
  return { update };
}
