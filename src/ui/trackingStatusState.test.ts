import {expect,it} from 'vitest';
import type {mountStereoCalibrationPanel} from '../input/stereoCalibrationPanel';
import {trackingStatusState} from './trackingStatusState';

const select=(value:string)=>({value}) as HTMLSelectElement;

it('reports stereo setup and per-instrument state for the status strip',()=>{
 const stereoSetup={calibration:{} as never,workspace:null} as unknown as ReturnType<typeof mountStereoCalibrationPanel>;
 const state=trackingStatusState({
  trackingMode:select('stereo'),stereoSetup,
  liveTargets:new Map([['forceps',{lastSeen:42} as never]]),
  filterMeasurements:new Map([['forceps',{source:'pose'} as never]]),
  markerSides:new Map([['forceps',18]]),
  stereoRejections:new Map([['needleDriver','no pair']]),
  trackerType:()=>'ring8',
  camera1Running:()=>true,camera2Running:()=>false,
  calibrationMismatch:()=>'',pairingFailure:()=>'too far apart',
 })();
 expect(state).toMatchObject({stereoMode:true,camera1Running:true,camera2Running:false,stereoCalibrated:true,calibrationMismatch:null,pairingFailure:'too far apart',workspaceSet:false});
 expect(state.instruments.forceps).toMatchObject({lastSeen:42,depthSource:'pose',markerSidePx:18});
 expect(state.instruments.needleDriver.stereoRejection).toBe('no pair');
});
