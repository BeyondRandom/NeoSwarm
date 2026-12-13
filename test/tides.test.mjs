import test from 'node:test';
import assert from 'node:assert/strict';
import {shoreline,trip,season,route,trawler} from '../src/tides.mjs';

test('banks respond to the project mix independently of listing order and protect docks',()=>{
  const a={key:'first',live:true,plan:31,kind:1,tiers:2,bays:1,actions:560};
  const b={...a,key:'second',kind:3};
  const both=shoreline([a,b]);
  assert.deepEqual(both,shoreline([b,a]));
  assert.deepEqual(both,shoreline([{...a,actions:561},b]));
  for(const start of [0,50]){
    assert.notDeepEqual(both.slice(start,start+50),shoreline([a]).slice(start,start+50));
    for(let j=10;j<=13;j++)assert.equal(Math.abs(both[start+28+j]),0);
    for(const n of both.slice(start,start+50))assert.ok(Number.isFinite(n)&&Math.abs(n)<2.8);
  }
});

test('four crews stagger trips, lower nets at sea and land cargo only at dock',()=>{
  const boats=[0,1,2,3];
  for(let time=0;time<season*3;time+=.25){
    const now=boats.map(i=>trip(time,i));
    assert.equal(new Set(now.map(p=>p.t)).size,4);
    assert.ok(now.filter(p=>p.depth>0).length<=1);
    for(const p of now){
      if(p.depth>0)assert.ok(p.distance>.98);
      if(p.landing>0||p.sale>0)assert.equal(p.distance,0);
      if(p.sale>0)assert.equal(p.landing,1);
    }
  }
  for(const i of boats){
    const squidTrips=[0,1,2].filter(j=>trip(j*season,i).squid);
    assert.equal(squidTrips.length,trawler(i)?2:0);
  }
});

test('each voyage changes fishing grounds, holds during the cast and returns to its own berth',()=>{
  for(let i=0;i<4;i++){
    const start=season-trip(0,i).t;
    const dock=route(start,i),spot=route(start+21,i);
    assert.deepEqual(route(start+30,i),spot);
    assert.deepEqual(route(start+54,i),dock);
    assert.notDeepEqual(route(start+season+21,i),spot);
    assert.ok(spot.z>dock.z+9);
  }
});

test('cast mesh spreads, purses and stows without invalid boat transforms',async()=>{
  const {T}=await import('../src/geometry.js');
  const {waterfront}=await import('../src/waterfront.js');
  const world=new T.Scene(),town=waterfront(world);
  const mesh=world.getObjectByName('Cast mesh');
  const span=t=>{
    town.animate(t+season-trip(0,0).t);
    world.updateMatrixWorld();
    mesh.geometry.computeBoundingBox();
    return mesh.geometry.boundingBox.getSize(new T.Vector3()).x*mesh.parent.scale.x;
  };
  assert.ok(span(17)<.5);
  assert.ok(span(21)>3.5);
  assert.ok(span(28)<3.3);
  span(33);
  assert.equal(mesh.parent.visible,false);
  for(let k=0;k<season*3;k++){
    town.animate(k);
    world.updateMatrixWorld();
    world.traverseVisible(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)));
  }
});

test('fish remain over the fishing ground as the boat turns, then scatter',async()=>{
  const {T,group}=await import('../src/geometry.js');
  const {shoal}=await import('../src/maritime.js');
  const scene=new T.Scene(),boat=group(scene),tick=shoal(boat,0,true);
  const fish=scene.children[1],start=season-trip(0,0).t;
  tick(trip(start+16,0),start+16);
  assert.ok(fish.visible);
  const spot=fish.position.clone();
  tick(trip(start+19,0),start+19);
  assert.ok(spot.distanceTo(fish.position)<1e-8);
  tick(trip(start+23,0),start+23);
  assert.equal(fish.visible,false);
});

test('rain stays out of the mirror pass and clears with the fog',async()=>{
  const {T}=await import('../src/geometry.js');
  const {weather}=await import('../src/maritime.js');
  const scene=new T.Scene(),tick=weather(scene),center=new T.Vector3();
  tick(112,center,16,0,true);
  assert.equal(scene.children[0].visible,false);
  tick(112,center,16,0);
  assert.ok(scene.children[0].visible&&scene.fog);
  assert.ok(scene.children[0].geometry.attributes.position.array.every(Number.isFinite));
  tick(200,center,16,0);
  assert.equal(scene.children[0].visible,false);
  assert.equal(scene.fog,null);
});

test('beacon, spotlight and ocean agree through one slow revolution',async()=>{
  const {T,group}=await import('../src/geometry.js');
  const {aim,period,beacon,lighthouse}=await import('../src/beacon.js');
  const {ocean}=await import('../src/harbor.js');
  const scene=new T.Scene(),rock=group(scene,beacon.x,0,beacon.z);
  const tick=lighthouse(rock),water=ocean(scene),u=water.material.uniforms;
  const shaft=scene.getObjectByName('Beacon mist'),light=scene.getObjectByProperty('isSpotLight',true);
  assert.equal(period,36);
  // Every point on the shaft lies at the lamp or on the spotlight rim.
  const vertices=shaft.geometry.attributes.position;
  let apex=false,rim=false;
  for(let j=0;j<vertices.count;j++){
    const p=new T.Vector3().fromBufferAttribute(vertices,j);
    const r=Math.hypot(p.x,p.y);
    if(p.length()<1e-5){apex=true;continue;}
    assert.ok(Math.abs(p.z-light.distance)<1e-5);
    if(r>1e-5){
      rim=true;
      assert.ok(Math.abs(Math.atan2(r,p.z)-light.angle)<1e-5);
    }
  }
  assert.ok(apex&&rim);
  for(let i=0;i<=144;i++){
    const time=i*period/144;
    tick(time,0);scene.updateMatrixWorld();
    u.clock.value=time;water.onBeforeRender();
    assert.ok(shaft.getWorldDirection(new T.Vector3()).distanceTo(u.axis.value)<1e-6);
    const origin=light.getWorldPosition(new T.Vector3());
    assert.ok(origin.distanceTo(u.source.value)<1e-6);
    const direction=light.target.getWorldPosition(new T.Vector3()).sub(origin).normalize();
    assert.ok(direction.distanceTo(u.axis.value)<1e-6);
    assert.ok(-origin.y/direction.y>0&&-origin.y/direction.y<light.distance);
  }
  assert.ok(aim(0,new T.Vector3()).distanceTo(u.axis.value)<1e-6);
  tick(0,1);assert.equal(light.intensity,0);assert.equal(shaft.visible,false);
});

test('automatic weather alternates storm fronts and clear spells, manual levels stay distinct',async()=>{
  const {intensity,levels,sunlight}=await import('../src/sky.js');
  const samples=Array.from({length:1600},(_,s)=>intensity(s,'auto'));
  assert.ok(samples.every(v=>v>=0&&v<=1));
  assert.ok(samples.includes(0)&&samples.includes(1));
  for(const [key,value] of Object.entries(levels))assert.equal(intensity(99,key),value);

  const solar={sunrise:[10000],sunset:[50000]};
  const at=t=>sunlight(t*1000,solar,'auto',0);
  assert.ok(at(8000)<at(10000)&&at(10000)<at(12000));
  assert.ok(at(48000)>at(50000)&&at(50000)>at(52000));
});

test('lightning is intermittent, reflects with the world and respects reduced motion',async()=>{
  const {T}=await import('../src/geometry.js');
  const {thunder}=await import('../src/maritime.js');
  const scene=new T.Scene(),tick=thunder(scene),center=new T.Vector3();
  assert.equal(tick(0,1,false,center,20),0);
  assert.ok(tick(1.4,1,false,center,20)>.5);
  const bolt=scene.children[0];
  assert.ok(bolt.visible);
  for(const mesh of bolt.children.filter(m=>m.isInstancedMesh)){
    assert.ok(mesh.count>100&&mesh.count<=mesh.instanceMatrix.count);
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  }
  assert.equal(tick(1.5,1,true,center,20),0);
  assert.equal(bolt.visible,false);
  assert.equal(tick(2,.75,false,center,20),0);
});


test('tour groups keep their spacing, walk on the trail, and reboard before sailing',async()=>{
  const {excursion,boarding,trailHeight,trailX,ferryClock,sailing}=await import('../src/trails.mjs');
  for(const side of [-1,1]){
    const paths=[0,1,2,3].map(id=>excursion(id,side));
    let last;
    for(let frame=0;frame<=boarding*50;frame++){
      const t=frame/50,poses=paths.map(path=>path(t));
      poses.forEach(({x,y,z,finish,walk},i)=>{
        assert.ok(finish<boarding-2&&walk>=0&&walk<=1);
        if(last)assert.ok(Math.hypot(x-last[i].x,z-last[i].z,y-last[i].y)<.032);
        for(const p of poses.slice(i+1))assert.ok(Math.hypot(x-p.x,z-p.z)>.64);
        if(z<9.5&&i<3&&!(side<0&&z===-5.5)){
          assert.ok(Math.abs(y-trailHeight(z))<.005);
          const offset=side*x-trailX(z,side);
          if((side>0&&z>=2.25)||(z>=0&&z<=2.25))assert.ok(Math.abs(offset+.39)<.005);
          else if(z>=-1.5&&z<=3.8)assert.ok(offset>=-.395&&offset<.005);
          else assert.ok(Math.abs(offset)<.005);
        }
      });
      last=poses;
    }
    assert.ok(paths[3](31).x*side>21.5);
    assert.ok(paths[0](31).z< -5);
    assert.ok(last.every(p=>p.deck===1&&p.walk===0));
    assert.equal(ferryClock(0,side),ferryClock(sailing,side));
  }
});

test('Honshu clock advances one solar day in 20 minutes and preserves seasonal changes',async()=>{
  const {default:astro}=await import('suncalc');
  const {heavens,calendar,harborDate}=await import('../src/ephemeris.mjs');
  const now=Date.UTC(2026,11,13,3);
  const start=calendar(now,astro);
  assert.equal(+harborDate(now+1200000,start)-start.simulated,86400000);
  const seasons=[5,11].map(month=>{
    const times=astro.getTimes(new Date(Date.UTC(2026,month,21,3)),35,135);
    const duration=times.sunset-times.sunrise;
    const noon=heavens(times.solarNoon,astro).sun;
    const dusk=heavens(times.sunset,astro).sun;
    assert.ok(heavens(times.sunrise,astro).sun.x<noon.x&&noon.x<dusk.x);
    return {duration,noon,dusk};
  });
  const [summer,winter]=seasons;
  assert.ok(summer.duration>winter.duration+4*3600000);
  assert.ok(summer.noon.alt>winter.noon.alt+40);
  assert.ok(summer.dusk.x>winter.dusk.x+.1);
});

test('moon rises, transits and sets independently, with changing phase',async()=>{
  const {default:astro}=await import('suncalc');
  const {heavens}=await import('../src/ephemeris.mjs');
  const sky=h=>heavens(new Date(Date.UTC(2026,11,24,h)),astro);
  assert.equal(sky(6).moon.visible,0);
  assert.equal(sky(24).moon.visible,0);
  assert.ok(sky(16).moon.alt>sky(10).moon.alt&&sky(16).moon.alt>sky(22).moon.alt);
  assert.ok(sky(10).moon.x<sky(16).moon.x&&sky(16).moon.x<sky(22).moon.x);
  assert.ok(sky(16).fraction>.95&&sky(16+14*24).fraction<.05);
  assert.ok(sky(10).tilt!==sky(22).tilt);
});

test('torii sit on the two trail landings and the western path reaches the temple steps',async()=>{
  const {T,scenery}=await import('../src/geometry.js');
  const {templePlan,terrace}=await import('../src/temple.js');
  const {trailX,trailHeight,excursion}=await import('../src/trails.mjs');
  const scene=new T.Scene(),banks=scenery(scene);
  banks.update([{key:'changing',live:true,tiers:2,bays:2,actions:174}]);
  banks.animate(1,true,42);
  scene.updateMatrixWorld();
  const gates=scene.getObjectsByProperty('name','Trail torii');
  assert.equal(gates.length,2);
  for(const gate of gates){
    const {x,y,z}=gate.position,side=Math.sign(x);
    assert.equal(y,trailHeight(z));
    assert.equal(x,side*trailX(z,side));
    const tangent=new T.Vector3(side*(trailX(z+.125,side)-trailX(z-.125,side)),0,.25).normalize();
    assert.ok(gate.getWorldDirection(new T.Vector3()).dot(tangent)>.999);
  }
  const temple=scene.getObjectByName('Pine Lantern Temple');
  assert.ok(temple.position.distanceTo(new T.Vector3(terrace.x,terrace.y,terrace.z))<.001);
  for(const slot of [0,1,2]){
    const p=excursion(slot,-1)(34);
    assert.equal(p.z,terrace.z);
    assert.equal(p.y,terrace.y);
    assert.ok(p.x>terrace.x+3.21&&p.x<=-trailX(p.z,-1));
  }
  assert.deepEqual(templePlan(12),templePlan(12));
  assert.notDeepEqual(templePlan(12),templePlan(13));
});
 
test('six farmhouse routes stay anchored while the shoreline changes',async()=>{
  const {T,scenery}=await import('../src/geometry.js');
  const scene=new T.Scene(),banks=scenery(scene);
  const homes=scene.getObjectsByProperty('name','Farmhouse');
  const paths=scene.getObjectsByProperty('name','Farm trails');
  const farmers=scene.getObjectsByProperty('name','Farmer');
  assert.equal(homes.length,6);
  assert.equal(paths.length,2);
  assert.equal(farmers.length,6);
  function snapshot(){
    scene.updateMatrixWorld();
    const result=[];
    for(const root of [...paths,...homes,...farmers])root.traverse(o=>{
      result.push(...o.matrixWorld.elements);
      if(o.isInstancedMesh)result.push(...o.instanceMatrix.array);
    });
    return result;
  }
  banks.animate(0,true,0);
  const initial=snapshot();
  const coast=homes[0].parent.children.filter(o=>o.isInstancedMesh).sort((a,b)=>b.count-a.count)[0];
  const before=coast.instanceMatrix.array.slice();
  for(const key of ['pine','cedar','maple']){
    banks.update([{key,live:true,plan:31,kind:1,tiers:2,bays:1,actions:560}]);
    for(const reduced of [false,true]){
      banks.animate(.6,reduced,0);
      assert.deepEqual(snapshot(),initial);
    }
  }
  assert.notDeepEqual(coast.instanceMatrix.array,before);
  // Measure arrival at the actual veranda landing, including the
  // dedicated produce steps on the southeast farmhouse.
  const landings=homes.map(h=>h.localToWorld(new T.Vector3(
    h.position.x>0&&h.position.z>0?-1:0,.095,1.21)));
  const distances=farmers.map(()=>[]),range=farmers.map(()=>0);
  for(let i=0;i<360;i++){
    const prev=farmers.map(o=>o.position.clone());
    banks.animate(.1,false,i/10);
    farmers.forEach((o,k)=>{
      assert.ok(o.position.distanceTo(prev[k])<.12);
      distances[k].push(o.position.distanceTo(landings[k]));
      range[k]=Math.max(range[k],o.position.distanceTo(homes[k].position));
    });
  }
  for(const [k,d] of distances.entries()){
    assert.ok(Math.min(...d)<.02);
    assert.ok(range[k]>4);
  }
});

test('10 minute days preserve the current sky on speed changes and reload',async()=>{
  const {harborDate,setDayLength}=await import('../src/ephemeris.mjs');
  const start={wall:0,simulated:Date.UTC(2026,3,1)};
  const fast=setDayLength(300000,start,'cycle10');
  assert.equal(fast.simulated,start.simulated+21600000);
  const restored=JSON.parse(JSON.stringify(fast));
  assert.equal(+harborDate(900000,restored),fast.simulated+86400000);
  const normal=setDayLength(900000,restored,'cycle');
  assert.equal(normal.simulated,+harborDate(900000,restored));
  assert.equal(+harborDate(1500000,normal),normal.simulated+43200000);
  assert.equal(normal.sunsetBase,start.simulated);
});
