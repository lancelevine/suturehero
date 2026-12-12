// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import type {CameraCapture} from './CameraCapture';
import {camera1MarkerState} from './camera1Frames';
import {createPrimaryCamera,primaryCameraState} from './primaryCamera';
import type {WorkerDetector} from './WorkerDetector';

function setup(){
 document.body.innerHTML='<video></video><canvas width="64" height="48"></canvas><select><option value="">Default</option></select><button id="start"></button><button id="stop"></button><p id="status"></p><p id="status2"></p><div id="placeholder"></div><p id="readout"></p><p id="note"></p>';
 const canvas=document.querySelector('canvas')!;
 const state=primaryCameraState();
 const cam1=camera1MarkerState();
 const track={stop:vi.fn()};
 state.stream={getTracks:()=>[track]} as unknown as MediaStream;
 state.ready=true;
 cam1.observations=[{id:1} as never];
 cam1.lastAppliedFrameAt=50;
 const worker=()=>({dispose:vi.fn(),initialize:vi.fn(async()=>{})}) as unknown as WorkerDetector;
 const resetTracking=vi.fn(),clearLivePoses=vi.fn();
 const camera=createPrimaryCamera({
  state,video:document.querySelector('video')!,overlay:canvas,overlayContext:{clearRect:vi.fn()} as unknown as CanvasRenderingContext2D,
  select:document.querySelector('select')!,startButton:document.querySelector<HTMLButtonElement>('#start')!,stopButton:document.querySelector<HTMLButtonElement>('#stop')!,
  status:document.querySelector<HTMLElement>('#status')!,status2:document.querySelector<HTMLElement>('#status2')!,placeholder:document.querySelector<HTMLElement>('#placeholder')!,
  markerReadout:document.querySelector<HTMLElement>('#readout')!,cam1,detector:worker(),fastTracker:worker(),
  capture1:{stopRequests:vi.fn()} as unknown as CameraCapture,diag:()=>document.querySelector<HTMLElement>('#note')!,
  resetTracking,clearLivePoses,renderCameraSettings:vi.fn(),depthRangeLabel:vi.fn(),refreshSecondCameraList:async()=>{},
 });
 return {camera,state,cam1,track,resetTracking,clearLivePoses};
}

it('stop releases the stream, clears camera 1 markers and starts a new session',async()=>{
 const {camera,state,cam1,track,resetTracking,clearLivePoses}=setup();
 await camera.stop();
 expect(track.stop).toHaveBeenCalledTimes(1);
 expect(state).toEqual({stream:null,ready:false,session:1});
 expect(cam1.observations).toEqual([]);
 expect(cam1.lastAppliedFrameAt).toBe(0);
 expect(resetTracking).toHaveBeenCalledTimes(1);
 expect(clearLivePoses).toHaveBeenCalledTimes(1);
 expect(document.querySelector('#status')!.textContent).toBe('Camera stopped.');
 expect(document.querySelector<HTMLButtonElement>('#start')!.disabled).toBe(false);
});

it('releases the stream of a start that was overtaken by another start',async()=>{
 const {camera,state}=setup();
 await camera.stop();
 const tracks=[{stop:vi.fn()},{stop:vi.fn()}];
 const streams=tracks.map(track=>({getTracks:()=>[track],getVideoTracks:()=>[]}) as unknown as MediaStream);
 let release:Array<(stream:MediaStream)=>void>=[];
 const cameraDevices=await import('./cameraDevices');
 vi.spyOn(cameraDevices,'openCamera').mockImplementation(()=>new Promise(resolve=>{release.push(resolve);}));
 const video=document.querySelector('video')!;
 video.play=vi.fn(async()=>{});
 const first=camera.start().catch(()=>{});
 await Promise.resolve();await Promise.resolve();
 const second=camera.start().catch(()=>{});
 await Promise.resolve();await Promise.resolve();
 release[1](streams[1]);
 await second;
 release[0](streams[0]);
 await first;
 expect(state.stream).toBe(streams[1]);
 expect(tracks[0].stop).toHaveBeenCalled();
 expect(tracks[1].stop).not.toHaveBeenCalled();
});
