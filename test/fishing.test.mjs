import test from 'node:test';
import assert from 'node:assert/strict';
import {T,group} from '../src/geometry.js';
import {shoal} from '../src/maritime.js';
import {haulStroke} from '../src/fishing.js';
import {waterfront} from '../src/waterfront.js';
import {trip,season} from '../src/tides.mjs';

test('individual fish approach on distinct headings and change paths on the next voyage',()=>{
  const world=new T.Scene(),tick=shoal(group(world),1,false);
  const fish=world.children[1].children[0];
  function sample(time){
    tick(trip(time,1),time);
    return Array.from({length:fish.count},(_,i)=>{
      const m=new T.Matrix4();fish.getMatrixAt(i,m);
      return [m.elements[12],m.elements[14],Math.atan2(m.elements[8],m.elements[10])];
    });
  }
  const a=sample(10),b=sample(11);
  assert.ok(new Set(a.map(f=>Math.round(f[2]*2))).size>6);
  assert.ok(a.filter(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])>.25).length>20);
  assert.ok(Math.max(...a.map(f=>f[1]))-Math.min(...a.map(f=>f[1]))>3);
  assert.notDeepEqual(a,sample(10+season));
  assert.deepEqual(a,sample(10));
});

test('haul alternates hands with eight distinct pulls and brief recoil',()=>{
  for(const heavy of [true,false]){
    let last=0,back=false,pulls=0;
    const grips=[];
    for(let i=0;i<=750;i++){
      const {draw,grip}=haulStroke(23+i/100,heavy);
      if(draw<last&&!back){back=true;pulls++;}
      if(draw>last)back=false;
      if(Math.abs(grip)>.9&&Math.sign(grip)!==grips.at(-1))grips.push(Math.sign(grip));
      last=draw;
    }
    assert.equal(pulls,8);
    assert.equal(grips.length,8);
    assert.ok(Math.abs(1-last)<1e-6);
  }
});

test('haul rope stays between the palms and connects to the bridle through the lift',()=>{
  const world=new T.Scene(),town=waterfront(world);
  const lines=world.getObjectByName('Purse lines'),rope=lines.parent.getObjectByName('Haul rope');
  const at=i=>new T.Vector3().fromBufferAttribute(lines.geometry.attributes.position,i);
  for(let i=0;i<85;i++){
    town.animate(23+i/10+2*season-trip(0,0).t,1,0);
    assert.ok(rope.visible&&lines.visible);
    rope.updateMatrix();
    const grip=new T.Vector3(0,-.5,0).applyMatrix4(rope.matrix);
    const eye=new T.Vector3(0,.5,0).applyMatrix4(rope.matrix);
    assert.ok(eye.distanceTo(at(1))<.0001);
    assert.ok(grip.distanceTo(at(8))+grip.distanceTo(at(9))-at(8).distanceTo(at(9))<.0001);
  }
});
