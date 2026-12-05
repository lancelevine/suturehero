/** How long the "pass tore out" / "cut through" message stays (ms). */
export const RECENT_EVENT_MESSAGE_MS = 3500;

/**
 * Remembers when a pass last tore out or the skin was last cut through, so the instruction line can
 * say so for a few seconds (moved out of main.ts's animation loop unchanged, 2026-12-05). Counts that
 * drop (a new session, an undo) are followed without a message.
 */
export class RecentEvents {
  tornMessageUntil = 0;
  cutMessageUntil = 0;
  private tornSeen = 0;
  private cutSeen = 0;

  update(tornCount: number, cutCount: number, now: number) {
    if (tornCount > this.tornSeen) this.tornMessageUntil = now + RECENT_EVENT_MESSAGE_MS;
    this.tornSeen = tornCount;
    if (cutCount > this.cutSeen) this.cutMessageUntil = now + RECENT_EVENT_MESSAGE_MS;
    this.cutSeen = cutCount;
    return this;
  }
}
