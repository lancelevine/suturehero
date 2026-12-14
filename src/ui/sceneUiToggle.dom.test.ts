// @vitest-environment happy-dom
import {expect,it} from 'vitest';
import {mountSceneUiToggle,SCENE_UI_HIDDEN_CLASS,SCENE_UI_STORAGE_KEY,sceneUiStartsHidden} from './sceneUiToggle';

function memory(){const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);},data};}

it('starts hidden for people, shown for automated checks, and a saved choice wins',()=>{
 expect(sceneUiStartsHidden(null,false)).toBe(true);
 expect(sceneUiStartsHidden(null,true)).toBe(false);
 expect(sceneUiStartsHidden('shown',false)).toBe(false);
 expect(sceneUiStartsHidden('hidden',true)).toBe(true);
});

it('toggles the hidden class and remembers the choice',()=>{
 const viewport=document.createElement('div'),store=memory();
 const select=mountSceneUiToggle(viewport,store,false);
 expect(viewport.classList.contains(SCENE_UI_HIDDEN_CLASS)).toBe(true);
 select.value='shown';select.dispatchEvent(new Event('change'));
 expect(viewport.classList.contains(SCENE_UI_HIDDEN_CLASS)).toBe(false);
 expect(store.data.get(SCENE_UI_STORAGE_KEY)).toBe('shown');
});
