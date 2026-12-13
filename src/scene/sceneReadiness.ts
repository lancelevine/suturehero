/**
 * Keeps the 3D view hidden until the scene's background loads (e.g. the body mesh) have finished, so the
 * page does not flash the bare suture pad and the inside of the body part first (Lance, 2026-12-13).
 * Loads register with beginSceneLoad() during set-up; the canvas is shown once none are pending and two
 * frames have rendered, or after SCENE_REVEAL_TIMEOUT_MS whatever happens.
 */
/** Show the scene anyway after this long (ms), so a stalled load never leaves a blank page. */
export const SCENE_REVEAL_TIMEOUT_MS = 8000;
/** Frames to render after the last load finishes before showing the canvas (lets shaders compile). */
export const SCENE_REVEAL_FRAMES = 2;

const pending = new Set<symbol>();

/** Registers a load; call the returned function once it has finished (or failed). */
export function beginSceneLoad(): () => void {
  const token = Symbol('scene load');
  pending.add(token);
  return () => pending.delete(token);
}

export function sceneLoadsPending(): number {
  return pending.size;
}

/** Hides `element` until no scene loads are pending, then shows it. `frame` defaults to requestAnimationFrame. */
export function revealWhenSceneReady(element: HTMLElement, frame: (callback: () => void) => void = callback => requestAnimationFrame(callback), now: () => number = () => performance.now()) {
  element.style.opacity = '0';
  const startedAt = now();
  let readyFrames = 0;
  const check = () => {
    readyFrames = pending.size === 0 ? readyFrames + 1 : 0;
    if (readyFrames > SCENE_REVEAL_FRAMES || now() - startedAt > SCENE_REVEAL_TIMEOUT_MS) {
      element.style.opacity = '';
      element.dataset.sceneReady = 'true';
      return;
    }
    frame(check);
  };
  frame(check);
}
