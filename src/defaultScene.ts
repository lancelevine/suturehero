/**
 * Default practice scene (Lance, 2026-12-06): with no settings in the address, the practice page opens on
 * the real hand model with the pad following the hand's skin. Runs before main.ts (index.html loads it
 * first), because many modules read the address when they load.
 *
 * Automated browser checks (navigator.webdriver) keep the old flat pad, so the existing checks keep testing
 * what they were written for; `scene=pad` also opens the flat pad. A randomly generated wound joins this
 * default once complex wounds are cut into the pad.
 */
export const DEFAULT_SCENE_PARAMS = { caseBuilder: '1', bodyModel: 'mesh', site: 'hand', skinShape: 'field' } as const;

export function defaultSceneSearch(search: string, automated: boolean) {
  if (automated || search.replace(/^\?/, '') !== '') return null;
  return `?${new URLSearchParams(DEFAULT_SCENE_PARAMS).toString()}`;
}

const nextSearch = typeof location === 'undefined' ? null : defaultSceneSearch(location.search, Boolean(navigator.webdriver));
if (nextSearch) history.replaceState(history.state, '', `${location.pathname}${nextSearch}${location.hash}`);
