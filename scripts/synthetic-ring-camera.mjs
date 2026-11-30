// Synthetic 3D ring cameras for browser checks and the accuracy benchmark (2026-11-30): replaces the webcams with
// src/devtools/syntheticRing.ts, an 8-face ring rendered at a known pose in camera 1's frame (mm, x right, y down,
// z forward). With `stereo`, a second webcam renders the same ring from camera 2 (rotation/translation as in the
// stereo calibration file). Move the ring with window.__ringRig.setPose({x,y,z},{x,y,z,w}).
export async function installRingCamera(page,options={}){
 await page.addInitScript(({width,height,frameRate,instrument,stereo,secondDelayMs})=>{
  if(window!==window.top)return;
  const devices=[{kind:'videoinput',deviceId:'synthetic-ring',label:'Synthetic ring camera',groupId:'test',toJSON(){return {};}}];
  if(stereo)devices.push({kind:'videoinput',deviceId:'synthetic-ring-2',label:'Synthetic ring camera 2',groupId:'test',toJSON(){return {};}});
  navigator.mediaDevices.enumerateDevices=async()=>devices;
  const rig=window.__ringRig={cameras:[],pose:{position:{x:0,y:0,z:400},quaternion:{x:0,y:0,z:0,w:1}},history:[],
   setPose(position,quaternion={x:0,y:0,z:0,w:1}){rig.pose={position,quaternion};rig.history.push({at:performance.now(),pose:rig.pose});if(rig.history.length>200)rig.history.shift();}};
  // Camera 2 can lag camera 1 by secondDelayMs (unsynchronised cameras): it shows the pose from that long ago.
  const poseAt=at=>{for(let i=rig.history.length-1;i>=0;i--)if(rig.history[i].at<=at)return rig.history[i].pose;return rig.pose;};
  navigator.mediaDevices.getUserMedia=async constraints=>{
   const wanted=JSON.stringify(constraints?.video?.deviceId??'');
   const second=stereo&&wanted.includes('synthetic-ring-2');
   const {createRingCamera}=await import('/src/devtools/syntheticRing.ts');
   const camera=createRingCamera({width,height,instrument,extrinsics:second?stereo:undefined});
   rig.cameras[second?1:0]=camera;
   window.__ringCamera=rig.cameras[0];
   const tick=()=>{const pose=second&&secondDelayMs?poseAt(performance.now()-secondDelayMs):rig.pose;camera.setPose(pose.position,pose.quaternion);requestAnimationFrame(tick);};tick();
   const stream=camera.canvas.captureStream(frameRate);
   const track=stream.getVideoTracks()[0],settings=track.getSettings.bind(track);
   track.getSettings=()=>({...settings(),deviceId:second?'synthetic-ring-2':'synthetic-ring',width,height,frameRate});
   return stream;
  };
 },{width:options.width??960,height:options.height??540,frameRate:options.frameRate??60,instrument:options.instrument??'forceps',stereo:options.stereo??null,secondDelayMs:options.secondDelayMs??0});
}

/** Stereo calibration file matching the synthetic cameras (same pinhole for both, no distortion). */
export function ringCalibration({width=960,height=540,focalPx,rotation,translationMm}){
 const camera={cameraMatrix:[[focalPx,0,width/2],[0,focalPx,height/2],[0,0,1]],distortionCoefficients:[0,0,0,0,0]};
 const baselineMm=Math.hypot(...translationMm);
 return {format:'suturehero-stereo-calibration-v1',imageSize:{width,height},camera1:camera,camera2:camera,stereo:{rotation,translationMm,baselineMm,rmsPx:0}};
}
