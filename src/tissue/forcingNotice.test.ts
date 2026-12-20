import { describe, expect, it } from 'vitest';
import { ForcingNotice, forcingNoticeDelayed, NOTICE_ONSET_S } from './forcingNotice';

describe('forcing notice', () => {
  it('ignores a brief spike and shows sustained forcing', () => {
    const notice = new ForcingNotice(true);
    expect(notice.update(true, 1 / 60)).toBe(false);
    expect(notice.update(true, 1 / 60)).toBe(false);
    expect(notice.update(false, 1 / 60)).toBe(false);
    let shown = false;
    for (let t = 0; t < NOTICE_ONSET_S + 0.05; t += 1 / 60) shown = notice.update(true, 1 / 60);
    expect(shown).toBe(true);
    expect(notice.update(false, 1 / 60)).toBe(false);
  });
  it('shows at once when switched to instant', () => {
    expect(new ForcingNotice(false).update(true, 1 / 60)).toBe(true);
    expect(forcingNoticeDelayed('?forcingNotice=instant')).toBe(false);
    expect(forcingNoticeDelayed('')).toBe(true);
  });
});
