// Fixed DOM elements of the tracking page, looked up once after its markup
// (src/ui/trackingPageMarkup.ts) is rendered. Moved out of src/tracking.ts (2026-12-12).
const element=<T extends Element>(selector:string):T=>{
 const found=document.querySelector<T>(selector);
 if(!found)throw new Error(`Tracking page element missing: ${selector}`);
 return found;
};

export function queryTrackingElements(){
 return {
 video:element<HTMLVideoElement>('#camera-video'),
 overlay:element<HTMLCanvasElement>('#camera-overlay'),
 cameraExpand:element<HTMLButtonElement>('#camera-expand'),
 status:element<HTMLElement>('#camera-status'),
 start:element<HTMLButtonElement>('#start-camera'),
 stop:element<HTMLButtonElement>('#stop-camera'),
 select:element<HTMLSelectElement>('#camera-select'),
 simulation:element<HTMLInputElement>('#simulation'),
 trackingMode:element<HTMLSelectElement>('#tracking-mode'),
 trackingModeInfo:element<HTMLElement>('#tracking-mode-info'),
 lockDepth:element<HTMLInputElement>('#lock-depth'),
 rotationSensitivity:element<HTMLInputElement>('#rotation-sensitivity'),
 rotationGain:element<HTMLInputElement>('#rotation-gain'),
 rotationGainValue:element<HTMLOutputElement>('#rotation-gain-value'),
 depthSensitivity:element<HTMLInputElement>('#depth-sensitivity'),
 rotationSensitivityValue:element<HTMLOutputElement>('#rotation-sensitivity-value'),
 depthSensitivityValue:element<HTMLOutputElement>('#depth-sensitivity-value'),
 filterDiagnostics:element<HTMLElement>('#tracking-filter-diagnostics'),
 workingDepthInput:element<HTMLInputElement>('#working-depth-mm'),
 markerReadout:element<HTMLElement>('#marker-readout'),
 driverReadout:element<HTMLElement>('#driver-readout'),
 forcepsReadout:element<HTMLElement>('#forceps-readout'),
 scissorsReadout:element<HTMLElement>('#scissors-readout'),
 faceOverlapReadout:element<HTMLElement>('#face-overlap-readout'),
 video2:element<HTMLVideoElement>('#camera-video-2'),
 overlay2:element<HTMLCanvasElement>('#camera-overlay-2'),
 select2:element<HTMLSelectElement>('#camera-select-2'),
 start2:element<HTMLButtonElement>('#start-camera-2'),
 stop2:element<HTMLButtonElement>('#stop-camera-2'),
 status2:element<HTMLElement>('#camera-status-2'),
 trackerTypeSelect:element<HTMLSelectElement>('#tracker-type'),
 trackerTypeStatus:element<HTMLElement>('#tracker-type-status'),
 stereoViewDot:element<HTMLElement>('#stereo-view-dot'),
 stereoViewLabel:element<HTMLElement>('#stereo-view-label'),
 stereoStatus:element<HTMLElement>('#stereo-match-status'),
 stereoQuick:element<HTMLButtonElement>('#start-stereo-all'),
 stereoQuickStatus:element<HTMLElement>('#stereo-quick-status'),
 arucoCorrection:element<HTMLInputElement>('#aruco-correction'),
 cornerDebug:element<HTMLInputElement>('#corner-debug'),
 cornerDebugStatus:element<HTMLElement>('#corner-debug-status'),
 stableDepth:element<HTMLInputElement>('#stable-depth'),
 rotationSolverStatus:element<HTMLElement>('#rotation-solver-status'),
 roiDecodeToggle:element<HTMLInputElement>('#roi-decode'),
 };
}
