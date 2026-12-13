import test from 'node:test';
import assert from 'node:assert/strict';
import {encounter,whalePose,traffic} from '../src/encounters.mjs';
import {random} from '../src/village.mjs';

test('orca encounters vary location and behavior and clear moving hulls between forecast samples',()=>{
  const r=random(37391),kinds=new Set(),zones=new Set();
  let last,count=0;
  for(let start=5;start<6000;start+=29){
    const p=encounter(start,r,last);
    if(!p)continue;
    count++;
    kinds.add(p.kind);zones.add(Math.floor(p.x/6));
    if(last){
      assert.notEqual(last.kind,p.kind);
      assert.ok(Math.hypot(p.x-last.x,p.z-last.z)>=9);
    }
    last=p;
    assert.ok(whalePose(p,0).y< -3.5&&whalePose(p,1).y< -3.5);
    if(p.jump)assert.ok(whalePose(p,.5).y>=2.8);
    for(let i=0;i<=200;i++){
      const u=i/200,pose=whalePose(p,u);
      assert.ok(Object.values(pose).every(Number.isFinite));
      assert.ok(pose.z>=18&&(Math.abs(pose.x)<12.1||pose.z>29.9));
      for(const b of traffic(start+u*p.duration)){
        assert.ok(Math.hypot(pose.x-b.x,pose.z-b.z)>6.5);
      }
    }
  }
  assert.ok(count>180&&zones.size>=7);
  assert.equal(kinds.size,4);
});

test('a blocked course can be deferred',()=>{
  assert.equal(encounter(4,()=>.5,{kind:'spy',x:0,z:27}),null);
});

test('families travel together with delayed, smaller calf breaches and safe individual lanes',()=>{
  const r=random(904);
  let last,solo=0,pairs=0,trios=0,breaches=0,swims=0;
  for(let t=7;t<8000;t+=31){
    const p=encounter(t,r,last);
    if(!p)continue;
    last=p;
    if(!p.family){solo++;continue;}
    const [calf,adult]=p.family;
    if(adult)trios++;else pairs++;
    assert.ok(calf.calf&&calf.scale<p.scale*.65&&calf.beat>p.beat);
    assert.ok(calf.start>p.start);
    if(adult)assert.ok(adult.start>calf.start);
    if(p.jump){
      breaches++;
      assert.ok(calf.height<p.height);
      assert.notEqual(calf.kind,p.kind);
      assert.ok(calf.start+calf.duration/2>p.start+p.duration/2);
    }else swims++;
    for(const m of p.family){
      assert.equal(m.heading,p.heading);
      for(let i=0;i<=80;i++){
        const u=i/80,time=m.start+m.duration*u;
        const {x,z}=whalePose(m,u);
        assert.ok(z>=18&&(Math.abs(x)<12.1||z>29.9));
        for(const b of traffic(time))assert.ok(Math.hypot(x-b.x,z-b.z)>6.5);
        const v=(time-p.start)/p.duration;
        if(v<=1){
          const a=whalePose(p,v);
          assert.ok(Math.hypot(x-a.x,z-a.z)>2);
        }
      }
    }
  }
  assert.ok(solo>pairs&&pairs>0&&trios>0&&breaches>0&&swims>0);
});
