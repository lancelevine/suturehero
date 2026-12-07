import { downloadText } from './traineeExport';

/**
 * Feedback mode for Lance (2026-12-05; `?feedback=1`): a panel listing the features built behind
 * switches, each with a "Try it" link (turns the switch on), a 1–5 rating and a comment. Ratings are
 * kept in this browser (FEEDBACK_STORAGE_KEY) and exported as a JSON file to send back to the
 * developer, so the agents can decide which switches become the default. Off unless asked.
 */
export const FEEDBACK_STORAGE_KEY = 'suturehero.featureFeedback.v1';

export interface SwitchedFeature {
  id: string;
  label: string;
  /** URL parameters that turn it on. */
  params: Record<string, string>;
  build: string;
}

export const SWITCHED_FEATURES: readonly SwitchedFeature[] = [
  { id: 'caseBuilder', label: 'Case builder: body part, tissue layers, length', params: { caseBuilder: '1' }, build: '0.368–0.370' },
  { id: 'restingThread', label: 'Resting thread no longer coils (on by default; try it shows the old rule)', params: { threadStiff: '0' }, build: '0.367' },
  { id: 'siteCurvature', label: 'Curved body sites', params: { caseBuilder: '1', siteCurvature: '1' }, build: '0.365, 0.371' },
  { id: 'knotSlide', label: 'Slide a finished knot off the incision', params: { knotSlide: '1' }, build: '0.366, 0.372' },
  { id: 'dogEars', label: 'Dog-ears and the dog-ear trainer', params: { caseBuilder: '1', wound: 'dogear', dogEars: '1' }, build: '0.373' },
  { id: 'sutureMemory', label: 'Suture memory (Prolene curl)', params: { sutureMemory: '1' }, build: '0.374' },
  { id: 'slipKnot', label: 'Slip knot conversion', params: { slipKnot: '1' }, build: '0.361' },
  { id: 'needleDrag', label: 'Cutting needles in vessels (microsurgery)', params: { needleDrag: '1', environment: 'microsurgery' }, build: '0.362' },
  { id: 'movingWound', label: 'Moving wound', params: { movingWound: '1' }, build: '0.363' },
  { id: 'threadTangle', label: 'Thread tangling', params: { threadTangle: '1' }, build: '0.360' },
  { id: 'buriedStitch', label: 'Buried dermal stitch and two-layer closure (bite from inside the wound)', params: { buriedStitch: '1' }, build: '0.426–0.429' },
  { id: 'vesselMismatch', label: 'Vessel size mismatch (smaller right end, microsurgery)', params: { vesselMismatch: '1', environment: 'microsurgery' }, build: '0.430–0.431' },
  { id: 'woundSurface', label: 'Straight wound as one cut skin surface (Sandbox only)', params: { woundSurface: 'cut', scene: 'pad' }, build: '0.425' },
  { id: 'stellateTip', label: 'Stellate wound with tip-stitch grading', params: { woundShape: 'stellate' }, build: '0.424' },
  { id: 'endToSide', label: 'End-to-side anastomosis (heel and toe, recipient clamps, patency)', params: { endToSide: '1', environment: 'microsurgery' }, build: '0.436–0.445' },
  { id: 'lockThread', label: 'Locked running stitch: thread drawn through each lock loop (Sandbox)', params: { lockThread: '1' }, build: '0.450' },
];

export interface FeatureRating {
  rating: number | null;
  comment: string;
}

export type FeedbackRecord = Record<string, FeatureRating>;

export function feedbackRequested(search: string = (globalThis as { location?: { search?: string } }).location?.search ?? '') {
  return new URLSearchParams(search).get('feedback') === '1';
}

/** The page URL with a feature's switches on (feedback mode kept on). */
export function tryUrl(href: string, feature: SwitchedFeature) {
  const url = new URL(href);
  for (const [key, value] of Object.entries(feature.params)) url.searchParams.set(key, value);
  url.searchParams.set('feedback', '1');
  return url.href;
}

export function loadFeedback(storage: Pick<Storage, 'getItem'> | null): FeedbackRecord {
  try {
    const parsed = JSON.parse(storage?.getItem(FEEDBACK_STORAGE_KEY) ?? '{}') as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as FeedbackRecord) : {};
  } catch {
    return {};
  }
}

/** The exported file: dates only, no names. */
export function feedbackExport(record: FeedbackRecord, build: string, date: Date = new Date()) {
  return {
    kind: 'suturehero-feature-feedback',
    version: 1,
    build,
    date: date.toISOString().slice(0, 10),
    features: SWITCHED_FEATURES.map((f) => ({ id: f.id, label: f.label, build: f.build, rating: record[f.id]?.rating ?? null, comment: record[f.id]?.comment ?? '' })),
  };
}

export function mountFeatureFeedback(build: string, doc: Document = document, location: Location = window.location, storage: Storage | null = safeStorage()) {
  if (!feedbackRequested(location.search)) return null;
  const record = loadFeedback(storage);
  const save = () => {
    try {
      storage?.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Private window or blocked storage: ratings last until the page closes.
    }
  };
  // A collapsible box so it can be folded away while trying a feature.
  const panel = doc.createElement('details');
  panel.className = 'feature-feedback';
  panel.open = true;
  const heading = doc.createElement('summary');
  heading.textContent = 'Rate new features';
  panel.append(heading);
  for (const feature of SWITCHED_FEATURES) {
    const entry = (record[feature.id] ??= { rating: null, comment: '' });
    const row = doc.createElement('div');
    row.className = 'feature-feedback-row';
    row.dataset.feature = feature.id;
    const title = doc.createElement('a');
    title.href = tryUrl(location.href, feature);
    title.textContent = `${feature.label} · try it`;
    const rating = doc.createElement('select');
    rating.setAttribute('aria-label', `Rating for ${feature.label}`);
    for (const value of ['', '1', '2', '3', '4', '5']) {
      const option = doc.createElement('option');
      option.value = value;
      option.textContent = value ? `${value} / 5` : 'Not rated';
      rating.append(option);
    }
    rating.value = entry.rating ? String(entry.rating) : '';
    rating.addEventListener('change', () => {
      entry.rating = rating.value ? Number(rating.value) : null;
      save();
    });
    const comment = doc.createElement('textarea');
    comment.rows = 2;
    comment.placeholder = 'What works, what looks wrong?';
    comment.value = entry.comment;
    comment.addEventListener('input', () => {
      entry.comment = comment.value;
      save();
    });
    row.append(title, rating, comment);
    panel.append(row);
  }
  const exportButton = doc.createElement('button');
  exportButton.type = 'button';
  exportButton.textContent = 'Export feedback file';
  exportButton.addEventListener('click', () => downloadText(JSON.stringify(feedbackExport(record, build), null, 2), 'application/json', `suturehero-feedback-${new Date().toISOString().slice(0, 10)}.json`));
  panel.append(exportButton);
  doc.body.append(panel);
  return panel;
}

function safeStorage(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}
