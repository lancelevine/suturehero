/** A setup button that turns a URL setting on or off and reloads the practice (a setup change
 * reloads so every module gets one consistent profile). Uses the button with `id` if the page
 * already has one, else creates it before `before`. Returns whether the setting is on. */
export interface ReloadToggle {
  id: string;
  param: string;
  value: string;
  labelOn: string;
  labelOff: string;
  title?: string;
  before?: string;
}

export function isToggleOn(search: string, param: string, value: string) {
  return new URLSearchParams(search).get(param) === value;
}

export function toggledUrl(href: string, param: string, value: string, on: boolean) {
  const url = new URL(href);
  if (on) url.searchParams.delete(param);
  else url.searchParams.set(param, value);
  return url.toString();
}

export function mountReloadToggle(opts: ReloadToggle, doc: Document = document, location: Location = window.location) {
  const on = isToggleOn(location.search, opts.param, opts.value);
  let button = doc.getElementById(opts.id) as HTMLButtonElement | null;
  if (!button) {
    button = doc.createElement('button');
    button.type = 'button';
    button.id = opts.id;
    if (opts.title) button.title = opts.title;
    doc.querySelector(opts.before ?? '#exam-mode')?.before(button);
  }
  button.textContent = on ? opts.labelOn : opts.labelOff;
  button.setAttribute('aria-pressed', String(on));
  button.addEventListener('click', () => { location.href = toggledUrl(location.href, opts.param, opts.value, on); });
  return on;
}
