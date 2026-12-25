// Assisted tying (gameplay/assistedTie.ts, build 0.559): in the Free tying lab with assisted mode on (the
// default), simulated instrument movements (wrap the forceps around the driver, close the driver at the
// tail, pull apart) form a surgeon's start and an opposing throw, and the instruction line follows the steps.
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:1180}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.SUTURE_TEST_URL??'http://127.0.0.1:5173/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__sutureHeroSandbox?.session);
  await page.getByRole('button',{name:'Reset practice',exact:true}).click();
  await page.getByRole('button',{name:'Free tying lab',exact:true}).click();
  await page.waitForFunction(()=>window.__sutureHeroSandbox.session.freeKnot.active);
  assert.equal(await page.evaluate(()=>window.__sutureHeroSandbox.session.assisted),true,'assisted mode is the default');
  await page.waitForFunction(()=>document.querySelector('#exercise-readout').textContent.includes('wrap the long thread'),{},{timeout:15000});
  // One throw driven frame by frame through the session (the page's own frame loop also runs; poses are set each step).
  const tieThrow=(turns,direction)=>page.evaluate(async([turns,direction])=>{
    const {session,tools}=window.__sutureHeroSandbox,left=tools.find(t=>t.id==='left'),right=tools.find(t=>t.id==='right');
    const V=right.root.position.constructor,frame=()=>new Promise(r=>requestAnimationFrame(r));
    const tail=session.freeKnot.exit.clone().add(new V(0,.3,0)),driver=new V(tail.x+.6,tail.y+.4,tail.z);
    const pose=async(tool,at,open)=>{tool.root.position.copy(at).sub(new V(0,0,.05));tool.root.quaternion.identity();tool.root.updateWorldMatrix(true,false);tool.openness=open;};
    const set=async(d,dOpen,f,fOpen)=>{await pose(right,d,dOpen);await pose(left,f,fOpen);session.update(1/60);await pose(right,d,dOpen);await pose(left,f,fOpen);};
    for(let i=0;i<=turns*48;i++){const a=direction*i/48*Math.PI*2;await set(driver,1,driver.clone().add(new V(Math.cos(a)*.35,0,Math.sin(a)*.35)),0)}
    const forceps=tail.clone().add(new V(-.5,0,0));
    for(let i=0;i<10;i++)await set(tail,0,forceps,0);
    for(let i=1;i<=40;i++)await set(tail.clone().add(new V(i*.03,0,0)),0,forceps.clone().add(new V(-i*.03,0,0)),0);
    for(let i=0;i<50;i++)await set(tail,1,forceps,0);
    await frame();
    return session.assistedTie.throws.map(t=>[t.wraps,t.direction]);
  },[turns,direction]);
  assert.deepEqual(await tieThrow(2,1),[[2,1]],'double wrap seats the surgeon\'s start');
  assert.match(await page.locator('#exercise-readout').innerText(),/Throw 2/);
  assert.deepEqual(await tieThrow(1,-1),[[2,1],[1,-1]],'opposing single wrap seats the lock');
  assert.deepEqual(errors,[]);
  console.log('Assisted tie: surgeon\'s start and opposing throw formed from instrument movements.');
} finally {await browser.close();}
