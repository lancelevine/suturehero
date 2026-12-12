import {afterEach,describe,expect,it,vi} from 'vitest';
import type {MarkerObservation} from './arucoTracking';
import {camera1MarkerState} from './camera1Frames';
import {createCamera1MarkerViews,MARKER_LIVE_MS} from './camera1MarkerViews';

const marker=(id:number)=>({id,corners:[{x:0,y:0},{x:10,y:0},{x:10,y:10},{x:0,y:10}]}) as unknown as MarkerObservation;

function setup(){
 const cam1=camera1MarkerState();
 cam1.observations=[marker(1),marker(2)];
 const views=createCamera1MarkerViews({cam1,markerGroups:()=>({forceps:[1,2]}),trackerType:()=>'ring8'});
 return {cam1,views};
}

afterEach(()=>{vi.restoreAllMocks();});

describe('createCamera1MarkerViews',()=>{
 it('treats markers as live only within MARKER_LIVE_MS of their last confirmation',()=>{
  const {views}=setup();
  vi.spyOn(performance,'now').mockReturnValue(1000);
  views.markerLastConfirmed.set(1,1000-MARKER_LIVE_MS);
  views.markerLastConfirmed.set(2,1000-MARKER_LIVE_MS-1);
  expect(views.liveMarkers().map(m=>m.id)).toEqual([1]);
 });

 it('prunes markers that are no longer live from the shared state',()=>{
  const {cam1,views}=setup();
  vi.spyOn(performance,'now').mockReturnValue(1000);
  views.markerLastConfirmed.set(2,990);
  views.pruneMarkers();
  expect(cam1.observations.map(m=>m.id)).toEqual([2]);
 });

 it('excludes flow-only outlines from recently decoded markers',()=>{
  const {views}=setup();
  vi.spyOn(performance,'now').mockReturnValue(1000);
  views.markerLastConfirmed.set(1,1000);
  views.markerLastConfirmed.set(2,1000);
  views.markerLastDecoded.set(1,950);
  expect(views.recentlyDecodedMarkers([1,2],100).map(m=>m.id)).toEqual([1]);
  expect(views.recentlyDecodedMarkers([1,2],40)).toEqual([]);
 });
});
