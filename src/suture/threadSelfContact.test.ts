import {describe,expect,it} from 'vitest';
import * as THREE from 'three';
import {threadSelfContactRequested} from './threadSelfContact';
import {ThreadStrand} from './ThreadStrand';

describe('threadSelfContactRequested', () => {
  it('is off by default and on with ?threadSelfContact=1', () => {
    expect(threadSelfContactRequested('')).toBe(false);
    expect(threadSelfContactRequested('?threadSelfContact=0')).toBe(false);
    expect(threadSelfContactRequested('?threadSelfContact=1')).toBe(true);
  });
});

describe('ThreadStrand.selfContact', () => {
  it('skips self-contact when off', () => {
    const strand=new ThreadStrand(1,20);
    let calls=0;
    const resolve=strand['contact'].resolve.bind(strand['contact']);
    strand['contact'].resolve=(...args:Parameters<typeof resolve>)=>{calls++;return resolve(...args);};
    strand.advance(1/60,new Map([[0,new THREE.Vector3()]]),()=>-10);
    expect(calls).toBeGreaterThan(0);
    calls=0;
    strand.selfContact=false;
    strand.advance(1/60,new Map([[0,new THREE.Vector3()]]),()=>-10);
    expect(calls).toBe(0);
  });
});
