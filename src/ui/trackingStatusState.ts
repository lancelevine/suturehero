// The tracking state the main-screen status strip reads each update (setup checklist,
// holding reasons): cameras, stereo calibration, workspace, table and per-instrument state.
// Moved out of src/tracking.ts (2026-12-12) unchanged.
import {instrumentCalibration} from '../input/InstrumentCalibration';
import type {FilterMeasurement,InstrumentName,LiveTarget} from '../input/monoLiveTargets';
import type {TrackerType} from '../input/prismPose';
import type {mountStereoCalibrationPanel} from '../input/stereoCalibrationPanel';
import type {StereoCalibration} from '../input/stereoGeometry';
import {stereoTipCalibration} from '../input/stereoTipCalibration';
import {TABLE_POINTS,tableHeight} from '../input/tableHeight';
import type {TrackingState} from './trackingStatusStrip';

export type TrackingStatusStateDeps={
 trackingMode:HTMLSelectElement;
 stereoSetup:ReturnType<typeof mountStereoCalibrationPanel>;
 liveTargets:Map<InstrumentName,LiveTarget>;
 filterMeasurements:Map<InstrumentName,FilterMeasurement>;
 markerSides:Map<string,number>;
 stereoRejections:Map<InstrumentName,string>;
 trackerType:()=>TrackerType;
 camera1Running:()=>boolean;
 camera2Running:()=>boolean;
 calibrationMismatch:(calibration:StereoCalibration)=>string|null;
 pairingFailure:()=>string|null;
};

export function trackingStatusState(deps:TrackingStatusStateDeps):()=>TrackingState{
 const {trackingMode,stereoSetup,liveTargets,filterMeasurements,markerSides,stereoRejections}=deps;
 return ()=>{
  const stereoMode=trackingMode.value==='stereo',metric=stereoMode&&!!stereoSetup.calibration;
  const instrument=(name:InstrumentName)=>({
   lastSeen:liveTargets.get(name)?.lastSeen,
   neutralSaved:!!instrumentCalibration.savedNeutral(name,metric),
   depthSource:filterMeasurements.get(name)?.source,
   markerSidePx:markerSides.get(name),
   stereoRejection:stereoRejections.get(name),
   tipCalibrated:!!stereoTipCalibration.saved(name,deps.trackerType()),
  });
  return {
   stereoMode,camera1Running:deps.camera1Running(),camera2Running:deps.camera2Running(),
   stereoCalibrated:!!stereoSetup.calibration,
   calibrationMismatch:stereoSetup.calibration?deps.calibrationMismatch(stereoSetup.calibration)||null:null,
   pairingFailure:deps.pairingFailure(),workspaceSet:!!stereoSetup.workspace,tableSet:tableHeight.points().length>=TABLE_POINTS,
   instruments:{needleDriver:instrument('needleDriver'),forceps:instrument('forceps'),scissors:instrument('scissors')},
  };
 };
}
