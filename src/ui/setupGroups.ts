/** Groups the practice setup's buttons under small headings (Mode, Wound, Exercises) so the long
 * list stays readable. Buttons are moved by id; any not found are skipped. */
export const SETUP_GROUPS: ReadonlyArray<{ title: string; ids: readonly string[] }> = [
  { title: 'Mode', ids: ['switch-environment', 'exam-mode', 'case-scenario', 'daily-challenge', 'complications', 'left-handed'] },
  { title: 'Wound', ids: ['jagged-wound', 'stellate-wound', 'undermine'] },
  { title: 'Exercises', ids: ['landmark-exercise', 'unequal-exercise', 'endurance-exercise', 'thickness-exercise', 'corner-exercise', 'purse-exercise'] },
];

export function groupSetupButtons(container: Element, doc: Document = document) {
  const groups = SETUP_GROUPS.map(({ title, ids }) => {
    const buttons = ids.map((id) => doc.getElementById(id)).filter((b): b is HTMLElement => !!b);
    if (!buttons.length) return null;
    const group = doc.createElement('div');
    group.className = 'setup-group';
    const heading = doc.createElement('span');
    heading.className = 'setup-group-title';
    heading.textContent = title;
    const row = doc.createElement('div');
    row.className = 'setup-group-buttons';
    row.append(...buttons);
    group.append(heading, row);
    return group;
  }).filter((g): g is HTMLDivElement => !!g);
  container.prepend(...groups);
  return groups.length;
}
