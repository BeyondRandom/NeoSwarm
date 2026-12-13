import test from 'node:test';
import assert from 'node:assert/strict';
import {T} from '../src/geometry.js';
import {quayMarkers} from '../src/buoys.js';

test('only the exposed rear quay of each column gets a pair of markers',()=>{
  const world=new T.Group(),fleet=quayMarkers(world);
  const plots=[[-12,-5],[0,-5],[12,-5],[-12,5],[12,5],[-12,-15],[0,-15],[-12,-25]];
  for(const [x,z] of plots)fleet.extend(x,z);
  assert.equal(world.children.length,6);
  for(let t=0;t<60;t+=.25){
    fleet.animate(t,0,1);
    for(const [col,back] of [[-12,-25],[0,-15],[12,-5]]){
      const pair=world.children.filter(m=>Math.abs(m.position.x-col)<5);
      assert.equal(pair.length,2);
      for(const [i,{position:p}] of pair.entries()){
        assert.ok(Math.abs(p.x-col-(i?1:-1)*3.65)<.2);
        assert.ok(Math.abs(p.z-back+6.35)<.23);
        for(const [x,z] of plots)assert.ok(Math.abs(p.x-x)>6 || Math.abs(p.z-z)>5);
      }
    }
  }
});

test('storm waves increase lift and tilt while moorings stay bounded',()=>{
  const world=new T.Group(),fleet=quayMarkers(world);
  fleet.extend(0,-5);
  const [left,right]=world.children.map(m=>m.children[0]);
  function motion(storm){
    let lift=0,tilt=0,apart=0;
    for(let i=0;i<600;i++){
      fleet.animate(i/10,1,storm);
      assert.ok(Math.abs(left.position.y)<.16);
      lift+=left.position.y**2;
      tilt+=left.rotation.x**2+left.rotation.z**2;
      apart+=Math.abs(left.position.y-right.position.y);
    }
    assert.ok(apart>1);
    return {lift,tilt};
  }
  const calm=motion(0),rain=motion(.5),storm=motion(1);
  for(const k of ['lift','tilt'])assert.ok(calm[k]<rain[k]&&rain[k]<storm[k]);
});
