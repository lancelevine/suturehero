// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import type {FilterMeasurement,InstrumentName} from './monoLiveTargets';
import type {RingPoseTracker} from './RingPoseTracker';
import {createRotationContexts} from './rotationContexts';

function setup(){
 document.body.innerHTML='<select id="mode"><option value="mono">mono</option><option value="stereo">stereo</option></select><canvas id="o" width="640" height="480"></canvas><input id="flow" type="checkbox" checked><input id="face" type="checkbox"><p id="solver"></p>';
 const ringPoseTrackers=new Map<InstrumentName,RingPoseTracker>();
 const filterMeasurements=new Map<InstrumentName,FilterMeasurement>([['forceps',{rawZ:1,filteredZ:1,angle:0,locked:false,source:'pose',valid:true}]]);
 const contextFor=createRotationContexts({
  trackerType:()=>'ring8',
  trackingMode:document.querySelector<HTMLSelectElement>('#mode')!,
  overlay:document.querySelector<HTMLCanvasElement>('#o')!,
  flowRotation:document.querySelector<HTMLInputElement>('#flow')!,
  faceTransition:document.querySelector<HTMLInputElement>('#face')!,
  recentlyDecodedMarkers:()=>[],
  markerLastDecoded:new Map([[3,123]]),
  markerAge:()=>5,
  ringPoseTrackers,
  stereoRotation:()=>null,
  stageRaw:new Map(),
  stageStatus:new Map(),
  rotationSolverStatus:document.querySelector<HTMLElement>('#solver')!,
  filterMeasurements,
 });
 return {contextFor,ringPoseTrackers,filterMeasurements};
}

it('reads the page settings for one instrument',()=>{
 const {contextFor}=setup();
 const context=contextFor('forceps',[3,4]);
 expect(context).toMatchObject({ids:[3,4],trackerType:'ring8',mono:true,width:640,height:480,flowRotation:true,faceTransition:false});
 expect(context.lastDecodedAt(3)).toBe(123);
});

it('creates a ring tracker only when asked and records the solver angle',()=>{
 const {contextFor,ringPoseTrackers,filterMeasurements}=setup();
 const context=contextFor('forceps',[3]);
 expect(context.ringTracker(false)).toBeUndefined();
 const created=context.ringTracker(true);
 expect(created).toBeDefined();
 expect(ringPoseTrackers.get('forceps')).toBe(created);
 context.setAngleDegrees(12);
 expect(filterMeasurements.get('forceps')?.angle).toBe(12);
 context.setSolverStatus('accepted');
 expect(document.querySelector('#solver')!.textContent).toBe('accepted');
});
