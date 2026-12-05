import { expect, it } from 'vitest';
import { RECENT_EVENT_MESSAGE_MS, RecentEvents } from './recentEvents';

it('times a message from each new tear or cut, and follows counts that drop', () => {
  const events = new RecentEvents();
  events.update(1, 0, 1000);
  expect(events.tornMessageUntil).toBe(1000 + RECENT_EVENT_MESSAGE_MS);
  expect(events.cutMessageUntil).toBe(0);
  events.update(1, 0, 2000);
  expect(events.tornMessageUntil).toBe(1000 + RECENT_EVENT_MESSAGE_MS);
  events.update(0, 1, 3000);
  expect(events.cutMessageUntil).toBe(3000 + RECENT_EVENT_MESSAGE_MS);
  events.update(1, 1, 4000);
  expect(events.tornMessageUntil).toBe(4000 + RECENT_EVENT_MESSAGE_MS);
});
