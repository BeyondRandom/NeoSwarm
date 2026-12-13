import test from 'node:test';
import assert from 'node:assert/strict';
import {T,scenery} from '../src/geometry.js';
import {springDay,flowering,cherrySeason} from '../src/sakura.js';
import {harborDate} from '../src/ephemeris.mjs';

test('Honshu spring uses Japan midnight and peaks one simulated week after opening',()=>{
  for(const year of [2027,2028]){
    const anchor={simulated:Date.UTC(year,2,27,15),wall:0};
    const date=minutes=>springDay(harborDate(minutes*60000,anchor));
    assert.equal(date(0),0);
    assert.equal(flowering(date(-1)),0);
    assert.equal(flowering(date(70)),.5);
    assert.equal(flowering(date(140)),1);
    assert.equal(flowering(date(210)),.5);
    assert.equal(flowering(date(280)),0);
    assert.equal(flowering(date(160),1),1);
  }
});

test('cherry groves bloom and shed without moving the trees or leaving petals in summer',()=>{
  const world=new T.Group(),coast=scenery(world),update=cherrySeason(world);
  coast.update([{key:'test',plan:42,actions:7}]);
  coast.animate(1,true,0);
  const mesh=world.getObjectByName('Sakura clusters'),petals=world.getObjectByName('Falling cherry petals');
  const canopy=[];
  world.traverse(m=>{if(m.userData.sakura)canopy.push(m);});
  assert.ok(canopy.length>=4);
  const colors=()=>canopy.map(m=>m.instanceColor.array.slice());
  const matrices=canopy.map(m=>m.instanceMatrix.array.slice());
  update(new Date('2027-03-19'),2);
  const green=colors();
  assert.equal(mesh.count,0);
  update(new Date('2027-04-04'),2);
  assert.notDeepEqual(colors(),green);
  assert.ok(mesh.count>100&&mesh.count<mesh.instanceMatrix.count);
  assert.ok(petals.count>0);
  const a=petals.instanceMatrix.array.slice();
  update(new Date('2027-04-04'),3);
  assert.notDeepEqual(petals.instanceMatrix.array,a);
  update(new Date('2027-04-04'),3,0,true);
  assert.equal(petals.count,0);
  update(new Date('2027-06-04'),5);
  assert.equal(mesh.count,0);
  assert.deepEqual(colors(),green);
  assert.deepEqual(canopy.map(m=>m.instanceMatrix.array),matrices);
});

import {waterfront} from '../src/waterfront.js';
import {sailing,boarding,excursion} from '../src/trails.mjs';

test('both ferries grow with the bloom and keep each roster until the return voyage',()=>{
  const scene=new T.Group(),town=waterfront(scene);
  for(const side of [-1,1]){
    const guide=scene.getObjectByName('Tour guide '+side+'/0');
    const sizes=[3,4,5,6,7,6,5,4,3];
    for(const [i,size] of sizes.entries()){
      const t=(i+1)*sailing+24-(side<0?sailing/2:0);
      town.animate(t,1,0,(size-3)/4);
      assert.equal(guide.userData.groupSize,size);
      town.animate(t+9,1,0,0);
      const group=[1,2,4,5,6,7].map(slot=>scene.getObjectByName('Visitor '+side+'/'+slot));
      assert.equal(group.filter(o=>o.visible).length,size-1);
    }
  }
});

test('peak tour clears the gangway and keeps its spacing on both banks',()=>{
  for(const side of [-1,1]){
    const paths=Array.from({length:8},(_,i)=>excursion(i,side,true));
    for(let i=0;i<=boarding*30;i++){
      const positions=paths.map(f=>f(i/30)).filter((p,k)=>k<4||p.d> -1.84);
      positions.forEach(({x,z,finish},k)=>{
        assert.ok(finish<boarding-2);
        for(const p of positions.slice(k+1))assert.ok(Math.hypot(x-p.x,z-p.z)>.64);
      });
    }
  }
});
