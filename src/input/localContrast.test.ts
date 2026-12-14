import {expect,it} from 'vitest';
import {markerContrastMode,normaliseLocalContrast} from './localContrast';

function image(width:number,height:number,value:(x:number,y:number)=>number){
 const grey=new Uint8Array(width*height);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)grey[y*width+x]=value(x,y);
 return grey;
}

it('maps flat regions to mid-grey without amplifying them',()=>{
 const out=normaliseLocalContrast(image(40,40,()=>30),40,40);
 expect(Math.min(...out)).toBe(128);
 expect(Math.max(...out)).toBe(128);
});

it('gives a dim edge the same contrast as a bright one',()=>{
 const width=80,height=20;
 // Left half: dim edge 20→40. Right half: bright edge 120→240.
 const grey=image(width,height,x=>x<40?(x<20?20:40):(x<60?120:240));
 const out=normaliseLocalContrast(grey,width,height);
 const dimStep=out[10*width+21]-out[10*width+18];
 const brightStep=out[10*width+61]-out[10*width+58];
 expect(dimStep).toBeGreaterThan(60);
 expect(Math.abs(dimStep-brightStep)).toBeLessThan(10);
});

it('keeps dark pixels darker than light ones',()=>{
 const width=30,height=30;
 const grey=image(width,height,(x,y)=>(x>10&&x<20&&y>10&&y<20)?10:60);
 const out=normaliseLocalContrast(grey,width,height);
 expect(out[15*width+15]).toBeLessThan(out[15*width+5]);
});

it('is on by default and off with ?markerContrast=off',()=>{
 expect(markerContrastMode('')).toBe('local');
 expect(markerContrastMode('?markerContrast=local')).toBe('local');
 expect(markerContrastMode('?markerContrast=off')).toBe('off');
});
