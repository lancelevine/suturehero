// Slack thread (rework switch `?slackThread=1`, 2026-12-14): thread pulled out of a pass stays out, so a
// real loop lies at the exit; passing the needle under that loop between two bites is read from the
// simulated thread (src/suture/threadLoopTopology.ts) as a locked running stitch. Going over it is not.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
const base=process.env.SUTURE_TEST_URL??'http://127.0.0.1:5173/';
try{
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const open=async()=>{await page.goto(base+'?slackThread=1',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__sutureHeroSandbox,{},{timeout:30000});};
  // Same wrist-turn drive as check-running-lock: one free pass at z.
  const drive=(z)=>page.evaluate(async(z)=>{
    const {session,needle,tools,grasp,heldDisplay}=window.__sutureHeroSandbox,right=tools[1],T=needle.root.position.constructor,Q=needle.root.quaternion.constructor;
    const centre=new T(0,.41+.2,z);heldDisplay.restore();grasp.release();
    needle.root.position.copy(centre);needle.root.quaternion.setFromAxisAngle(new T(1,0,0),-Math.PI/2);needle.root.updateWorldMatrix(true,false);
    right.root.position.set(.5,1,z);right.root.quaternion.identity();right.root.updateWorldMatrix(true,false);right.openness=.1;grasp.attach(right);
    const step=new Q().setFromAxisAngle(new T(0,0,1),.02);const before=session.freePass.passes.length;
    for(let i=0;i<400&&session.freePass.passes.length===before;i++){heldDisplay.restore();right.root.position.sub(centre).applyQuaternion(step).add(centre);right.root.quaternion.premultiply(step);right.root.updateWorldMatrix(true,false);await new Promise(r=>requestAnimationFrame(r));}
    return session.freePass.passes.length;
  },z);
  // Moves the needle eye (where the thread leaves the needle) along a path relative to the newest exit.
  const gesture=(path)=>page.evaluate(async(path)=>{
    const {session,needle,grasp,heldDisplay}=window.__sutureHeroSandbox;
    heldDisplay.restore();grasp.release();
    const exit=session.freePass.passes.at(-1).exit,T=exit.constructor;
    needle.root.quaternion.identity();needle.root.updateWorldMatrix(true,false);
    const frame=()=>new Promise(r=>requestAnimationFrame(r));
    const eye=()=>{needle.root.updateWorldMatrix(true,false);return needle.points[0].clone().applyMatrix4(needle.root.matrixWorld);};
    const STEPS=20,exterior=[];
    for(const [x,y,z,settle] of path){
      const from=eye(),to=new T(exit.x+x,exit.y+y,exit.z+z);
      for(let i=1;i<=STEPS;i++){needle.root.position.add(from.clone().lerp(to,i/STEPS).sub(eye()));needle.root.updateWorldMatrix(true,false);await frame();}
      for(let i=0;i<(settle??0);i++)await frame();
      exterior.push(needle.strand.points.findIndex(p=>p.distanceTo(exit)<.02));
    }
    return exterior;
  },path);
  // Pull thread out, come back (slack stays out), go round to the far side, then under or over the loop.
  const readout=(pattern,label)=>page.waitForFunction((source)=>new RegExp(source).test(document.querySelector('#exercise-readout').textContent),pattern.source,{timeout:30000}).catch(async error=>{throw new Error(label+': '+await page.evaluate(()=>document.querySelector('#exercise-readout').textContent));});
  const roundThe=(height)=>[[.8,.4,0,15],[.25,.35,0,20],[0,.5,0,10],[-.3,.3,0],[-.3,height,0],[.05,height,-.1],[.3,.3,-.3,15]];
  await open();
  assert.equal(await drive(.25),1,'first pass completes');
  const exterior=await gesture(roundThe(.03));
  assert.ok(exterior[1]>=exterior[0]-1,`slack stays out when the needle comes back (exit at strand point ${exterior[0]} then ${exterior[1]})`);
  assert.equal(await drive(-.25),2,'second pass completes');
  await readout(/Locked running: 1\/1 stitches locked/,'under the loop should lock');
  await open();
  assert.equal(await drive(.25),1);
  await gesture(roundThe(.3));
  assert.equal(await drive(-.25),2);
  await readout(/Running stitch: 0\/1 stitches locked/,'over the loop should not lock');
  assert.deepEqual(errors,[]);
  console.log('Slack thread: pulled-out thread stays out; needle under the loop reads as a locked stitch from the thread itself, over it as unlocked.');
}finally{await browser.close();}
