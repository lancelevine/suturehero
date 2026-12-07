/**
 * When the guided course is finished (moved out of main.ts's animation loop unchanged, 2026-12-07): the needle
 * is put away and the knot views and guides are hidden. Before then each keeps whatever visibility it has.
 */
export function hideWhenFinished(finished: boolean, needle: { visible: boolean }, guides: Array<{ visible: boolean }>) {
  needle.visible = !finished;
  if (!finished) return;
  for (const guide of guides) guide.visible = false;
}
