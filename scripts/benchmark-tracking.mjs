// Tracking accuracy and latency benchmark (2026-11-30, work order step 3). Single camera, synthetic 3D ring camera
// (scripts/synthetic-ring-camera.mjs): the forceps ring is rendered at known camera-frame poses and the app's tracked
// pose is compared with the truth. Results are synthetic only (ideal pinhole camera, the app's default intrinsics):
// they show the tracking algorithm's own error, not a real camera's.
// Needs the dev server: SUTURE_TEST_URL=http://127.0.0.1:5173/ node scripts/benchmark-tracking.mjs [out.json]
// BENCH_QUERY adds settings to the tracking page address, e.g. BENCH_QUERY=cornerRefine=harris or edgeGamma=1.
import {chromium} from 'playwright-core';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {installRingCamera} from './synthetic-ring-camera.mjs';

const DISTANCES_MM=[200,300,400,500];
const LATERAL_MM=[-50,0,50];
const TILTS_DEG=[0,25];
const SETTLE_MS=1200;
/** Hand tremor while settling (mm, sideways): keeps the app's stationary hold from freezing an old distance. */
const JITTER_MM=0.4;
const LATENCY_STEP_MM=20;
const LATENCY_TRIALS=5;
const LATENCY_TIMEOUT_MS=2000;

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const arucoDir=process.env.ARUCO_LIBRARY_DIR;
 if(arucoDir)await context.route('https://cdn.jsdelivr.net/npm/js-aruco2@2.0.0/src/*',async route=>route.fulfill({contentType:'application/javascript',body:await readFile(join(arucoDir,new URL(route.request().url()).pathname.split('/').at(-1)))}));
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{try{localStorage.setItem('suturehero.trackerType','ring8');}catch{}});
 await installRingCamera(page);
 const trackingUrl=new URL('tracking.html',process.env.SUTURE_TEST_URL??'http://127.0.0.1:5173/');
 if(process.env.BENCH_QUERY)trackingUrl.search=process.env.BENCH_QUERY;
 await page.goto(trackingUrl.href);
 await page.locator('#start-camera').click();
 await page.waitForFunction(()=>window.__ringCamera&&window.__sutureHeroTracking,{},{timeout:30000});

 /** Sets the ring pose, waits, and returns tracked vs true values (all mm, camera frame). */
 const measure=(pose,settleMs)=>page.evaluate(async([pose,settleMs])=>{
  const {faceGeometry}=await import('/src/input/prismPose.ts');
  const T=await import('/node_modules/three/build/three.module.js');
  const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),pose.tiltDeg*Math.PI/180);
  window.__ringRig.setPose({x:pose.x,y:pose.y,z:pose.z},q);
  const started=performance.now();
  while(performance.now()-started<settleMs){
   const wobble=pose.jitterMm*Math.sin((performance.now()-started)/1000*2*Math.PI*8);
   window.__ringRig.setPose({x:pose.x+wobble,y:pose.y,z:pose.z},q);
   await new Promise(r=>setTimeout(r,16));
  }
  const target=window.__sutureHeroTracking.liveTargets.get('forceps'),depth=window.__sutureHeroTracking.filterMeasurements.get('forceps');
  if(!target||performance.now()-target.lastSeen>500)return {lost:true};
  const face=target.id-10;
  const center=new T.Vector3(pose.x,pose.y,pose.z);
  const faceCenter=faceGeometry(face,'ring8').center.clone().applyQuaternion(q).add(center);
  const p=target.pose.position;
  return {face,markerError:Math.hypot(p.x-faceCenter.x,p.y-faceCenter.y,p.z-faceCenter.z),markerDepthError:p.z-faceCenter.z,lateralError:Math.hypot(p.x-faceCenter.x,p.y-faceCenter.y),
   centreDistance:center.length(),distanceError:depth?depth.rawZ-center.length():null,
   // The app's depth is along the camera axis (z), not the straight-line distance (added 2026-12-20).
   centreDepthError:depth?depth.rawZ-pose.z:null,depthSource:depth?.source,reprojection:target.pose.reprojectionError};
 },[pose,settleMs]);

 const rows=[];
 for(const z of DISTANCES_MM)for(const x of LATERAL_MM)for(const tiltDeg of TILTS_DEG){
  const pose={x,y:0,z,tiltDeg,jitterMm:JITTER_MM};
  rows.push({...pose,...await measure(pose,SETTLE_MS)});
 }

 // Latency: step the ring sideways and time how long the tracked marker takes to cover half the step.
 const latencies=[];
 for(let trial=0;trial<LATENCY_TRIALS;trial++){
  const from=trial%2?LATENCY_STEP_MM:0,to=trial%2?0:LATENCY_STEP_MM;
  await measure({x:from,y:0,z:300,tiltDeg:0,jitterMm:0},SETTLE_MS);
  latencies.push(await page.evaluate(async([to,from,timeout])=>{
   const start=performance.now();window.__ringRig.setPose({x:to,y:0,z:300});
   const startX=window.__sutureHeroTracking.liveTargets.get('forceps')?.pose.position.x??from;
   while(performance.now()-start<timeout){
    const x=window.__sutureHeroTracking.liveTargets.get('forceps')?.pose.position.x;
    if(x!==undefined&&Math.abs(x-startX)>=Math.abs(to-from)/2)return performance.now()-start;
    await new Promise(r=>requestAnimationFrame(r));
   }
   return null;
  },[to,from,LATENCY_TIMEOUT_MS]));
 }

 const tracked=rows.filter(r=>!r.lost);
 const mean=values=>values.length?values.reduce((s,v)=>s+v,0)/values.length:null;
 const median=values=>{const v=[...values].sort((a,b)=>a-b);return v.length?v[Math.floor(v.length/2)]:null;};
 const fmt=v=>v===null||v===undefined?'—':v.toFixed(1);
 console.log('dist  x    tilt  face  marker err  depth err  lateral err  centre dist err  reproj');
 for(const r of rows)console.log(`${String(r.z).padEnd(5)} ${String(r.x).padEnd(4)} ${String(r.tiltDeg).padEnd(5)} ${r.lost?'lost':String(r.face).padEnd(5)} ${r.lost?'':`${fmt(r.markerError).padEnd(11)} ${fmt(r.markerDepthError).padEnd(10)} ${fmt(r.lateralError).padEnd(12)} ${fmt(r.distanceError).padEnd(16)} ${fmt(r.reprojection)}`}`);
 const summary={
  build:await page.evaluate(()=>window.__SUTUREHERO_BUILD__??null),settings:process.env.BENCH_QUERY??'',camera:'synthetic, single, 960x540, 35° hfov',
  posesTracked:`${tracked.length}/${rows.length}`,
  markerErrorMm:{mean:mean(tracked.map(r=>r.markerError)),max:Math.max(...tracked.map(r=>r.markerError))},
  markerDepthErrorMm:{mean:mean(tracked.map(r=>r.markerDepthError))},
  lateralErrorMm:{mean:mean(tracked.map(r=>r.lateralError))},
  centreDistanceErrorMm:{mean:mean(tracked.filter(r=>r.distanceError!==null).map(r=>r.distanceError)),meanAbs:mean(tracked.filter(r=>r.distanceError!==null).map(r=>Math.abs(r.distanceError)))},
  centreDepthErrorMm:{mean:mean(tracked.filter(r=>r.centreDepthError!==null).map(r=>r.centreDepthError)),meanAbs:mean(tracked.filter(r=>r.centreDepthError!==null).map(r=>Math.abs(r.centreDepthError)))},
  centreDistanceErrorPct:{mean:mean(tracked.filter(r=>r.distanceError!==null).map(r=>100*r.distanceError/r.centreDistance))},
  latencyMs:{median:median(latencies.filter(v=>v!==null)),samples:latencies},
  errors,
 };
 console.log(JSON.stringify(summary,null,1));
 if(process.argv[2])await writeFile(process.argv[2],JSON.stringify({summary,rows},null,1));
}finally{await browser.close();}
