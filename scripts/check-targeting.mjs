// Needle targeting drill (2026-11-30): ?exercise=targeting shows target rings, grades a real free pass and
// advances the highway. Needs `npm run dev` (development-only window.__sutureHeroSandbox hook).
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(new URL('?environment=skin&exercise=targeting',process.env.SUTURE_TEST_URL??'http://127.0.0.1:5173/').href,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__sutureHeroSandbox,{},{timeout:20000});
  // Drive the needle driver (holding the needle) about the needle's curve centre, one step per frame, like a real wrist turn.
  const drive=(z,steps,shove)=>page.evaluate(async([z,steps,shove])=>{
    const {session,needle,tools,grasp,heldDisplay}=window.__sutureHeroSandbox,right=tools[1],T=needle.root.position.constructor,Q=needle.root.quaternion.constructor;
    const centre=new T(0,.41+.2,z);
    heldDisplay.restore();
    grasp.release();
    needle.root.position.copy(centre);needle.root.quaternion.setFromAxisAngle(new T(1,0,0),-Math.PI/2);needle.root.updateWorldMatrix(true,false);
    right.root.position.set(.5,1,z);right.root.quaternion.identity();right.root.updateWorldMatrix(true,false);right.openness=.1;
    grasp.attach(right);
    const step=new Q().setFromAxisAngle(new T(0,0,1),.02);
    const before=session.freePass.passes.length+session.freePass.torn.length;let entered=false,peak=0,i=0;
    for(i=0;i<steps&&session.freePass.passes.length+session.freePass.torn.length===before;i++){
      // The driver is drawn on the needle while in the skin (scene/heldInstrumentDisplay.ts): move the real hand pose.
      heldDisplay.restore();
      if(shove&&session.freePass.inTissue&&session.freePass.eyeAngle>-1.2)right.root.position.z+=.02;
      else{right.root.position.sub(centre).applyQuaternion(step).add(centre);right.root.quaternion.premultiply(step);}
      right.root.updateWorldMatrix(true,false);
      await new Promise(r=>requestAnimationFrame(r));entered||=session.freePass.inTissue;peak=Math.max(peak,session.freePass.forcing.units);
    }
    return {entered,peak,i,sandbox:session.sandbox,holder:grasp.holder?.id??null,inTissue:session.freePass.inTissue,tipY:needle.getTipPose().position.y,passes:session.freePass.passes.length,torn:session.freePass.torn.length,rents:session.freePass.rents.length};
  },[z,steps,shove]);
  const marks=()=>page.evaluate(()=>{const root=window.__sutureHeroSandbox.scene.getObjectByName('target-marks');return {current:root.children.filter(c=>c.name==='target-mark-current').map(c=>c.position.z),all:root.children.length};});
  await page.waitForFunction(()=>/Targeting 1\/6/.test(document.querySelector('#exercise-readout').textContent),{},{timeout:20000});
  const before=await marks();
  assert.equal(before.current.length,2,'entry and exit rings for the current target');
  assert.equal(before.all,6,'current target plus the next two');
  const pass=await drive(before.current[0],400,false);
  assert.equal(pass.passes,1,'a free pass completes at the first target');
  await page.waitForFunction(()=>/Targeting 2\/6/.test(document.querySelector('#exercise-readout').textContent),{},{timeout:10000});
  const readout=await page.locator('#exercise-readout').innerText();
  assert.match(readout,/(Perfect|Good|Off) · in \d+\.\d mm, out \d+\.\d mm/,readout);
  const after=await marks();
  assert.ok(after.current[0]>before.current[0],'the highway moved on to the next target');
  assert.deepEqual(errors,[]);
  console.log('Passed: targeting drill shows targets, grades a real pass ('+readout.match(/(Perfect|Good|Off) · in \d+\.\d mm, out \d+\.\d mm/)?.[0]+') and moves to the next target.');
}finally{await browser.close();}
