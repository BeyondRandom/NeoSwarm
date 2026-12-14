import test from 'node:test';
import assert from 'node:assert/strict';
import {T} from '../src/geometry.js';
import {seascape} from '../src/maritime.js';

test('only three recessed windows interrupt the tapered lighthouse wall',()=>{
  const world=new T.Group();
  const tick=seascape(world);
  tick(1,.6,0);
  const wall=world.getObjectByName('Salt-washed brickwork');
  assert.ok(wall.material.map.generateMipmaps);
  assert.equal(wall.material.map.image.width,wall.material.bumpMap.image.width);
  wall.updateWorldMatrix(true,false);
  const ray=new T.Raycaster(),matrix=new T.Matrix4();
  const windows=[];
  for(const mesh of wall.parent.children){
    if(!mesh.isInstancedMesh||!mesh.material.isMeshBasicMaterial)continue;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      const pos=new T.Vector3().setFromMatrixPosition(matrix);
      if(pos.y>2&&pos.y<4)windows.push(pos);
    }
  }
  assert.equal(windows.length,3);
  for(const pos of windows){
    const dir=new T.Vector3(pos.x,0,pos.z).normalize();
    assert.ok(Math.hypot(pos.x,pos.z)<1.09-(pos.y-.66)*.48/3.66-.08);
    ray.set(wall.localToWorld(pos.clone().add(dir)),dir.negate());
    assert.equal(ray.intersectObject(wall).length,0);
    ray.ray.origin.y+=.35;
    assert.ok(ray.intersectObject(wall).length>0);
  }
});
