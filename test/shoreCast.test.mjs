import test from 'node:test';
import assert from 'node:assert/strict';
import {T,scenery} from '../src/geometry.js';
import {waterfront} from '../src/waterfront.js';
import {shoreCast} from '../src/shoreCast.mjs';

test('an angler only starts casts that fit the trip and can miss a bite',()=>{
  assert.equal(shoreCast(0,10,0,0,0),null);
  assert.equal(shoreCast(6,18,0,0,0).caught,true);
  assert.equal(shoreCast(23,18,0,0,1).caught,false);
  assert.equal(shoreCast(6,18,0,0,3).caught,false);
});

test('pole catch travels from line to net to market before the angler returns home',()=>{
  const scene=new T.Scene(),banks=scenery(scene),town=waterfront(scene,banks.porchTrail);
  const person=scene.getObjectByName('Shore angler'),shop=scene.getObjectByName('Fish stall 3');
  const fish=person.getObjectsByProperty('name','Rod catch');
  const crank=person.getObjectByName('Reel crank');
  const step=t=>town.animate(t,1,0);
  step(0);step(7);
  const rotation=crank.rotation.x;
  step(9);
  assert.ok(crank.rotation.x>rotation&&fish[0].visible);
  step(12.5);
  assert.ok(fish[0].position.y>.8);
  for(const t of [15,19,32,40,49,53,60,70,79,80.02])step(t);
  assert.equal(fish.filter(f=>f.visible).length,2);
  assert.ok(fish[0].position.distanceTo(person.getObjectByName('Hip net').position)<.14);
  step(84.8);
  assert.ok(Math.abs(person.position.x-shop.position.x)<.1);
  step(86.68);
  assert.ok(fish[0].position.z>.6&&fish[0].visible);
  step(87.6);
  assert.ok(shop.getObjectByName('Market knife').visible);
  step(91);
  assert.ok(shop.getObjectByName('Payment').visible);
  assert.ok(!fish.some(f=>f.visible));
  step(104.7);
  assert.ok(person.visible&&person.position.distanceTo(banks.porchTrail.points[0])<.75);
  step(108);
  assert.equal(person.visible,false);
});

test('storm sends anglers directly home without booking the counter',()=>{
  const scene=new T.Scene(),town=waterfront(scene,scenery(scene).porchTrail);
  const angler=scene.getObjectByName('Shore angler');
  for(let i=0;i<65;i++){
    town.animate(i,1,i>16?1:0);
    if(angler.visible)assert.ok(angler.position.x>18);
  }
  assert.equal(angler.visible,false);
});

test('pole anglers clear one another, beach guests and tour traffic during storm recalls',()=>{
  const scene=new T.Scene(),town=waterfront(scene,scenery(scene).porchTrail);
  const anglers=scene.getObjectsByProperty('name','Shore angler');
  const walkers=scene.children.filter(p=>/^(Shore angler|Sunbather|(?:Solo hiker|Tour guide|Visitor) 1\/)/.test(p.name));
  let passed=false;
  for(let frame=0;frame<4800;frame++){
    const t=frame/4;
    town.animate(t,1,t>100&&Math.sin(t*.104)>.52?1:0,1);
    for(const a of anglers){
      if(!a.visible)continue;
      for(const b of walkers){
        if(a===b||!b.visible||b.scale.x<.5)continue;
        const d=a.position.distanceTo(b.position);
        assert.ok(d>.65,`${b.name} crowded an angler at ${t}s (${d})`);
        if(b.name==='Shore angler'&&a.position.x>21&&a.position.x<36&&d<1)passed=true;
      }
    }
  }
  assert.ok(passed);
});

test('harbor walkers, residents, stalls and boat crews keep body clearance in world space',()=>{
  const world=new T.Scene(),banks=scenery(world),town=waterfront(world,banks.porchTrail);
  const people=[];
  world.traverse(o=>{
    if(/^(Farmer|Shore angler|Sunbather|Tour guide|Visitor|Solo hiker|sailor|visitor|vendor)/.test(o.name))
      people.push(o);
  });
  assert.equal(people.filter(o=>o.name==='Farmer').length,6);
  assert.equal(people.filter(o=>o.name.startsWith('sailor')).length,4);
  const points=people.map(()=>new T.Vector3());
  let sharedPorch=false;
  for(let j=0;j<4800;j++){
    const t=j/4,storm=t>400&&t%137>95?1:0;
    banks.animate(.25,false,t,1,storm);
    town.animate(t,1,storm,1);
    for(const [i,person] of people.entries()){
      if(!person.visible||person.scale.x<.5)continue;
      const a=person.getWorldPosition(points[i]);
      for(let k=0;k<i;k++){
        const other=people[k],b=points[k];
        if(!other.visible||other.scale.x<.5||Math.abs(a.y-b.y)>.98)continue;
        if(person.name==='Shore angler'&&other.name==='Farmer'&&
            a.x>21.5&&a.x<22.5&&b.x>21.5&&Math.abs(a.z-b.z)<2)sharedPorch=true;
        if(Math.abs(a.x-b.x)>.69)continue;
        assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.69,
          `${person.name} and ${other.name} collided at ${t}s`);
      }
    }
  }
  assert.ok(sharedPorch);
});
