import test from 'node:test';
import assert from 'node:assert/strict';
import {T,workerModel,bridge} from '../src/geometry.js';
import {waterfront} from '../src/waterfront.js';
import {sailing} from '../src/trails.mjs';

test('silks differ within a tour, stay put during the walk and rotate offshore',()=>{
  const scene=new T.Group(),town=waterfront(scene);
  const visitors=[1,2].flatMap(i=>[-1,1].map(side=>scene.getObjectByName('Visitor '+side+'/'+i)));
  const sample=t=>{
    town.animate(t,1,0);
    return visitors.map(v=>v.userData.silk);
  };
  const first=sample(12);
  assert.equal(new Set(first).size,4);
  assert.deepEqual(sample(29),first);
  assert.ok(sample(12+sailing).every((c,i)=>c!==first[i]));
  assert.deepEqual(sample(12+6*sailing),first);
});

test('indoor poses articulate independently of the furniture',()=>{
  for(const station of ['research','review','dock','build','test']){
    const {body,head,torso,arms,tool}=workerModel(new T.Group(),{station,id:station},0);
    const before=tool.getWorldPosition(new T.Vector3());
    torso.rotation.x=.03;head.rotation.y=.15;arms[1].rotation.x=-.18;
    assert.equal(head.parent,torso);
    assert.equal(torso.parent,body);
    assert.deepEqual(tool.getWorldPosition(new T.Vector3()),before);
  }
});

test('bridge ends clear quay studs and adjacent planks do not overlap',()=>{
  for(const [x,z] of [[12,0],[0,10]]){
    const a=new T.Group(),b=new T.Group();
    b.position.set(x,z?-.8:0,z);
    const span=bridge(new T.Group(),a,b);
    const planks=[],m=new T.Matrix4();
    const mesh=span.children[0];
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      if(m.elements[10]>1)planks.push(m.elements.slice());
    }
    assert.equal(planks.length,13);
    for(const i of [0,12]){
      const p=planks[i],quay=(i/12-.5)*b.position.y;
      assert.ok(p[13]+p[5]/2>quay+.066);
    }
    for(let j=1;j<13;j++)assert.ok(planks[j][12]-planks[j-1][12]>planks[j][0]);
  }
});


test('guide, hiker and indoor spectacles frame both eyes independently',()=>{
  const scene=new T.Group(),town=waterfront(scene);
  town.animate(14,1,0);
  const worker=workerModel(scene,{id:'model1',station:'research'},0);
  for(const [person,y,k] of [[scene.getObjectByName('Tour guide -1/0'),.806,.975],
    [scene.getObjectByName('Solo hiker 1/3'),.806,.975],[worker.head,0,1.51]]){
    const rims=person.children.find(m=>m.geometry?.type==='TorusGeometry');
    assert.equal(rims?.count,2);
    const matrix=new T.Matrix4();
    for(let i=0;i<2;i++){
      rims.getMatrixAt(i,matrix);
      const center=new T.Vector3().setFromMatrixPosition(matrix);
      const eye=new T.Vector3((i?1:-1)*.092*k,y-.013*k,.212*k);
      assert.ok(Math.abs(center.x-eye.x)<.004*k && Math.abs(center.y-eye.y)<.004*k);
      assert.ok(center.z>eye.z+.015*k && center.z<eye.z+.05*k);
    }
  }
});

test('raised cameras and binoculars sit between the two palms',()=>{
  const scene=new T.Group(),town=waterfront(scene);
  town.animate(33.34,1,0,1);
  for(const [name,type] of [['Visitor 1/1','Camera'],['Solo hiker 1/3','Binoculars']]){
    const person=scene.getObjectByName(name),device=person.getObjectByName(type);
    assert.ok(device.visible && device.position.y>.65);
    const arms=person.children.filter(m=>m.isGroup).slice(0,2);
    assert.equal(arms.length,2);
    arms.forEach((arm,i)=>{
      arm.updateMatrix();
      const palm=new T.Vector3(0,-.278,.05).applyMatrix4(arm.matrix);
      assert.ok(palm.distanceTo(device.position.clone().setX(i?.18:-.18))<.055);
    });
  }
});

test('buyer lifts the parcel clear of the counter and holds both sides through the turn',()=>{
  const scene=new T.Group(),town=waterfront(scene),stall=scene.getObjectByName('Fish stall 1');
  const order=stall.getObjectByName('Wrapped order'),buyer=stall.getObjectByName('visitor 3');
  const palms=buyer.getObjectsByProperty('name','Palm');
  assert.equal(palms.length,2);
  for(let i=0;i<340;i++){
    const t=61+i*.05;
    town.animate(t-6,1,0);
    stall.updateMatrixWorld();
    for(const palm of palms){
      const v=stall.worldToLocal(palm.getWorldPosition(new T.Vector3()));
      if(v.z<1.12&&Math.abs(v.x)<1.4)assert.ok(v.y>=1.116,'wrist touches counter at '+t);
      if(t>=68.5){
        const hand=order.worldToLocal(palm.getWorldPosition(new T.Vector3()));
        assert.ok(Math.abs(Math.abs(hand.x)-.219)<1e-5&&Math.hypot(hand.y,hand.z)<1e-5);
      }
    }
    if(t>=68.5&&Math.abs(order.position.x)<1.56&&order.position.z<1.20)assert.ok(order.position.y>=1.12,'parcel intersects counter at '+t);
  }
});

test('vendor grip lands on the knife and each stroke stops at the board',()=>{
  const scene=new T.Group(),town=waterfront(scene),stall=scene.getObjectByName('Fish stall 1');
  const knife=stall.getObjectByName('Market knife');
  const palm=stall.getObjectByName('vendor 2').getObjectsByProperty('name','Palm')[1];
  for(let i=0;i<100;i++){
    town.animate(50+i*.05,1,0);
    stall.updateMatrixWorld();
    assert.ok(knife.position.y-.124>=1.047-1e-6);
    assert.ok(stall.worldToLocal(palm.getWorldPosition(new T.Vector3())).distanceTo(knife.position)<1e-5);
  }
});

test('desk hands stay above the keys and pages or follow both sides of the box',()=>{
  for(const station of ['research','review','test','build','dock']){
    const p=workerModel(new T.Group(),{station,id:station},0);
    for(let i=0;i<120;i++){
      p.work(i/20);
      for(const hand of p.hands){
        const v=hand.position;
        if(station==='dock'){
          assert.ok(Math.abs(v.y-p.tool.position.y-.76)<1e-7);
          assert.ok(Math.abs(v.x)>.29);
        }else assert.ok(v.y-.05>=(station==='review'||station==='research'?.686:.671));
      }
    }
  }
});

test('market payment follows the vendor into the till before the reciprocal bows',()=>{
  const scene=new T.Group(),town=waterfront(scene),stall=scene.getObjectByName('Fish stall 1');
  const coins=stall.getObjectByName('Payment'),tray=stall.getObjectByName('Payment tray');
  const till=stall.getObjectByName('Coin box'),lid=till.getObjectByName('Cashbox lid');
  const vendor=stall.getObjectByName('vendor 2'),buyer=stall.getObjectByName('visitor 3');
  const hand=vendor.getObjectByName('Palm');
  const tick=t=>{town.animate(t-6,1,0);stall.updateMatrixWorld();};
  for(let i=0;i<=10;i++){
    tick(68.08+i*.04);
    assert.equal(coins.position.z,tray.position.z);
    const palm=stall.worldToLocal(hand.getWorldPosition(new T.Vector3()));
    assert.ok(Math.abs(palm.z-tray.position.z+.277)<1e-5);
  }
  for(let i=0;i<=32;i++){
    tick(68.65+i*.02);
    const palm=stall.worldToLocal(hand.getWorldPosition(new T.Vector3()));
    assert.ok(palm.sub(coins.position).distanceTo(new T.Vector3(0,.105,0))<1e-5);
    assert.ok(coins.visible&&coins.scale.x===1);
  }
  tick(69.54);
  assert.equal(coins.position.x,till.position.x);
  assert.equal(coins.position.z,till.position.z);
  assert.ok(lid.rotation.z>1.5&&coins.visible&&coins.position.y<till.position.y+.11);
  const bend=person=>person.getObjectByName('Waist').rotation.x;
  tick(70.85);
  assert.equal(lid.rotation.z,0);
  assert.equal(tray.position.z,.92);
  assert.ok(bend(vendor)>.1&&bend(buyer)===0);
  tick(71.32);
  assert.ok(bend(vendor)>.29&&bend(buyer)>.21);
  tick(72.3);
  assert.equal(bend(vendor)+bend(buyer),0);
  assert.equal(buyer.rotation.y,-Math.PI);
});

