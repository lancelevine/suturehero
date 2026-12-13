import {expect,it} from 'vitest';
import {RELOAD_COOLDOWN_MS,reloadOnce,stylesheetMissing} from './staleDeployReload';

function memoryStore(){const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};}

it('reloads once, then not again within the cooldown',()=>{
 const store=memoryStore();let reloads=0;
 expect(reloadOnce(store,1_000_000,()=>reloads++)).toBe(true);
 expect(reloadOnce(store,1_000_000+1000,()=>reloads++)).toBe(false);
 expect(reloadOnce(store,1_000_000+RELOAD_COOLDOWN_MS+1,()=>reloads++)).toBe(true);
 expect(reloads).toBe(2);
});

it('still reloads once when storage is unavailable',()=>{
 let reloads=0;
 expect(reloadOnce(undefined,5,()=>reloads++)).toBe(true);
 expect(reloads).toBe(1);
});

it('treats an empty theme variable as a missing stylesheet',()=>{
 expect(stylesheetMissing('')).toBe(true);
 expect(stylesheetMissing(' #060b16')).toBe(false);
});
