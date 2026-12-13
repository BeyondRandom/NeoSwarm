import test from 'node:test';
import assert from 'node:assert/strict';
import {flock,perches,flightWanted} from '../src/flock.mjs';

test('weather thins flights and night returns the flock to distinct caps',()=>{
  const count=(day,storm)=>perches.filter((_,i)=>flightWanted(i,day,storm)).length;
  assert.deepEqual([0,.23,.51,.79,1].map(s=>count(1,s)),[5,4,2,1,0]);
  assert.equal(count(0,0),0);
  const step=flock();
  for(let frame=0;frame<=1200;frame++){
    const t=frame/30;
    perches.forEach(([x,z],i)=>{
      const p=step(i,t,1/30,t<8?1:0,0);
      if(t===40){
        assert.equal(p.open,0);
        assert.equal(p.x,x);
        assert.equal(p.z,z);
        assert.ok(Math.abs(p.y-p.cap-.173*(1.05+.07*(i%3)))<1e-6);
      }
    });
  }
});

test('gulls clear both project rows through 20 minutes of weather, dawn and dusk',()=>{
  const step=flock(),prior=[];
  for(let frame=0;frame<36000;frame++){
    const t=frame/30;
    for(let i=0;i<5;i++){
      const p=step(i,t,1/30,.5+.5*Math.sin(.03*t),.5+.5*Math.sin(.073*t));
      assert.ok(Math.abs(p.x)<5.6||p.z>10.3);
      assert.ok(p.z>1);
      const q=prior[i];
      if(q)assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.36);
      prior[i]=p;
    }
  }
});

test('calm water allows individual dives, catches, swallows and floating rests',()=>{
  const step=flock(),hunters=new Set(),rested=new Set(),eaten=new Set();
  for(let frame=0;frame<7200;frame++){
    const t=frame/30;
    let water=0;
    for(let i=0;i<5;i++){
      const p=step(i,t,1/30,1,0);
      if(p.y<.3){
        water++;
        assert.ok(Math.abs(p.x)<.5);
        if(p.y<0)assert.ok(p.bubbles>=0);
        if(p.bubbles===-1)rested.add(i);
      }
      if(p.catchSize>.9)hunters.add(i);
      if(p.swallow>.9&&p.catchSize<.1)eaten.add(i);
    }
    assert.ok(water<=1);
  }
  assert.equal(hunters.size,5);
  assert.deepEqual(eaten,hunters);
  assert.ok(rested.size>1);
});

test('only nearby airborne rivals contest a catch, in separate passes before swallowing',()=>{
  const step=flock(),hunts=new Set(),raids=new Map();
  for(let frame=0;frame<30*240;frame++){
    const t=frame/30,trip=Math.floor(t/24);
    const birds=perches.map((_,i)=>step(i,t,1/30,1,0));
    const owner=birds.find(b=>b.catchSize>.9);
    if(owner)hunts.add(trip);
    const rivals=birds.filter(b=>b.snatch>0);
    assert.ok(rivals.length<=1);
    for(const rival of rivals){
      assert.ok(owner&&owner!==rival);
      const distance=Math.hypot(rival.x-owner.x,rival.y-owner.y,rival.z-owner.z);
      assert.ok(distance>.68);
      if(rival.snatch>.98){
        assert.ok(distance<1.42&&Math.abs(owner.guard)>.6);
        if(!raids.has(trip))raids.set(trip,new Set());
        raids.get(trip).add(birds.indexOf(rival));
      }
    }
  }
  assert.ok(raids.size<hunts.size);
  assert.equal(raids.get(0).size,2);
  assert.equal(raids.get(2).size,1);
});

test('no gull leaves its perch to raid a dawn fisher',()=>{
  const step=flock();
  for(let frame=0;frame<600;frame++){
    for(let i=0;i<5;i++){
      const p=step(i,frame/30,1/30,.24,0);
      if(i>1)assert.equal(p.open,0);
    }
  }
});

