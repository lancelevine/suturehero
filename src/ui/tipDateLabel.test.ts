import {expect,it} from 'vitest';
import {tipDateLabel} from './tipDateLabel';
it('labels a saved tip with its date, and nothing for a missing or bad date',()=>{
 expect(tipDateLabel('2026-11-14T22:24:14.840Z')).toMatch(/^ · saved .*1[45]/);
 expect(tipDateLabel(undefined)).toBe('');
 expect(tipDateLabel('nope')).toBe('');
});
