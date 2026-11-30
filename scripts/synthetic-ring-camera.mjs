// Synthetic 3D ring camera for browser checks and the accuracy benchmark (2026-11-30): replaces the webcam with
// src/devtools/syntheticRing.ts, an 8-face ring rendered at a known camera-frame pose (mm, x right, y down, z forward).
// Set the pose with window.__ringCamera.setPose({x,y,z},{x,y,z,w}); the frame is re-rendered every animation frame.
export async function installRingCamera(page,options={}){
 await page.addInitScript(({width,height,frameRate,instrument})=>{
  if(window!==window.top)return;
  navigator.mediaDevices.enumerateDevices=async()=>[{kind:'videoinput',deviceId:'synthetic-ring',label:'Synthetic ring camera',groupId:'test',toJSON(){return {};}}];
  navigator.mediaDevices.getUserMedia=async()=>{
   const {createRingCamera}=await import('/src/devtools/syntheticRing.ts');
   const camera=createRingCamera({width,height,instrument});
   window.__ringCamera=camera;
   const tick=()=>{camera.render();requestAnimationFrame(tick);};tick();
   const stream=camera.canvas.captureStream(frameRate);
   const track=stream.getVideoTracks()[0],settings=track.getSettings.bind(track);
   track.getSettings=()=>({...settings(),deviceId:'synthetic-ring',width,height,frameRate});
   return stream;
  };
 },{width:options.width??960,height:options.height??540,frameRate:options.frameRate??60,instrument:options.instrument??'forceps'});
}
