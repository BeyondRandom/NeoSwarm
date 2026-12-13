import test from 'node:test';
import assert from 'node:assert/strict';
import {waveTexture} from '../src/ocean.js';
import {T,scenery} from '../src/geometry.js';
import {harborView} from '../src/view.js';

test('ocean spectrum is repeatable, filtered and has usable slope and crest ranges',()=>{
  const a=waveTexture(),b=waveTexture();
  assert.deepEqual(a.image.data,b.image.data);
  assert.ok(a.generateMipmaps&&a.wrapS===T.RepeatWrapping&&a.wrapT===T.RepeatWrapping);
  for(let k=0;k<4;k++){
    let power=0,clipped=0;
    for(let i=k;i<a.image.data.length;i+=4){
      const v=a.image.data[i];
      power+=(v-128)**2;
      if(v===0||v===255)clipped++;
    }
    const n=a.image.width*a.image.height;
    assert.ok(power/n>1500&&clipped/n<.015);
  }
});

test('both shallow shelves follow the moving island banks and the beach',()=>{
  const banks=scenery(new T.Scene()),initial=banks.coasts.slice();
  banks.update([{key:'shoals',actions:120,live:true,mix:{}}]);
  banks.animate(.1,true,0);
  assert.notDeepEqual(banks.coasts,initial);
  for(let j=0;j<50;j++){
    const [west,rock,east,sand]=banks.coasts.slice(j*4,j*4+4);
    assert.ok(west>0&&rock>west&&east>0&&sand>east);
    assert.ok(Math.abs(sand-(banks.edges[j]+banks.edges[j+1])/2)<.001);
  }
});

test('lowest visible water stays beyond near clipping plane at sea level',()=>{
  const view=harborView();
  for(const w of [2,8.5,22,50]){
    const {camera}=view(new T.Vector3(),0,0,w,2,{offset:0,base:160,mix:1});
    const ray=new T.Raycaster();
    ray.setFromCamera({x:0,y:-1},camera);
    const water=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());
    assert.ok(water.project(camera).z>=-1);
  }
});

import {harborTide} from '../src/ocean.js';
import {harborDate} from '../src/ephemeris.mjs';
test('tide turns twice each way per lunar day and flow follows the water level',()=>{
  const origin=Date.UTC(2026,11,13);
  let last=harborTide(origin),turns=0;
  for(let i=1;i<=1490;i++){
    const at=origin+i*60000;
    const {height,flow}=harborTide(at);
    assert.ok(Math.abs(height)<=1&&Math.abs(flow)<=1);
    if(flow*last.flow<0)turns++;
    if(Math.abs(flow)>.025)assert.equal(Math.sign(height-last.height),Math.sign(flow));
    last={height,flow};
  }
  assert.equal(turns,4);
});
test('harbor day speed changes tide timing and spring tides exceed neaps',()=>{
  const simulated=Date.UTC(2000,0,6,18,14);
  const tide=(seconds,time)=>harborTide(harborDate(time,{wall:0,simulated,seconds}));
  assert.deepEqual(tide(600,155000),tide(1200,310000));
  const peak=day=>Math.max(...Array.from({length:144},(_,i)=>
    harborTide(simulated+86400000*day+600000*i).height));
  assert.ok(peak(0)>.95&&peak(7)<.6);
});
