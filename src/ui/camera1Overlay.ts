// Camera 1's overlay and readouts after each marker update: marker outlines, ring axes,
// stereo tip dots, corner debug, then pose estimation and the instrument readouts.
// Moved out of src/tracking.ts (2026-12-12) unchanged.
import type {MarkerObservation} from '../input/arucoTracking';
import type {Camera1MarkerState} from '../input/camera1Frames';
import type {FilterMeasurement,InstrumentName,LiveTarget} from '../input/monoLiveTargets';
import {trackerGeometry,type PrismPose,type TrackerType} from '../input/prismPose';
import type {mountStereoCalibrationPanel} from '../input/stereoCalibrationPanel';
import {projectToCamera} from '../input/stereoProjection';
import {latestStereoTips,TIP_READOUT_MAX_AGE_MS} from '../input/stereoTipCalibration';
import {markerReadoutText} from '../input/markerReadout';
import {TRACKING_HOLD_MS} from '../input/instrumentPoses';
import {trackingPerformance as perf} from '../diagnostics/TrackingPerformance';
import {drawCornerDebug,drawDecodedMarkers} from './markerOverlay';
import {drawRingAxes as drawRingAxesOverlay,drawStereoTipDots} from './ringAxisOverlay';
import {setText} from './setText';
import {faceOverlapText,filterDiagnosticsText,poseReadoutText} from './trackingReadouts';

export type Camera1OverlayDeps={
 overlay:HTMLCanvasElement;
 overlayContext:CanvasRenderingContext2D;
 cam1:Camera1MarkerState;
 markerGroups:()=>Record<InstrumentName,readonly number[]>;
 trackerType:()=>TrackerType;
 liveMarkers:()=>MarkerObservation[];
 verifiedMarkers:()=>MarkerObservation[];
 pruneMarkers:()=>void;
 markerLastDecoded:Map<number,number>;
 rawDecodedCorners:Map<number,{marker:MarkerObservation;capturedAt:number;receivedAt:number}>;
 stereoSetup:ReturnType<typeof mountStereoCalibrationPanel>;
 updateLiveTargets:()=>void;
 liveTargets:Map<InstrumentName,LiveTarget>;
 filterMeasurements:Map<InstrumentName,FilterMeasurement>;
 simulation:HTMLInputElement;
 cornerDebug:HTMLInputElement;
 cornerDebugStatus:HTMLElement;
 markerReadout:HTMLElement;
 driverReadout:HTMLElement;
 forcepsReadout:HTMLElement;
 scissorsReadout:HTMLElement;
 filterDiagnostics:HTMLElement;
 faceOverlapReadout:HTMLElement;
 faceOverlapShown:()=>boolean;
};

/** `?cameraAxes=1` draws the shaft axis and tip dots over camera 1 (off by default since 0.506). */
export function cameraAxesRequested(search=typeof location==='undefined'?'':location.search){return new URLSearchParams(search).get('cameraAxes')==='1';}

export function createCamera1Overlay(deps:Camera1OverlayDeps){
 const {overlay,overlayContext,cam1,markerGroups,liveMarkers,verifiedMarkers,pruneMarkers,markerLastDecoded,rawDecodedCorners,stereoSetup,updateLiveTargets,liveTargets,filterMeasurements,simulation,cornerDebug,cornerDebugStatus,markerReadout,driverReadout,forcepsReadout,scissorsReadout,filterDiagnostics,faceOverlapReadout,faceOverlapShown}=deps;
function drawCornerDebugView(){
 if(!cornerDebug.checked)return;
 const instrumentIds=[...markerGroups().needleDriver,...markerGroups().forceps,...markerGroups().scissors] as number[];
 cornerDebugStatus.textContent=drawCornerDebug(overlayContext,rawDecodedCorners,liveMarkers().filter(m=>instrumentIds.includes(m.id)),performance.now());
}
/** Black line along each visible ring's shaft axis, and the stereo tip dots: off in camera 1 since 0.506 (Lance: not needed); `?cameraAxes=1` draws them. */
const ringAxisPoses=new Map<InstrumentName,PrismPose>();
const showRingAxes=cameraAxesRequested();
function drawRingAxes(){
 if(!showRingAxes)return;
 drawRingAxesOverlay(overlayContext,markerGroups(),cam1.observations,id=>performance.now()-(markerLastDecoded.get(id)??-Infinity),deps.trackerType(),overlay.width,overlay.height,ringAxisPoses);
 drawTipDots(overlayContext,1,overlay.width,overlay.height);
}
/** Calibrated stereo tips as dots in a camera view (src/input/stereoProjection.ts). */
function drawTipDots(context:CanvasRenderingContext2D,camera:1|2,width:number,height:number){
 const calibration=stereoSetup.calibration;
 if(!calibration||!width||!height)return;
 drawStereoTipDots(context,latestStereoTips,performance.now(),TIP_READOUT_MAX_AGE_MS,mm=>projectToCamera(calibration,mm,camera,{width,height}));
}
function drawDetections(){
 const overlayStarted=performance.now();
 pruneMarkers();
 // A flow-only outline is not proof that the printed face is still visible (src/ui/markerOverlay.ts).
 const verifiedIds=verifiedMarkers().map(m=>m.id);
 const overlapping=(id:number)=>{const group=Object.values(markerGroups()).find(ids=>(ids as readonly number[]).includes(id)) as readonly number[]|undefined;return !!group&&verifiedIds.filter(v=>group.includes(v)).length>1;};
 drawDecodedMarkers(overlayContext,cam1.observations,id=>performance.now()-(markerLastDecoded.get(id)??-Infinity),overlay.width,overlay.height,overlapping);
 drawRingAxes();
 drawCornerDebugView();
 perf.sample('Marker overlay drawing',performance.now()-overlayStarted);
 perf.measure('Pose estimation + filtering',updateLiveTargets);const uiStarted=performance.now();
 setText(markerReadout,markerReadoutText(cam1.observations.map(m=>m.id),markerLastDecoded,performance.now()));
 if(!simulation.checked){
  const readout=(name:'needleDriver'|'forceps'|'scissors')=>poseReadoutText(liveTargets.get(name),performance.now(),TRACKING_HOLD_MS);
  setText(driverReadout,readout('needleDriver'));setText(forcepsReadout,readout('forceps'));setText(scissorsReadout,readout('scissors'));
  // Face-overlap diagnostics re-rank markers: skipped while the panel is closed (src/ui/visibilityFlag.ts).
  setText(filterDiagnostics,filterDiagnosticsText(filterMeasurements));
  if(faceOverlapShown())setText(faceOverlapReadout,faceOverlapText(markerGroups(),verifiedMarkers().map(m=>m.id),trackerGeometry(deps.trackerType())));
 }
 perf.sample('Tracking status UI',performance.now()-uiStarted);
}

 return {drawDetections,drawTipDots};
}
