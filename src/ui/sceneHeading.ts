/**
 * Scene heading and toolbar mode label (moved out of main.ts's animation loop unchanged, 2026-12-07).
 * `microTarget` is the microsurgery target's label, or null outside microsurgery.
 */
export function sceneHeadingText(microTarget: string | null, sandbox: boolean) {
  if (microTarget) return `${microTarget} anastomosis · one stitch`;
  return sandbox ? 'Sandbox' : 'Simple interrupted suture';
}

export function updateSceneHeading(find: (selector: string) => Element | null, microTarget: string | null, sandbox: boolean) {
  const heading = find('.scene-heading h2');
  const headingText = sceneHeadingText(microTarget, sandbox);
  if (heading && heading.textContent !== headingText) heading.textContent = headingText;
  // The toolbar's leading text node names the mode.
  const label = Array.from(find('.toolbar > span')?.childNodes ?? []).find((node) => node.nodeType === Node.TEXT_NODE && node.textContent!.trim());
  const labelText = sandbox ? ' Sandbox ' : ' Guided stitch ';
  if (label && label.textContent !== labelText) label.textContent = labelText;
}
