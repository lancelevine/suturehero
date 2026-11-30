import { modeCardViews } from '../gameplay/modeCards';
import { loadProfile, loadScores, saveProfile } from '../gameplay/drills/scoreHistory';
import './modePicker.css';

/**
 * Mode picker (2026-11-30, work order step 2): a "Modes" button in the workspace header opens a card grid
 * of every way to practise, with the current profile's drill bests and a profile name field. The camera and
 * calibration panels are untouched.
 */
export function mountModePicker(doc: Document = document) {
  // In the always-visible workspace header, before Setup; the Setup panel's own mode row is a fallback.
  const before = doc.querySelector('#workspace-setup-toggle') ?? doc.querySelector('#switch-environment');
  if (!before) return null;
  const storage = (() => { try { return localStorage; } catch { return null; } })();
  const button = doc.createElement('button');
  button.id = 'mode-picker';
  button.type = 'button';
  button.textContent = 'Modes';
  button.title = 'Choose a practice mode, drill or challenge';
  before.before(button);

  const dialog = doc.createElement('dialog');
  dialog.className = 'mode-picker';
  dialog.innerHTML = `<form method="dialog" class="mode-picker-head"><h2>Practice. Play. Get better.</h2><button class="mode-picker-close" aria-label="Close">×</button></form>
    <label class="mode-picker-profile">Profile <input id="mode-profile" maxlength="40" autocomplete="off"></label>
    <div class="mode-picker-grid"></div>`;
  doc.body.append(dialog);
  const grid = dialog.querySelector<HTMLElement>('.mode-picker-grid')!;
  const profileInput = dialog.querySelector<HTMLInputElement>('#mode-profile')!;

  const render = () => {
    const profile = loadProfile(storage);
    profileInput.value = profile;
    const base = location.href.split(/[?#]/)[0];
    const views = modeCardViews(loadScores(storage), profile, base);
    grid.replaceChildren();
    for (const group of ['Practice', 'Drills', 'Challenges'] as const) {
      const heading = doc.createElement('h3');
      heading.textContent = group;
      grid.append(heading);
      for (const card of views.filter((v) => v.group === group)) {
        const link = doc.createElement('a');
        link.className = 'mode-card';
        link.href = card.href;
        link.dataset.mode = card.id;
        const title = doc.createElement('strong');
        title.textContent = card.title;
        const blurb = doc.createElement('span');
        blurb.textContent = card.blurb;
        link.append(title, blurb);
        if (card.drill) {
          const best = doc.createElement('em');
          best.textContent = card.best ? `${'★'.repeat(card.best.stars)}${'☆'.repeat(3 - card.best.stars)} best ${card.best.score}` : 'No score yet';
          link.append(best);
        }
        grid.append(link);
      }
    }
  };

  profileInput.addEventListener('change', () => { saveProfile(storage, profileInput.value); render(); });
  button.addEventListener('click', () => { render(); dialog.showModal(); });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  return { button, dialog, render };
}
