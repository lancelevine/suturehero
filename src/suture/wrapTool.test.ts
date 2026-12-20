import {expect,test} from 'vitest';
import {chooseWrapTool,wrapEitherToolRequested} from './wrapTool';

test('wrapping either tool is the default and ?wrapTool=driver restores driver only',()=>{
  expect(wrapEitherToolRequested('')).toBe(true);
  expect(wrapEitherToolRequested('?wrapTool=driver')).toBe(false);
});

test('the wrapped tool switches only when the other leads clearly',()=>{
  expect(chooseWrapTool('right',0.1,0.3,true)).toBe('right');
  expect(chooseWrapTool('right',0.1,-0.9,true)).toBe('left');
  expect(chooseWrapTool('left',0.5,-0.4,true)).toBe('left');
  expect(chooseWrapTool('left',1.2,0.2,true)).toBe('right');
});

test('the forceps is never chosen when its prongs do not collide',()=>{
  expect(chooseWrapTool('left',0,2,false)).toBe('right');
});
