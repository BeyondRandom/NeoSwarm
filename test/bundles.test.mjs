import test from 'node:test';
import assert from 'node:assert/strict';
import {T,batch,group} from '../src/geometry.js';
import {restoreHarbor} from '../src/harbor.js';
import {drawBundles} from '../src/bundles.js';

test('shared draws retain animated poses, colors, picking and mirrored-only geometry',()=>{
  const world=new T.Group(),pool=drawBundles(world);
  const camera=new T.OrthographicCamera(-5,5,2,-2,.1,100);
  camera.position.set(0,-2,20);
  camera.updateMatrixWorld();
  const actors=[-2,0,2].map((x,i)=>{
    const pivot=group(world,x,i===1?-2:2,0);
    const body=group(pivot,.1,.15,.1),b=batch(body);
    b.box(.25,.25,.2,.12,.34,.37,[0xff0000,0x123456,0xffffff][i]).x=.27;
    b.finish();
    return {pivot,mesh:body.children[0]};
  });
  const local=new T.Matrix4(),result=new T.Matrix4();
  for(let frame=0;frame<5;frame++){
    actors[2].pivot.visible=frame>1;
    for(const {pivot} of actors)pivot.rotation.y=frame*.4;
    world.scale.y=-1;
    world.updateMatrixWorld();
    pool.collect(camera);
    const draw=world.children.find(c=>c.isInstancedMesh);
    assert.equal(draw.count,frame>1?3:2);
    for(const mirrored of [true,false]){
      if(!mirrored)restoreHarbor(world);
      for(let i=0;i<draw.count;i++){
        const mesh=actors[i].mesh;
        assert.equal(mesh.visible,false);
        draw.getMatrixAt(i,result);
        result.premultiply(draw.matrixWorld);
        mesh.getMatrixAt(0,local);
        local.premultiply(mesh.matrixWorld);
        result.elements.forEach((v,j)=>assert.ok(Math.abs(v-local.elements[j])<1e-6));
        assert.equal(result.elements[13]<0,mirrored!==(i===1));
        assert.deepEqual(draw.instanceColor.array.slice(3*i,3*i+3),mesh.instanceColor.array);
      }
    }
    pool.release();
    assert.ok(actors.every(a=>a.mesh.visible));
    assert.equal(draw.visible,false);
  }
});
test('nonuniform scales retain independent lighting and offscreen parts return for picking',()=>{
  const world=new T.Group(),pool=drawBundles(world);
  const camera=new T.OrthographicCamera(-5,5,5,-5,.1,100);
  camera.position.z=10;camera.updateMatrixWorld();
  const arm=group(world),b=batch(arm);
  b.box(0,0,0,1,1,1,0x123456);b.finish();
  arm.scale.y=2;
  world.scale.y=-1;world.updateMatrixWorld();
  pool.collect(camera);
  assert.equal(arm.children[0].visible,true);
  pool.release();
  arm.scale.y=1;arm.position.x=100;world.updateMatrixWorld();
  pool.collect(camera);
  assert.equal(world.children.length,1);
  pool.release();
  assert.equal(arm.children[0].visible,true);
});

import {indexBank} from '../src/geometry.js';

test('bank picking agrees with full intersection after the terrain shifts',()=>{
  const world=new T.Group(),parts=batch(world);
  for(let i=0;i<153;i++)parts.box(i*.8,1,2,.6,1,1,0x4599aa).y=i*.08;
  parts.finish();
  const mesh=world.children[0];
  world.scale.set(1.1,1.2,.9);
  world.updateMatrixWorld();
  indexBank(mesh);
  for(const i of [0,63,64,127,128,152]){
    const m=new T.Matrix4();
    mesh.getMatrixAt(i,m);
    m.elements[12]+=i%2?3.4:-3.4;
    mesh.setMatrixAt(i,m);
    mesh.boundingSphere=null;
    const origin=new T.Vector3().setFromMatrixPosition(m).applyMatrix4(mesh.matrixWorld);
    origin.y+=10;
    const ray=new T.Raycaster(origin,new T.Vector3(0,-1,0));
    const expected=[],actual=[];
    T.InstancedMesh.prototype.raycast.call(mesh,ray,expected);
    mesh.raycast(ray,actual);
    assert.ok(actual.some(hit=>hit.instanceId===i));
    assert.ok(actual.every(hit=>hit.object===mesh));
    const distances=hits=>hits.map(hit=>[hit.instanceId,hit.distance]);
    assert.deepEqual(distances(actual),distances(expected));
  }
});
test('compact brick construction preserves rotation, scale, translation and tint',()=>{
  const root=new T.Group(),parts=batch(root);
  const rotation=parts.box(1,2,3,.25,.75,1.4,0x7acdde);
  rotation.set(.34,.6,-.22,'YXZ');
  parts.finish();
  const expected=new T.Object3D();
  expected.position.set(1,2,3);expected.scale.set(.25,.75,1.4);
  expected.rotation.copy(rotation);expected.updateMatrix();
  const mesh=root.children[0];
  assert.deepEqual(mesh.instanceMatrix.array,Float32Array.from(expected.matrix.elements));
  assert.deepEqual(mesh.instanceColor.array,Float32Array.from(new T.Color(0x7acdde).toArray()));
});

