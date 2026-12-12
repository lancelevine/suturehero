// What the rotation step (src/input/RotationTracker.ts) reads from the tracking page for one
// instrument: tracker type, image size, options, marker ages, ring tracker and stereo rotation.
// Moved out of src/tracking.ts (2026-12-12) unchanged.
import {getOrCreate} from '../util/getOrCreate';
import {setText} from '../ui/setText';
import type {MarkerObservation} from './arucoTracking';
import type {FilterMeasurement,InstrumentName} from './monoLiveTargets';
import type {TrackerType} from './prismPose';
import {RingPoseTracker} from './RingPoseTracker';
import type {RotationContext} from './RotationTracker';

export type RotationContextDeps={
 trackerType:()=>TrackerType;
 trackingMode:HTMLSelectElement;
 overlay:HTMLCanvasElement;
 flowRotation:HTMLInputElement;
 faceTransition:HTMLInputElement;
 recentlyDecodedMarkers:(ids:readonly number[],maxAgeMs:number)=>MarkerObservation[];
 markerLastDecoded:Map<number,number>;
 markerAge:(id:number)=>number;
 ringPoseTrackers:Map<InstrumentName,RingPoseTracker>;
 stereoRotation:(name:InstrumentName,now:number)=>ReturnType<RotationContext['stereoRotation']>;
 stageRaw:RotationContext['stageRaw'];
 stageStatus:RotationContext['stageStatus'];
 rotationSolverStatus:HTMLElement;
 filterMeasurements:Map<InstrumentName,FilterMeasurement>;
};

export function createRotationContexts(deps:RotationContextDeps){
 const {trackingMode,overlay,ringPoseTrackers}=deps;
 /** This instrument's ring pose tracker, created on first use. */
 const ringPoseTracker=(name:InstrumentName)=>getOrCreate(ringPoseTrackers,name,()=>new RingPoseTracker());
 return (name:InstrumentName,ids:readonly number[]):RotationContext=>({
  ids,
  trackerType:deps.trackerType(),
  mono:trackingMode.value==='mono',
  width:overlay.width,
  height:overlay.height,
  flowRotation:deps.flowRotation.checked,
  faceTransition:deps.faceTransition.checked,
  recentlyDecoded:deps.recentlyDecodedMarkers,
  lastDecodedAt:id=>deps.markerLastDecoded.get(id),
  markerAge:id=>deps.markerAge(id),
  ringTracker:create=>create?ringPoseTracker(name):ringPoseTrackers.get(name),
  stereoRotation:()=>deps.stereoRotation(name,performance.now()),
  stageRaw:deps.stageRaw,
  stageStatus:deps.stageStatus,
  setSolverStatus:text=>setText(deps.rotationSolverStatus,text),
  setAngleDegrees:degrees=>{
   const measurement=deps.filterMeasurements.get(name);
   if(measurement)measurement.angle=degrees;
  },
 });
}
