import {expect,it} from 'vitest';
import {invertMessage} from './invertMessage';
it('names both reversed turns and when the boxes do not apply',()=>{
 const text=invertMessage(0,1,true);
 expect(text).toContain('Changed the forward/back tilt direction; shaft roll also adjusted');
 expect(text).toContain('ignores these boxes');
 expect(invertMessage(-1,-1,false)).toBe('Direction updated · previewing live. Save to keep it.');
});
