/**
 * Problem-report button (roadmap step 10, 2026-11-30): downloads a small JSON file Lance can be sent
 * when something goes wrong: build, browser, screen, page URL settings, tracking status and the most
 * recent page errors. It never includes the trainee name or ID, camera images or results.
 */
import { downloadText, exportFileName } from './traineeExport';

/** How many recent page errors to keep for a report. */
export const MAX_REPORT_ERRORS = 20;
/** Longest error message kept (characters). */
const MAX_ERROR_LENGTH = 500;

export interface ProblemReportInput {
  build: string;
  userAgent: string;
  screen: { width: number; height: number; pixelRatio: number };
  /** Page query string (settings switches), e.g. `?graphics=low`. */
  query: string;
  trackingStatus: string | null;
  errors: readonly { at: string; message: string }[];
  note: string;
  at: Date;
}

export function buildProblemReport(input: ProblemReportInput) {
  return {
    kind: 'suturehero-problem-report',
    version: 1,
    createdAt: input.at.toISOString(),
    build: input.build,
    userAgent: input.userAgent,
    screen: input.screen,
    query: input.query,
    trackingStatus: input.trackingStatus,
    note: input.note.trim(),
    errors: input.errors.slice(-MAX_REPORT_ERRORS).map((e) => ({ at: e.at, message: e.message.slice(0, MAX_ERROR_LENGTH) })),
  };
}

/** Keeps the last page errors so a report can include them. */
export function collectPageErrors(target: Window = window) {
  const errors: { at: string; message: string }[] = [];
  const keep = (message: string) => {
    errors.push({ at: new Date().toISOString(), message });
    if (errors.length > MAX_REPORT_ERRORS) errors.shift();
  };
  target.addEventListener('error', (event) => keep(String(event.message || event.error)));
  target.addEventListener('unhandledrejection', (event) => keep(String(event.reason)));
  return errors;
}

// Collect from the moment this module loads (main.ts imports it), so start-up errors are kept.
const pageErrors = typeof window === 'undefined' ? [] : collectPageErrors();

/** Adds a "Report a problem" button to `host` (the Guide panel). */
export function mountProblemReport(host: HTMLElement, build: string) {
  const errors = pageErrors;
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'problem-report';
  button.textContent = 'Report a problem';
  button.title = 'Download a small file with the build, browser and recent errors (no name, images or results) to send to the developer.';
  button.addEventListener('click', () => {
    const note = window.prompt('What went wrong? (optional)');
    // Cancel means no report.
    if (note === null) return;
    const report = buildProblemReport({
      build,
      userAgent: navigator.userAgent,
      screen: { width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio },
      query: location.search,
      trackingStatus: document.querySelector('#practice-tracking-status span')?.textContent ?? null,
      errors,
      note,
      at: new Date(),
    });
    downloadText(JSON.stringify(report, null, 2), 'application/json', exportFileName('problem-report', '', 'json'));
  });
  // After the panel's <summary>, so the button sits at the top of the panel's content.
  const summary = host.querySelector(':scope > summary');
  if (summary) summary.after(button);
  else host.prepend(button);
  return button;
}
