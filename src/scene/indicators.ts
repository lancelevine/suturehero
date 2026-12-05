import * as THREE from 'three';

/**
 * Guide indicators on the skin, needle and instruments (Lance 2026-12-05: "remove all the indicators
 * on the skin/needle etc by default. And have them enabled with a toggle"). Indicator objects are
 * flagged with `markIndicator` where they are built; the toggle moves everything under a flagged
 * object to INDICATOR_LAYER, which the main camera draws only while indicators are on. Each indicator
 * keeps its own show/hide logic; the layer only decides whether the camera draws it. Off by default;
 * the choice is remembered per browser. Analysis views (gap scan, tension, plan marks), drill targets
 * and exercise skin markings are not indicators and stay visible.
 */
export const INDICATOR_LAYER = 1;
/** How often newly built indicator parts are moved to the indicator layer (ms). */
export const INDICATOR_TAG_INTERVAL_MS = 300;
export const INDICATOR_STORAGE_KEY = 'suturehero.indicators.v1';

export function markIndicator<T extends THREE.Object3D>(object: T): T {
  object.userData.indicator = true;
  // Tag at once (code review 2026-12-05): parts built later are picked up by the periodic sweep.
  tagIndicators(object);
  return object;
}

/** Puts every object under a flagged indicator on INDICATOR_LAYER (and only there). */
export function tagIndicators(root: THREE.Object3D, inside = false) {
  const isIndicator = inside || root.userData.indicator === true;
  if (isIndicator) root.layers.set(INDICATOR_LAYER);
  for (const child of root.children) tagIndicators(child, isIndicator);
}

/** `?indicators=1|0` wins; otherwise the remembered choice; otherwise off. */
export function indicatorsWanted(search: string, stored: string | null) {
  const param = new URLSearchParams(search).get('indicators');
  if (param === '1' || param === '0') return param === '1';
  return stored === '1';
}

export function setIndicatorsShown(camera: THREE.Camera, shown: boolean) {
  if (shown) camera.layers.enable(INDICATOR_LAYER);
  else camera.layers.disable(INDICATOR_LAYER);
}

function readStored() {
  try {
    return localStorage.getItem(INDICATOR_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStored(shown: boolean) {
  try {
    localStorage.setItem(INDICATOR_STORAGE_KEY, shown ? '1' : '0');
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
}

/** Adds the "Indicators" button next to the view buttons and keeps the indicator layer up to date. */
export function mountIndicatorToggle(scene: THREE.Scene, camera: THREE.Camera, doc: Document = document) {
  let shown = indicatorsWanted(doc.defaultView?.location.search ?? '', readStored());
  const button = doc.createElement('button');
  button.id = 'indicators-toggle';
  button.type = 'button';
  button.title = 'Show or hide the guide marks on the skin, needle and instruments (target rings, tip markers, needle path)';
  const apply = () => {
    setIndicatorsShown(camera, shown);
    button.textContent = `Indicators: ${shown ? 'on' : 'off'}`;
    button.setAttribute('aria-pressed', String(shown));
  };
  button.addEventListener('click', () => {
    shown = !shown;
    writeStored(shown);
    apply();
  });
  apply();
  const tools = doc.querySelector('.workspace-view-tools') ?? doc.querySelector('#camera')?.parentElement;
  tools?.append(button);
  tagIndicators(scene);
  setInterval(() => tagIndicators(scene), INDICATOR_TAG_INTERVAL_MS);
  return button;
}
