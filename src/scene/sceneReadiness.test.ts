import {expect,it} from 'vitest';
import {beginSceneLoad,revealWhenSceneReady,SCENE_REVEAL_FRAMES,SCENE_REVEAL_TIMEOUT_MS} from './sceneReadiness';

function harness(){
 const element={style:{opacity:''},dataset:{} as Record<string,string>} as unknown as HTMLElement;
 const queue:Array<()=>void>=[];let time=0;
 const step=(ms=16)=>{time+=ms;const next=queue.shift();next?.();};
 return {element,queue,step,frame:(callback:()=>void)=>queue.push(callback),now:()=>time};
}

it('stays hidden while a load is pending, then shows after a few frames',()=>{
 const h=harness(),done=beginSceneLoad();
 revealWhenSceneReady(h.element,h.frame,h.now);
 for(let i=0;i<10;i++)h.step();
 expect(h.element.style.opacity).toBe('0');
 done();
 for(let i=0;i<=SCENE_REVEAL_FRAMES;i++)h.step();
 expect(h.element.style.opacity).toBe('');
 expect(h.element.dataset.sceneReady).toBe('true');
});

it('shows the scene after the time limit even if a load never finishes',()=>{
 const h=harness(),done=beginSceneLoad();
 revealWhenSceneReady(h.element,h.frame,h.now);
 h.step(SCENE_REVEAL_TIMEOUT_MS+1);
 expect(h.element.style.opacity).toBe('');
 done();
});
