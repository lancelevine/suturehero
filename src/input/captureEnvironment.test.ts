import {expect,it} from 'vitest';
import {createCaptureEnvironment} from './captureEnvironment';
import {FLOW_MIN_INTERVAL_MS} from './captureScheduling';

it('falls back to display-paced capture when the video has no frame callback',()=>{
 const video={} as HTMLVideoElement;
 const groups=[[1,2]];
 const capture=createCaptureEnvironment({video,roiDecode:()=>true,decodeSearchGroups:()=>groups});
 expect(capture.frameDriven()).toBe(false);
 expect(capture.trackFramesActive()).toBe(false);
 expect(capture.flowMinIntervalMs()).toBe(FLOW_MIN_INTERVAL_MS.display);
 expect(capture.environment.roiDecode()).toBe(true);
 expect(capture.environment.decodeSearchGroups()).toBe(groups);
 expect(capture.environment.flowMinIntervalMs()).toBe(FLOW_MIN_INTERVAL_MS.display);
});
