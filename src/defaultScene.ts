/**
 * Default practice scene (Lance, 2026-12-06): with no settings in the address, the practice page opens on
 * the real hand model with the pad following the hand's skin. Many modules read the address when they load,
 * so the rewrite also runs as an inline script in index.html, before any module: the production bundle runs
 * shared modules before this file's code, which left phones on the flat pad (2026-12-20). The test keeps both in sync.
 *
 * Automated browser checks (navigator.webdriver) keep the old flat pad, so the existing checks keep testing
 * what they were written for; `scene=pad` also opens the flat pad.
 * The default wound is randomly generated (stellate, jagged or curved; tissue/woundLayout.ts), new each load.
 */
import { installStaleDeployReload } from './ui/staleDeployReload';
export const DEFAULT_SCENE_PARAMS = { caseBuilder: '1', bodyModel: 'mesh', site: 'hand', skinShape: 'field', woundShape: 'random' } as const;

/**
 * Camera-tracking settings that do not change the scene: adding one (e.g. `?markerContrast=local`) must
 * still open the realistic hand rather than dropping to the old scene (Lance, 2026-12-13).
 */
export const TRACKING_ONLY_PARAMS = ['markerContrast', 'stereoRotationFrame', 'monoFit', 'stereoFallback', 'cornerRefine', 'stereoDelay', 'edgeGamma', 'monoDepth', 'flowDepth'] as const;

export function defaultSceneSearch(search: string, automated: boolean) {
  if (automated) return null;
  const params = new URLSearchParams(search);
  const sceneKeys = [...params.keys()].filter(key => !(TRACKING_ONLY_PARAMS as readonly string[]).includes(key));
  if (sceneKeys.length) return null;
  const merged = new URLSearchParams(DEFAULT_SCENE_PARAMS);
  params.forEach((value, key) => merged.set(key, value));
  return `?${merged.toString()}`;
}

const nextSearch = typeof location === 'undefined' ? null : defaultSceneSearch(location.search, Boolean(navigator.webdriver));
if (nextSearch) history.replaceState(history.state, '', `${location.pathname}${nextSearch}${location.hash}`);

if (typeof window !== 'undefined') installStaleDeployReload();
