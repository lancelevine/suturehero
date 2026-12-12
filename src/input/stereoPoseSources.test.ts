import {describe,expect,it,vi} from 'vitest';
import {createStereoFrames} from './delayCorrectedStereoFrames';
import {createStereoPoseSources,type StereoPoseSourceDeps} from './stereoPoseSources';
import type {StereoCalibration} from './stereoGeometry';

const identity=[[1,0,0],[0,1,0],[0,0,1]];
const calibration={stereo:{rotation:identity,translationMm:[60,0,0]}} as unknown as StereoCalibration;

function deps(overrides:Partial<StereoPoseSourceDeps<'forceps'>>={}):StereoPoseSourceDeps<'forceps'>{
 return {
  calibration:()=>calibration,
  rigFitAllowed:()=>true,
  calibrationMismatch:()=>null,
  trackerType:()=>'ring8',
  markerGroups:()=>({forceps:[0,1,2,3,4,5,6,7]}),
  sizes:()=>[{width:640,height:480},{width:640,height:480}],
  cameraTimes:()=>[10,12],
  cameraMarkers:()=>[{at:10,size:{width:640,height:480},markers:[]},{at:12,size:{width:640,height:480},markers:[]}],
  frames:createStereoFrames(),
  rejections:new Map(),
  count:()=>{},
  ...overrides,
 };
}

describe('createStereoPoseSources',()=>{
 it('skips the rig fit when not allowed or when the calibration does not match',()=>{
  expect(createStereoPoseSources(deps({rigFitAllowed:()=>false})).rigRotation('forceps',100)).toBeNull();
  expect(createStereoPoseSources(deps({calibrationMismatch:()=>'size differs'})).rigRotation('forceps',100)).toBeNull();
 });

 it('records why stereo was not used when no camera pair is available',()=>{
  const rejections=new Map<'forceps',string>(),count=vi.fn();
  createStereoPoseSources(deps({rejections,count})).rigRotation('forceps',100);
  expect(rejections.get('forceps')).toMatch(/^no time-matched camera pair/);
  expect(count).toHaveBeenCalledTimes(1);
 });

 it('reads camera markers only when the frame changed',()=>{
  const cameraMarkers=vi.fn(deps().cameraMarkers);
  const sources=createStereoPoseSources(deps({cameraMarkers}));
  sources.monoViews('forceps',20);
  sources.monoViews('forceps',21);
  expect(cameraMarkers).toHaveBeenCalledTimes(1);
 });

 it('returns no per-camera views without a calibration',()=>{
  expect(createStereoPoseSources(deps({calibration:()=>null})).monoViews('forceps',20)).toEqual([]);
 });
});
