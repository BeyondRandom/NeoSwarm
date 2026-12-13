import test from 'node:test';
import assert from 'node:assert/strict';
import {edgeTile,passHeight,ridgeCap,surfProfile} from '../src/shores.js';
import {T,scenery} from '../src/geometry.js';
import {waterfront} from '../src/waterfront.js';
import {blueprint} from '../src/village.mjs';

test('outer ridges taper to the sea and preserve the dry beach and pier crossing',()=>{
  for(const s of [-1,1]){
    for(const j of [-28,21])for(let k=0;k<=edgeTile(s,j);k++)assert.ok(ridgeCap(s,j,k)<=.21);
    for(let j=-28;j<=21;j++)assert.ok(edgeTile(s,j)>=13);
  }
  for(let j=-7;j<=12;j++)assert.ok(edgeTile(1,j)>=21);
  assert.equal(passHeight(20),.43);
  assert.ok(Math.abs(passHeight(36.72)-.36)<.001);
});

test('log history changes shore terraces and waterline independently of project order',()=>{
  const log={opening:12,actions:120,messages:25,mix:{test:120},courses:[45,89]};
  const a=blueprint('same',{t:log}),b=blueprint('same',{t:{...log,courses:[45,1024]}});
  assert.deepEqual(surfProfile([a,b]),surfProfile([b,a]));
  assert.notDeepEqual(surfProfile([a]),surfProfile([b]));
  const scene=new T.Scene(),coast=scenery(scene);
  function heights(p){
    coast.update([{...p,key:'same'}]);coast.animate(1,true,15);
    const result=[];
    scene.traverse(m=>{
      if(!m.isInstancedMesh)return;
      const a=m.instanceMatrix.array;
      for(let i=0;i<m.count*16;i+=16){
        if(Math.abs(a[i+12])>31&&Math.abs(a[i+14])<6)result.push(a[i+13]);
      }
    });
    return result;
  }
  const first=heights(a);
  assert.notDeepEqual(heights(b),first);
  assert.deepEqual(heights(a),first);
});

test('beach visitors rest by day, leave at dusk and anglers commute after dark',()=>{
  const scene=new T.Scene(),town=waterfront(scene);
  const people=scene.getObjectsByProperty('name','Sunbather');
  const anglers=scene.getObjectsByProperty('name','Shore angler');
  assert.equal(people.length,2);assert.equal(anglers.length,2);
  town.animate(0,1,0);
  assert.ok(people.every(o=>o.visible&&o.rotation.x< -1.5));
  let walking=false,fishing=false;
  for(let i=1;i<=170;i++){
    town.animate(i,0,0);
    if(i>35)assert.ok(people.every(o=>!o.visible));
    if(i>40){
      walking ||= anglers.some(o=>o.visible&&o.position.x<34);
      fishing ||= anglers.some(o=>o.visible&&o.position.x>39.8);
    }
  }
  assert.ok(walking&&fishing);
  for(let i=171;i<210;i++)town.animate(i,1,1);
  assert.ok([...anglers,...people].every(o=>!o.visible));
});

test('continuous beach meets the ocean profile without moving the fishing positions',()=>{
  const scene=new T.Scene(),banks=scenery(scene);
  const surface=scene.getObjectByName('Tidal sand').geometry.attributes.position;
  const stride=surface.count/100;
  for(let seed=0;seed<12;seed++){
    banks.update([{key:String(seed),plan:seed*318,pattern:seed,actions:500}]);
    banks.animate(.1,true,3);
    for(let row=0;row<50;row++){
      for(const end of [0,1]){
        const base=(2*row+end)*stride;
        const sea=base+stride-2;
        if(row+end===0||row+end===50)assert.ok(surface.getY(sea)<0);
        else assert.equal(surface.getY(sea),0);
        assert.equal(surface.getX(sea),banks.edges[row+end]);
        for(let n=2;n<stride;n++)assert.ok(surface.getX(base+n)>surface.getX(base+n-1));
        if(row>=21&&row<=40)assert.ok(surface.getX(base+2)>39.9);
      }
    }
  }
});

test('walkers leave temporary trails confined to dry sand',()=>{
  const scene=new T.Scene(),town=waterfront(scene);
  town.animate(0,1,0);
  const trails=scene.getObjectsByProperty('name','Fading footprints');
  assert.equal(trails.length,4);
  assert.ok(trails.some(t=>t.count>0));
  for(const trail of trails)for(let i=0;i<trail.count;i++){
    const pos=trail.instanceMatrix.array.slice(i*16+12,i*16+15);
    assert.ok(pos[0]>36&&pos[0]<40&&pos[1]>.36&&pos[2]<10.2);
  }
  for(let i=1;i<60;i++)town.animate(i,0,1);
  assert.ok(trails.every(t=>!t.visible));
});

