import {expect,test} from 'vitest';
import * as THREE from 'three';
import {Instrument} from '../instruments/Instrument';
import {FreeKnotPractice} from './FreeKnotPractice';

// 0.529–0.530: with the forceps shaft colliding, the long strand can be wrapped around the forceps.
// The driver takes the long strand, the forceps takes the gold tip, the driver circles the forceps,
// and the forceps pulls the tail through the opening.
test('a throw forms when the long strand is wrapped around the forceps',()=>{
  const tools=[new Instrument('left',0),new Instrument('right',0)];
  const [forceps,driver]=tools;
  const model=new FreeKnotPractice();
  model.forcepsShaft=true;
  model.begin(tools,'auto');
  const step=()=>model.update(1/120,tools);
  const moveTo=(tool:Instrument,target:()=>THREE.Vector3,frames:number)=>{
    const start=tool.root.position.clone();
    for(let i=1;i<=frames;i++){tool.root.position.copy(start).lerp(target(),i/frames);step();}
  };
  for(let i=0;i<240;i++)step();
  const longPoint=model.long.points.at(-8)!.clone().add(new THREE.Vector3(0,0,-.05));
  moveTo(driver,()=>longPoint,200);
  driver.openness=.1;
  for(let i=0;i<30;i++)step();
  forceps.openness=.65;
  for(let i=0;i<60;i++)step();
  expect(model.gripLabel('right')).toBe('long strand');
  moveTo(forceps,()=>model.short.points.at(-1)!.clone().add(new THREE.Vector3(0,0,-.05)),240);
  forceps.openness=.1;
  for(let i=0;i<30;i++)step();
  expect(model.gripLabel('left')).toBe('short tail');
  moveTo(forceps,()=>new THREE.Vector3(0,1,-.65),240);
  moveTo(driver,()=>new THREE.Vector3(-.5,1,.55),240);
  const centre=forceps.root.position.clone();
  for(let i=0;i<=600;i++){
    const angle=i/480*Math.PI*2;
    driver.root.position.copy(centre).add(new THREE.Vector3(-.5*Math.cos(angle),.5*Math.sin(angle),1.2));
    step();
  }
  expect(model.wrapToolId).toBe('left');
  expect(model.passage.observedWraps).toBeGreaterThanOrEqual(1);
  const pullStart=forceps.root.position.clone();
  for(let i=1;i<=480;i++){forceps.root.position.copy(pullStart).add(new THREE.Vector3(0,0,1.6*i/480));step();}
  expect(['retained','seated']).toContain(model.retainedThrow.phase);
},30000);

test('the forceps is never the wrapped instrument while it holds the long strand',()=>{
  const tools=[new Instrument('left',0),new Instrument('right',0)];
  const model=new FreeKnotPractice();
  model.forcepsShaft=true;
  model.begin(tools,'auto');
  const [forceps]=tools;
  const centre=forceps.root.position.clone();
  // The forceps keeps the long strand (as at the start) and circles; the strand leaving its own jaws must not count.
  for(let i=0;i<=480;i++){
    const angle=i/480*Math.PI*2;
    forceps.root.position.copy(centre).add(new THREE.Vector3(.3*Math.cos(angle)-.3,.3*Math.sin(angle),0));
    model.update(1/120,tools);
    expect(model.wrapToolId).toBe('right');
  }
},30000);
