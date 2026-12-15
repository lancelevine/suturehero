/** The URL setting that keeps the chosen graphics quality across reloads. */
export const GRAPHICS_PARAM = 'graphics';

export type GraphicsQuality = 'low' | 'standard';

/** Reads the graphics quality from a URL setting value; anything but "low" is standard. */
export function graphicsQualityFromParam(value: string | null): GraphicsQuality {
  return value === 'low' ? 'low' : 'standard';
}

/** Writes the graphics quality into the page URL without adding a history entry. */
function rememberQuality(quality: GraphicsQuality) {
  const url = new URL(location.href);
  url.searchParams.set(GRAPHICS_PARAM, quality);
  history.replaceState(null, '', url);
}

/** What the graphics selector reads and changes. */
export interface GraphicsQualityDeps {
  select: HTMLSelectElement;
  /** The element that fires `suturehero:graphics-recovered` after the renderer falls back to low graphics. */
  viewport: Element;
  setFastGraphics(fast: boolean): void;
  params: URLSearchParams;
}

/**
 * Graphics quality selector (moved out of main.ts unchanged, 2026-12-15): starts from `?graphics=low`, applies a
 * change at once and keeps it in the URL. When the scene recovers from a lost graphics context it switches itself to
 * low graphics (`src/scene/createScene.ts`), so the selector and URL follow.
 */
export function mountGraphicsQuality(deps: GraphicsQualityDeps) {
  deps.select.value = graphicsQualityFromParam(deps.params.get(GRAPHICS_PARAM));
  deps.setFastGraphics(deps.select.value === 'low');
  deps.select.addEventListener('change', () => {
    deps.setFastGraphics(deps.select.value === 'low');
    rememberQuality(graphicsQualityFromParam(deps.select.value));
  });
  deps.viewport.addEventListener('suturehero:graphics-recovered', () => {
    deps.select.value = 'low';
    rememberQuality('low');
  });
}
