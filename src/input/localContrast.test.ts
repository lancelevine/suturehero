import {describe,expect,it} from 'vitest';
import {markerContrastMode,normaliseLocalContrast,normaliseLocalContrastTwoScale} from './localContrast';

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
 expect(markerContrastMode('')).toBe('twoScale');
 expect(markerContrastMode('?markerContrast=local')).toBe('local');
 expect(markerContrastMode('?markerContrast=off')).toBe('off');
});

describe('two-scale local contrast', () => {
 // A close marker: 24 px black and white cells (wider than the 8 px window), checkerboard, mid-grey levels 60/180.
 const width = 96, height = 96;
 const cells = new Uint8Array(width * height);
 for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) cells[y * width + x] = ((Math.floor(x / 24) + Math.floor(y / 24)) % 2) ? 180 : 60;
 const centreOfCell = (cx: number, cy: number) => (cy * 24 + 12) * width + cx * 24 + 12;

 it('keeps the centres of wide cells black or white (the single window turns them grey)', () => {
  const single = normaliseLocalContrast(cells, width, height);
  const twoScale = normaliseLocalContrastTwoScale(cells, width, height);
  const dark = centreOfCell(1, 1), light = centreOfCell(1, 2);
  expect(Math.abs(single[dark] - 128)).toBeLessThan(5);
  expect(twoScale[dark]).toBeLessThan(100);
  expect(twoScale[light]).toBeGreaterThan(156);
 });

 it('matches the single window where the small window has contrast', () => {
  // Dim, low-contrast stripes 4 px wide (like a shadowed crease): every small window sees them.
  const stripes = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) stripes[y * width + x] = (Math.floor(x / 4) % 2) ? 40 : 28;
  const single = normaliseLocalContrast(stripes, width, height);
  const twoScale = normaliseLocalContrastTwoScale(stripes, width, height);
  for (let i = 40 * width; i < 56 * width; i++) expect(Math.abs(twoScale[i] - single[i])).toBeLessThanOrEqual(1);
 });
});
