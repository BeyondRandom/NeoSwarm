import test from 'node:test';
import assert from 'node:assert/strict';
import {harborView,tilt} from '../src/view.js';
import {Vector3} from '../node_modules/three/build/three.module.js';

test('sea-level lens exposes the sky and follows the actual far edge of the water',()=>{
  const view=harborView(),center=new Vector3(0,4.05,3);
  for(const aspect of [1,1.6,2.4]){
    const {camera,horizon}=view(center,0,tilt(-1),27,aspect);
    assert.ok(camera.isPerspectiveCamera&&camera.position.y<2);
    assert.ok(horizon>.46&&horizon<.51);
    const edge=new Vector3(0,1-2*horizon,1).unproject(camera);
    assert.ok(Math.abs(edge.y)<1e-6);
    assert.equal(view(center,Math.PI/2,tilt(0),27,aspect).camera.position.y,1.45);
    assert.ok(view(center,.21,.72,27,aspect).camera.isOrthographicCamera);
  }
});
test('orbit keeps the center framed through the lens transition',()=>{
  const view=harborView(),center=new Vector3(0,4.05,0);
  let previous;
  for(let i=0;i<=1330;i++){
    const {camera}=view(center,0,tilt(i*.001),24,1.6);
    const p=new Vector3(10,6,8).project(camera);
    if(previous)assert.ok(Math.hypot(p.x-previous.x,p.y-previous.y)<.003);
    previous=p;
  }
});

import {orbitAxis} from '../src/view.js';
test('keyboard orbit eases into motion, reverses smoothly and settles at rest',()=>{
  const axis=orbitAxis();
  const frame=target=>axis.advance(target,1/60)*60;
  const ramp=Array.from({length:30},()=>frame(1));
  assert.ok(ramp[0]>.5&&ramp[0]<.65&&ramp.at(-1)>.99);
  assert.ok(ramp.every((v,i)=>!i||v>=ramp[i-1]));
  const reverse=Array.from({length:30},()=>frame(-1));
  assert.ok(reverse[0]<-.5&&reverse.at(-1)<-.99);
  assert.ok(reverse.every((v,i)=>!i||v<=reverse[i-1]));
  const coast=Array.from({length:60},()=>frame(0));
  assert.ok(coast[0]<-.35&&coast[12]>-.08&&coast.at(-1)===0);
  frame(1);axis.reset();assert.equal(frame(0),0);
});
test('one second of arrow input travels equally at different refresh rates',()=>{
  for(const rate of [30,60,120,144]){
    const axis=orbitAxis();
    let travel=0;
    for(let i=0;i<rate*2;i++)travel+=axis.advance(Number(i<rate),1/rate);
    assert.ok(Math.abs(travel-1)<.00002);
  }
});

test('panning across the banks preserves the camera direction at every elevation',()=>{
  const view=harborView();
  for(const pitch of [.008,.12,.3,.72]){
    const direction=x=>view(new Vector3(x,4,0),.21,pitch,21,1.6).camera.getWorldDirection(new Vector3());
    const original=direction(0);
    for(let x=-40;x<=40;x++)assert.ok(direction(x).distanceTo(original)<1e-10);
  }
});

import {dragAxis,zoomPivot,wheelScale} from '../src/view.js';
test('a held grab follows reversals on the next paint with no coast',()=>{
  const axis=dragAxis();
  axis.add(35);axis.add(10);
  assert.equal(axis.advance(),45);
  axis.add(-1);
  assert.equal(axis.advance(),-1);
  assert.equal(axis.advance(),0);
  axis.add(6);axis.add(-8);
  assert.equal(axis.advance(),-2);
  axis.add(10);axis.reset();assert.equal(axis.advance(),0);
});
test('wheel zoom keeps an off-center landmark under the pointer through close-up and overview',()=>{
  const view=harborView(),center=new Vector3(38,.95,1.5),cursor={x:.63,y:-.41};
  const lens=w=>view(center,1.34,.61,w,1.6).camera;
  const pivot=zoomPivot(lens(11),cursor,center,11);
  let w=11;
  for(const next of [7,3,.75,17,43,11]){
    center.lerp(pivot,1-next/w);
    const p=pivot.clone().project(lens(next));
    assert.ok(Math.hypot(p.x-cursor.x,p.y-cursor.y)<1e-8);
    w=next;
  }
  assert.equal(wheelScale(3,1),wheelScale(96,0));
  assert.ok(Math.abs(wheelScale(100,0)*wheelScale(-100,0)-1)<1e-9);
});

test('flat wheel zoom stays level over both banks, the quay and open water',()=>{
  const view=harborView();
  for(const angle of [0,.25,Math.PI/2,Math.PI,-Math.PI/2]){
    for(const x of [-32,0,26]){
      const center=new Vector3(x,4.05,-2);
      let width=27;
      for(const next of [19,13,9,3,.75,12,27,47,71,27]){
        const {camera}=view(center,angle,0,width,1.8);
        const pivot=zoomPivot(camera,{x:.44,y:.57},center,width);
        center.lerp(pivot,1-next/width);
        const lens=view(center,angle,0,next,1.8);
        assert.ok(Math.abs(lens.camera.position.y-1.45)<1e-9);
        assert.ok(Math.abs(lens.camera.getWorldDirection(new Vector3()).y)<1e-9);
        assert.ok(Math.abs(pivot.project(lens.camera).x-.44)<1e-9);
        width=next;
      }
    }
  }
});

test('near-level zoom changes field of view without driving through shore geometry',()=>{
  const view=harborView(),center=new Vector3(0,4.05,0);
  for(const pitch of [0,.008,.05,.08]){
    const eye=view(center,Math.PI/2,pitch,22,1.6).camera.position.clone();
    let last=180;
    for(const w of [22,14,10,5,2,.75]){
      const {camera}=view(center,Math.PI/2,pitch,w,1.6);
      assert.ok(camera.position.distanceTo(eye)<1e-8);
      assert.ok(camera.fov<last);
      last=camera.fov;
    }
  }
});

import {centerOrbit} from '../src/view.js';
import {Mesh,BoxGeometry} from '../node_modules/three/build/three.module.js';

test('arrow orbit locks the visible surface through yaw, pitch and lens changes',()=>{
  for(const pitch of [0,.16,.43,.8]){
    const view=harborView(),start=view(new Vector3(3,3,2),.5,pitch,9,1.6);
    const {camera,distance}=start,body=new Mesh(new BoxGeometry(2,2,2));
    body.position.copy(camera.position).addScaledVector(camera.getWorldDirection(new Vector3()),distance-4);
    body.updateMatrixWorld();
    const original=body.position.clone().addScalar(.6).project(camera);
    const orbit=centerOrbit(start,[body]);
    assert.ok(orbit.point.distanceTo(body.position)<1.75);
    const first=view(orbit.point,.5,pitch,9,1.6,orbit);
    const reprojected=body.position.clone().addScalar(.6).project(first.camera);
    assert.ok(Math.hypot(original.x-reprojected.x,original.y-reprojected.y)<1e-7);
    for(let i=0;i<=100;i++){
      const {camera}=view(orbit.point,.5+i*.05,i*.012,9,1.6,orbit);
      const p=orbit.point.clone().project(camera);
      assert.ok(Math.hypot(p.x,p.y)<1e-7);
    }
  }
});

test('even tiny pans and turns respond in the first frame without losing travel',()=>{
  for(const hz of [30,60,120,144]){
    const pan=dragAxis(),spin=orbitAxis();
    pan.add(.0001);
    assert.equal(pan.advance(),.0001);
    assert.ok(spin.advance(1,1/hz)*hz>.42);
    assert.ok(spin.advance(-1,1/hz)*hz<-.42);
  }
});
