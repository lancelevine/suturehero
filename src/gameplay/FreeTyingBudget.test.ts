import {expect,it,vi} from 'vitest';
import {Instrument} from '../instruments/Instrument';
import {FreeKnotPractice,MAX_TIME_STEPS,MAX_TIME_STEPS_REWORK} from './FreeKnotPractice';
// Real-time stepping (default since 2026-11-30) runs a 0.05 s frame in full (6 steps of 1/120 s, cap
// MAX_TIME_STEPS_REWORK = 8); the old mode capped every frame at MAX_TIME_STEPS (4).
it.each([true,false])('bounds catch-up work on slow frames while still applying the latest grasp pose (real time: %s)',realtime=>{
 const tools=[new Instrument('left',0),new Instrument('right',0)],model=new FreeKnotPractice();model.realtimeStepping=realtime;model.begin(tools,'auto');
 const perFrame=realtime?Math.min(6,MAX_TIME_STEPS_REWORK):MAX_TIME_STEPS;
 const advance=vi.spyOn(model.long,'advance');
 for(let i=0;i<8;i++){
  tools[0].root.position.x+=.01;model.update(.05,tools);
  const grip=model.grips.get('left')!,target=tools[0].root.localToWorld(grip.local.clone());
  expect(model.long.points[grip.index].distanceTo(target)).toBeLessThan(1e-8);
  // A 0.05 s frame needs 6 steps of 1/120 s; catch-up stays bounded at MAX_TIME_STEPS (4 since 2026-11-26).
  expect(advance).toHaveBeenCalledTimes((i+1)*perFrame);
 }
});
