/**
 * An exercise button that switches on and off in place (no reload): shows its state, and records it in the
 * address as `exercise=<value>` so a reload keeps it. Used for the endurance, unequal-edges and landmark exercises.
 * Each button keeps its own state, as before (turning one on does not turn another off).
 */
export interface ExerciseToggle {
  /** The exercise's value of the `exercise` address setting. */
  value: string;
  labelOn: string;
  labelOff: string;
}

export function mountExerciseToggle(button: HTMLButtonElement, opts: ExerciseToggle, win: Window = window) {
  let on = new URL(win.location.href).searchParams.get('exercise') === opts.value;
  const show = () => {
    button.setAttribute('aria-pressed', String(on));
    button.textContent = on ? opts.labelOn : opts.labelOff;
  };
  show();
  button.addEventListener('click', () => {
    on = !on;
    const url = new URL(win.location.href);
    if (on) url.searchParams.set('exercise', opts.value);
    else url.searchParams.delete('exercise');
    win.history.replaceState(null, '', url);
    show();
    button.blur();
  });
  return { on: () => on };
}
