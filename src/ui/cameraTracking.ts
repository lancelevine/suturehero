// Camera tracking on the practice page (moved from src/main.ts): the Camera button and setup
// panel, lazy loading of the tracking page module, live poses into a CameraPoseStore, the
// tracking status badge and the setup-check note.
import * as THREE from 'three';
import {CameraPoseStore,WORKSPACE_SET_EVENT} from '../input/cameraPoseStore';
import {GyroFusionHub,gyroFusionRequested} from '../input/gyroFusionHub';
import {FpsCounter} from '../diagnostics/FrameRates';
import {TRACKING_MESSAGE,isTrackingStatus,parseTrackingFps,parseTrackingPose,type TrackedInstrument} from '../input/trackingMessages';
import {describeSetupCheck,setupCheck} from '../input/setupCheck';
import {cameraMode as deviceCameraMode} from '../input/cameraDevices';
import {mountIphoneStart} from './iphoneStart';
import {mountTrackingStatusBadge} from './TrackingStatusBadge';
import {instrumentCalibration} from '../input/InstrumentCalibration';
import {setText} from './setText';

export type CameraTrackingDeps={
  workspaceLayout:{openSetup:()=>void};
  productionMode:{open:()=>void};
};

export function mountCameraTracking({workspaceLayout,productionMode}:CameraTrackingDeps){
  // Camera mode embeds the existing diagnostic lab; both pages share its
  // proven solver and camera controls rather than creating a second tracker.
  type CameraInstrument=TrackedInstrument;
  const cameraPoses=new CameraPoseStore();
  if(gyroFusionRequested()){const gyro=new GyroFusionHub().listen();cameraPoses.orientationFilter=(name,camera,seenAt)=>gyro.orientation(name,camera,seenAt);}
  const cameraToggle=document.querySelector<HTMLButtonElement>('#camera-tracking-toggle')!;
  const cameraPanel=document.querySelector<HTMLElement>('#camera-tracking-panel')!;
  let trackingModuleLoaded=false;
  const cameraStatus=document.querySelector<HTMLElement>('#camera-tracking-status')!;
  const cameraPerformance=document.querySelector<HTMLElement>('#camera-performance')!;
  const trackingBadge=mountTrackingStatusBadge(document.querySelector<HTMLElement>('#viewport')!);
  let lastTrackingStatusAt=performance.now();
  let trackingLoopFps=0;
  const simulatorFps=new FpsCounter(performance.now());
  let cameraEnabled=false;
  // Setup check (input/setupCheck.ts): which markers are not seen, or seen by one camera only.
  // Only once tracking has produced data: an open camera panel with no camera started is not a setup problem yet.
  const setupCheckNote=()=>{if(!cameraEnabled||!cameraPoses.poses.size)return '';const now=performance.now();const state=(name:CameraInstrument)=>{const p=cameraPoses.get(name);return {seenAgoMs:p?now-p.seenAt:null,stereo:!!p?.shared};};
   const expectStereo=[...cameraPoses.poses.values()].some(p=>p.shared&&now-p.seenAt<5000);
   const text=describeSetupCheck(setupCheck({forceps:state('forceps'),needleDriver:state('needleDriver')},expectStereo,{forceps:'forceps',needleDriver:'needle driver'}));return text?text+' · ':'';};
  const setCameraMode=async(enabled:boolean)=>{
   cameraEnabled=enabled;cameraToggle.setAttribute('aria-pressed',String(enabled));cameraToggle.setAttribute('aria-expanded',String(enabled));
   cameraToggle.textContent='Camera';
   cameraPanel.style.display=enabled?'flex':'none';cameraPanel.hidden=!enabled;
   if(enabled)workspaceLayout.openSetup();else document.body.classList.remove('camera-setup-active');
   cameraPoses.clear();
   if(enabled&&!trackingModuleLoaded){
    trackingModuleLoaded=true;
    try{
     await import('../tracking');
     await import('../stereoAutoCapture');
    }catch(error){cameraStatus.textContent='Tracking initialization failed';console.error(error);}
   }
   if(!enabled){trackingBadge.off();document.querySelector<HTMLButtonElement>('#stop-camera')?.click();document.querySelector<HTMLButtonElement>('#stop-camera-2')?.click();}
   cameraStatus.textContent=enabled?'Start a camera below':'Camera tracking off';
  };
  cameraToggle.addEventListener('click',()=>{if(cameraEnabled){const show=cameraPanel.hidden;cameraPanel.hidden=!show;cameraPanel.style.display=show?'flex':'none';cameraToggle.setAttribute('aria-expanded',String(show));if(show)workspaceLayout.openSetup();else document.body.classList.remove('camera-setup-active');}else void setCameraMode(true);});
  window.addEventListener('suturehero:open-camera-setup',()=>{if(cameraEnabled){cameraPanel.hidden=false;cameraPanel.style.display='flex';workspaceLayout.openSetup();}else void setCameraMode(true);});
  void setCameraMode(true); // Open setup without starting a camera stream.
  // iPhone camera type (the default on an iPhone): open Production with a one-tap back camera start (ui/iphoneStart.ts).
  {const stage=document.querySelector<HTMLElement>('#production-mode .production-stage');if(stage&&deviceCameraMode()==='iphone')mountIphoneStart(stage,productionMode.open);}
  document.querySelector('#disable-camera-tracking')!.addEventListener('click',()=>{void setCameraMode(false);});
  instrumentCalibration.subscribe((name,reason)=>{if(reason==='reset')cameraPoses.reset(name);if(reason==='neutral')cameraPoses.alignOnNeutral(name);});
  window.addEventListener(WORKSPACE_SET_EVENT,()=>cameraPoses.alignAllOnNeutral());
  const onTrackingData=(data:unknown)=>{
   if(!cameraEnabled)return;
   if(isTrackingStatus(data)){if(trackingBadge.update(data))lastTrackingStatusAt=performance.now();return;}
   const fps=parseTrackingFps(data);
   if(fps!==null){trackingLoopFps=fps;return;}
   const pose=parseTrackingPose(data);if(!pose)return;
   setText(cameraStatus,'Tracking '+pose.instrument);
   cameraPoses.set(pose.instrument,{shared:pose.shared===true,unitsPerMm:pose.unitsPerMm,
    position:new THREE.Vector3().fromArray(pose.position),
    quaternion:new THREE.Quaternion().fromArray(pose.quaternion).normalize(),seenAt:performance.now()
   });
  };
  window.addEventListener(TRACKING_MESSAGE.pose,(event)=>onTrackingData((event as CustomEvent).detail));
  window.addEventListener(TRACKING_MESSAGE.fps,(event)=>onTrackingData((event as CustomEvent).detail));
  window.addEventListener(TRACKING_MESSAGE.status,(event)=>onTrackingData((event as CustomEvent).detail));
  window.setInterval(()=>{if(cameraEnabled&&performance.now()-lastTrackingStatusAt>2000)trackingBadge.waiting();},500);
  return {
    cameraPoses,
    cameraPerformance,
    simulatorFps,
    setupCheckNote,
    get enabled(){return cameraEnabled;},
    get trackingLoopFps(){return trackingLoopFps;},
  };
}
