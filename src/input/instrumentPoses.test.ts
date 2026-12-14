import {expect,it} from 'vitest';
import {workspaceInstrument,WORKSPACE_DRIVER_GRACE_MS} from './instrumentPoses';

it('feeds workspace setup from the needle driver, or the forceps when the driver is not in stereo',()=>{
 expect(workspaceInstrument('needleDriver',1000,-Infinity)).toBe(true);
 expect(workspaceInstrument('forceps',1000,-Infinity)).toBe(true);
 expect(workspaceInstrument('forceps',1000,1000-WORKSPACE_DRIVER_GRACE_MS/2)).toBe(false);
 expect(workspaceInstrument('scissors',1000,-Infinity)).toBe(false);
});
