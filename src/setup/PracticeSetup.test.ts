import {describe,expect,it} from 'vitest';
import {GUIDED_NEEDLES,NEEDLES,SUTURES,resolveSetup} from './PracticeSetup';
it('resolves common needle and material profiles and falls back on unknown values',()=>{
 expect(resolveSetup('?needle=sh&suture=nylon').needle.tip).toBe('taper');expect(resolveSetup('?needle=ct1').needle.arc).toBe(Math.PI);
 expect(resolveSetup('?needle=missing&suture=missing').needle.id).toBe('ps2');
 expect(resolveSetup('',{trainerDefault:true}).needle.id).toBe('trainer');expect(resolveSetup('?environment=microsurgery',{trainerDefault:true}).needle.id).toBe('ps2');
 expect(NEEDLES.find(p=>p.id==='trainer')!.arc).toBeLessThan(NEEDLES.find(p=>p.id==='ps2')!.arc);
 expect(new Set(SUTURES.map(p=>p.color)).size).toBe(SUTURES.length);expect(new Set(SUTURES.map(p=>p.drag)).size).toBe(SUTURES.length);
 // Every needle used by the guided exercise clears its bite; the Sandbox trainer is shorter on purpose (see PracticeSetup.ts).
 for(const p of GUIDED_NEEDLES){const depth=Math.min(.18,p.radius*.6),start=Math.asin((p.radius-depth)/p.radius);expect(Math.PI-2*start).toBeLessThan(p.arc);expect(p.radius).toBeGreaterThan(.2);}
});

import { resolveSetup as resolveSetupFor, UNDERMINED_GAP_FACTOR } from './PracticeSetup';
it('undermining shrinks the wound gap', () => {
  const plain = resolveSetupFor('?site=back').skin.gap!;
  const freed = resolveSetupFor('?site=back&undermined=1').skin;
  expect(freed.gap).toBeCloseTo(plain * UNDERMINED_GAP_FACTOR, 9);
  expect(freed.undermined).toBe(true);
});
describe('default suture',()=>{
 it('is light black nylon in the browser and Prolene in tests',()=>{
  const browser=resolveSetup('',{trainerDefault:true}).suture;
  expect(browser.id).toBe('nylon');
  expect(browser.weight).toBeLessThan(.5);
  expect(resolveSetup('').suture.id).toBe('prolene');
  expect(resolveSetup('?suture=prolene',{trainerDefault:true}).suture.weight).toBe(1);
 });
});
