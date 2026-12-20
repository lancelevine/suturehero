import { BODY_SITES } from '../environments/bodySites';

/**
 * Practice-setup restart (moved out of main.ts, 2026-12-20). Changing a setup control reloads the
 * page with every choice in the address, so the new setup starts cleanly.
 */

/** The body-site sliders, as stored in the address (each × standard). */
export const SITE_SLIDER_FIELDS = [
  ['thick', 'thickness'],
  ['tough', 'toughness'],
  ['tension', 'tension'],
] as const;

export interface SetupChoices {
  skin: string;
  needle: string;
  suture: string;
  size: string;
  environment: string;
  target: string;
  technique: string;
  knot: string;
  /** The chosen body site and its slider values (× standard), or undefined for a skin type only. */
  site?: { id: string; thick: number; tough: number; tension: number };
}

/** The address that restarts the practice with these choices. */
export function setupRestartUrl(href: string, choices: SetupChoices): string {
  const url = new URL(href);
  url.searchParams.set('skin', choices.skin);
  url.searchParams.set('needle', choices.needle);
  url.searchParams.set('suture', choices.suture);
  url.searchParams.set('size', choices.size);
  url.searchParams.set('environment', choices.environment);
  url.searchParams.set('target', choices.target);
  url.searchParams.set('technique', choices.technique);
  url.searchParams.set('knot', choices.knot);
  if (choices.site) {
    url.searchParams.set('site', choices.site.id);
    for (const [key] of SITE_SLIDER_FIELDS) url.searchParams.set(key, String(choices.site[key]));
  } else {
    for (const key of ['site', 'thick', 'tough', 'tension']) url.searchParams.delete(key);
  }
  return url.href;
}

export interface SetupControls {
  skin: HTMLSelectElement;
  needle: HTMLSelectElement;
  material: HTMLSelectElement;
  size: HTMLSelectElement;
  micro: HTMLSelectElement;
  technique: HTMLSelectElement;
  knotEngine: HTMLSelectElement;
}

type SiteValues = { id: string; thickness: number; toughness: number; tension: number };

/** Wire the setup controls and body-site sliders to restart the practice; returns the restart function. */
export function mountPracticeSetupRestart(
  controls: SetupControls,
  options: { environment: () => string; currentSite: SiteValues | undefined; navigate?: (href: string) => void },
) {
  const siteSelect = document.querySelector<HTMLSelectElement>('#body-site')!;
  const siteSlider = (key: string) => document.querySelector<HTMLInputElement>(`#site-${key}`)!;
  const navigate = options.navigate ?? ((href: string) => location.assign(href));
  const restart = () => {
    const sliderValue = (key: string) => Number(siteSlider(key).value) / 100;
    navigate(
      setupRestartUrl(location.href, {
        skin: controls.skin.value,
        needle: controls.needle.value,
        suture: controls.material.value,
        size: controls.size.value,
        environment: options.environment(),
        target: controls.micro.value,
        technique: controls.technique.value,
        knot: controls.knotEngine.value,
        site: siteSelect.value ? { id: siteSelect.value, thick: sliderValue('thick'), tough: sliderValue('tough'), tension: sliderValue('tension') } : undefined,
      }),
    );
  };
  // Picking a site loads its preset values; a slider change restarts with the override.
  const current = options.currentSite;
  siteSelect.value = current?.id ?? '';
  document.querySelector<HTMLElement>('#site-sliders')!.hidden = !current;
  for (const [key, field] of SITE_SLIDER_FIELDS) {
    const input = siteSlider(key);
    const value = current ? current[field] : 1;
    input.value = String(Math.round(value * 100));
    document.querySelector(`#site-${key}-value`)!.textContent = `${value.toFixed(2)}×`;
    input.addEventListener('change', restart);
  }
  siteSelect.addEventListener('change', () => {
    const site = BODY_SITES.find((s) => s.id === siteSelect.value);
    if (site) for (const [key, field] of SITE_SLIDER_FIELDS) siteSlider(key).value = String(Math.round(site[field] * 100));
    restart();
  });
  for (const select of [controls.technique, controls.knotEngine, controls.skin, controls.needle, controls.material, controls.size]) select.addEventListener('change', restart);
  return restart;
}
