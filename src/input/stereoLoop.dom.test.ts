// @vitest-environment happy-dom
import {expect,it,vi} from 'vitest';
import {createStereoFrames} from './delayCorrectedStereoFrames';
import type {mountStereoCalibrationPanel} from './stereoCalibrationPanel';
import {createStereoLoop} from './stereoLoop';
import {StereoPositions} from './stereoPositions';
import {CameraMovedMonitor} from '../ui/trackingHealth';

function setup(options:{enabled:boolean;calibrated:boolean;mode:string}){
 document.body.innerHTML=`<select id="mode"><option value="mono">mono</option><option value="stereo">stereo</option></select><input id="sim" type="checkbox"><input id="enabled" type="checkbox"><p id="tri"></p><span id="dot"></span><span id="label"></span>`;
 const trackingMode=document.querySelector<HTMLSelectElement>('#mode')!;
 trackingMode.value=options.mode;
 const enabled=document.querySelector<HTMLInputElement>('#enabled')!;
 enabled.checked=options.enabled;
 const stereoSetup={enabled,calibration:options.calibrated?{}:null,triangulationStatus:document.querySelector<HTMLElement>('#tri')!} as unknown as ReturnType<typeof mountStereoCalibrationPanel>;
 const stereoPrismRotation=vi.fn(()=>null);
 const loop=createStereoLoop({
  stereoSetup,stereoActive:()=>options.enabled&&options.calibrated&&options.mode==='stereo',trackingMode,simulation:document.querySelector<HTMLInputElement>('#sim')!,
  calibrationMismatch:()=>null,stereoFrames:createStereoFrames(),stereoPrismRotation,markerGroups:()=>({needleDriver:[0],forceps:[8],scissors:[16]}),
  stereoRejections:new Map(),cameraMovedMonitor:new CameraMovedMonitor(),stereoPositions:new StereoPositions(),stereoFallbackStatus:new Map(),
  stereoViewDot:document.querySelector<HTMLElement>('#dot')!,stereoViewLabel:document.querySelector<HTMLElement>('#label')!,
  monoStreaming:()=>false,embeddedTracking:false,sameWindowEmbed:()=>false,
 });
 return {loop,stereoPrismRotation};
}

it('explains why stereo is blocked without a calibration and does not solve',()=>{
 const {loop,stereoPrismRotation}=setup({enabled:true,calibrated:false,mode:'stereo'});
 loop.step(100);
 expect(document.querySelector('#tri')!.textContent).not.toBe('');
 expect(stereoPrismRotation).not.toHaveBeenCalled();
 expect(loop.pairingFailure()).toBeNull();
});

it('records the pairing failure when no camera frames have arrived',()=>{
 const {loop}=setup({enabled:true,calibrated:true,mode:'stereo'});
 loop.step(100);
 expect(loop.pairingFailure()).not.toBeNull();
 expect(document.querySelector('#label')!.textContent).not.toBe('');
});

it('leaves the triangulation line alone while stereo is switched off',()=>{
 const {loop}=setup({enabled:false,calibrated:true,mode:'mono'});
 loop.step(100);
 expect(document.querySelector('#tri')!.textContent).toBe('');
});
