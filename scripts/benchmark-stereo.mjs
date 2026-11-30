// Stereo benchmark (2026-11-30, work order step 4): two synthetic ring cameras (scripts/synthetic-ring-camera.mjs),
// parallel 60 mm baseline, matching calibration imported, stereo on. A still ring at 300/400/500 mm, then the ring
// moving like a hand (40 mm side to side, ~60 mm/s); compares the raw triangulated position with the truth.
// Synthetic only (ideal pinhole cameras): shows the stereo pipeline's own error, not a real rig's.
// SUTURE_TEST_URL=http://127.0.0.1:5173/ CAMERA2_DELAY_MS=40 BENCH_QUERY=stereoDelay=auto node scripts/benchmark-stereo.mjs [out.json]
import {chromium} from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {installRingCamera,ringCalibration} from './synthetic-ring-camera.mjs';

const DISTANCES_MM=[300,400,500];
const MOVE_SECONDS=4;
const MOVE_AMPLITUDE_MM=20;
const MOVE_HZ=.5;
const FOCAL_PX=960/(2*Math.tan(17.5*Math.PI/180));
const STEREO={rotation:[[1,0,0],[0,1,0],[0,0,1]],translationMm:[-60,0,0]};
const delayMs=Number(process.env.CAMERA2_DELAY_MS??0);

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1100}});
 if(process.env.ARUCO_LIBRARY_DIR)await context.route('https://cdn.jsdelivr.net/npm/js-aruco2@2.0.0/src/*',async r=>r.fulfill({contentType:'application/javascript',body:await readFile(join(process.env.ARUCO_LIBRARY_DIR,new URL(r.request().url()).pathname.split('/').at(-1)))}));
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{try{localStorage.setItem('suturehero.trackerType','ring8');}catch{}});
 await installRingCamera(page,{stereo:STEREO,secondDelayMs:delayMs});
 const url=new URL('tracking.html',process.env.SUTURE_TEST_URL??'http://127.0.0.1:5173/');if(process.env.BENCH_QUERY)url.search=process.env.BENCH_QUERY;
 await page.goto(url.href);
 await page.locator('#camera-select').selectOption('synthetic-ring',{force:true});await page.locator('#start-camera').click();
 await page.locator('#camera-select-2').selectOption('synthetic-ring-2',{force:true});await page.locator('#start-camera-2').evaluate(e=>e.click());
 await page.locator('#tracking-mode').selectOption('stereo',{force:true});
 await page.locator('#stereo-import').setInputFiles({name:'ring.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(ringCalibration({focalPx:FOCAL_PX,...STEREO})))});
 await page.waitForFunction(()=>document.querySelector('#stereo-geometry-status').textContent.includes('Calibration loaded'),{},{timeout:20000});
 await page.locator('#stereo-enable').evaluate(e=>{e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}));});
 const rows=[];
 for(const z of DISTANCES_MM){
  const result=await page.evaluate(async([z,seconds,amplitude,hz])=>{
   const start=performance.now(),still=[],moving=[];
   while(performance.now()-start<(1.5+seconds)*1000){
    const t=(performance.now()-start)/1000,moveT=Math.max(0,t-1.5),x=t<1.5?.4*Math.sin(t*50):amplitude*Math.sin(2*Math.PI*hz*moveT);
    window.__ringRig.setPose({x,y:0,z});
    await new Promise(r=>requestAnimationFrame(r));
    const s=window.__sutureHeroTracking.stereoPositions.get('forceps');
    if(!s?.measuredMm||performance.now()-s.lastSeen>150)continue;
    const err=Math.hypot(s.measuredMm.x-x,s.measuredMm.y,s.measuredMm.z-z);
    if(t>1&&t<1.5)still.push({err,depth:s.measuredMm.z-z});else if(moveT>1)moving.push(err);
   }
   const frames=window.__sutureHeroTracking.stereoFrames;
   return {still,moving,delayEstimateMs:frames?.delayMs??null,correlation:frames?.lastEstimate?.correlation??null};
  },[z,MOVE_SECONDS,MOVE_AMPLITUDE_MM,MOVE_HZ]);
  const sorted=[...result.moving].sort((a,b)=>a-b),pick=q=>sorted.length?sorted[Math.min(sorted.length-1,Math.floor(sorted.length*q))]:null;
  const stillDepth=result.still.length?result.still.reduce((s,v)=>s+v.depth,0)/result.still.length:null;
  rows.push({z,delayEstimateMs:result.delayEstimateMs,correlation:result.correlation,stillDepthErrorMm:stillDepth,movingSamples:sorted.length,movingMedianMm:pick(.5),movingP90Mm:pick(.9)});
 }
 const fmt=v=>v===null?'—':v.toFixed(1);
 console.log(`camera 2 delay ${delayMs} ms · ${process.env.BENCH_QUERY||'default settings'}`);
 for(const r of rows)console.log(`${r.z} mm  estimated delay ${fmt(r.delayEstimateMs)} ms  still depth err ${fmt(r.stillDepthErrorMm)}  moving: ${r.movingSamples} samples, median ${fmt(r.movingMedianMm)}, p90 ${fmt(r.movingP90Mm)} mm`);
 if(errors.length)console.log('page errors',errors);
 if(process.argv[2])await writeFile(process.argv[2],JSON.stringify({delayMs,settings:process.env.BENCH_QUERY??'',rows},null,1));
}finally{await browser.close();}
