import { BODY_SITES } from '../environments/bodySites';
import { caseBuilderRequested, siteBase } from '../environments/siteBase';
import { WOUND_HALF_LENGTHS, woundLengthRequested, type WoundLength } from '../gameplay/woundLength';
import { SCENE_MM_PER_UNIT } from '../setup/sceneScale';

/** Wound choices in the case builder; the value is the existing `?wound=` switch ('' = clean cut). */
export const CASE_WOUNDS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '', label: 'Clean cut' },
  { value: 'jagged', label: 'Jagged laceration' },
  { value: 'stellate', label: 'Stellate wound' },
  { value: 'ellipse', label: 'Elliptical excision' },
  { value: 'dogear', label: 'Dog-ear trainer (short ellipse)' },
];

/** Incision lengths (gameplay/woundLength.ts), labelled in mm at 27 mm per scene unit. */
export const CASE_LENGTHS: ReadonlyArray<readonly [WoundLength, string]> = (['short', 'standard', 'long'] as const).map((value) => [value, `${value[0].toUpperCase()}${value.slice(1)} · ${Math.round(2 * WOUND_HALF_LENGTHS[value] * SCENE_MM_PER_UNIT)} mm`] as const);

/** One-line description of the chosen case. */
export function describeCase(siteId: string | undefined, wound: string, curved: boolean) {
  const site = BODY_SITES.find((s) => s.id === siteId);
  const woundLabel = CASE_WOUNDS.find((w) => w.value === wound)?.label ?? 'Clean cut';
  return `${site ? site.label : 'Standard skin'} · fat, ${siteBase(siteId)}, bone below · ${woundLabel}${curved ? ' · curved' : ''}`;
}

/**
 * Case builder panel (Lance, 2026-12-02; `?caseBuilder=1`): one place in Setup to pick the body site,
 * wound type, incision length and site shape, with a summary of the case. Moves the existing Body site field into it;
 * wound type and shape set the existing URL switches (`wound`, `siteCurvature`) and reload, as the
 * separate wound buttons do. The tissue layers and base layer follow the site (environments/siteBase.ts).
 */
export function mountCaseBuilder(doc: Document = document, location: Location = window.location, enabled = caseBuilderRequested(location.search)) {
  if (!enabled) return null;
  const siteField = doc.getElementById('body-site')?.closest('label');
  if (!siteField?.parentElement) return null;
  const params = new URLSearchParams(location.search);
  const section = doc.createElement('fieldset');
  section.className = 'case-builder';
  const legend = doc.createElement('legend');
  legend.textContent = 'Case';
  const summary = doc.createElement('p');
  summary.className = 'case-summary';
  const reloadWith = (key: string, value: string) => {
    const url = new URL(location.href);
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
    location.assign(url.href);
  };
  const woundLabel = doc.createElement('label');
  woundLabel.textContent = 'Wound ';
  const wound = doc.createElement('select');
  wound.id = 'case-wound';
  for (const w of CASE_WOUNDS) {
    const option = doc.createElement('option');
    option.value = w.value;
    option.textContent = w.label;
    wound.append(option);
  }
  wound.value = params.get('wound') ?? '';
  wound.addEventListener('change', () => reloadWith('wound', wound.value));
  woundLabel.append(wound);
  const lengthLabel = doc.createElement('label');
  lengthLabel.textContent = 'Length ';
  const length = doc.createElement('select');
  length.id = 'case-length';
  for (const [value, label] of CASE_LENGTHS) {
    const option = doc.createElement('option');
    option.value = value;
    option.textContent = label;
    length.append(option);
  }
  length.value = woundLengthRequested(location.search);
  length.addEventListener('change', () => reloadWith('woundLength', length.value === 'standard' ? '' : length.value));
  lengthLabel.append(length);
  const shapeLabel = doc.createElement('label');
  const shape = doc.createElement('input');
  shape.type = 'checkbox';
  shape.id = 'case-curved';
  shape.checked = params.get('siteCurvature') === '1';
  shape.addEventListener('change', () => reloadWith('siteCurvature', shape.checked ? '1' : ''));
  shapeLabel.append(shape, ' Curved site shape');
  // Top of the Setup panel (after its <summary>), since the case is the first choice to make.
  const panel = siteField.closest('details');
  const panelSummary = panel?.querySelector(':scope > summary');
  if (panelSummary) panelSummary.after(section);
  else siteField.parentElement.insertBefore(section, siteField);
  section.append(legend, siteField, woundLabel, lengthLabel, shapeLabel, summary);
  const siteSelect = doc.getElementById('body-site') as HTMLSelectElement | null;
  const refresh = () => {
    summary.textContent = describeCase(siteSelect?.value || undefined, wound.value, shape.checked);
  };
  siteSelect?.addEventListener('change', refresh);
  refresh();
  // main.ts fills in the saved site just after mounting: refresh once that has happened.
  setTimeout(refresh, 0);
  return section;
}
