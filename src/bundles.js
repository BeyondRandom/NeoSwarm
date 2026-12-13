import * as T from '../node_modules/three/build/three.module.js';

// Small rigid parts share a draw when they have the same geometry and
// material. Keep the originals for animation and picking between paints.
export function drawBundles(world){
  const pools=new Map(),hidden=[];
  const projection=new T.Matrix4(),flip=new T.Matrix4().makeScale(1,-1,1);
  const direct=new T.Frustum(),mirror=new T.Frustum();
  const local=new T.Matrix4(),pose=new T.Matrix4(),part=new T.Matrix4();
  function gather(mesh){
    const key=mesh.userData.bundle;
    if(!key)return;
    // A tilted part under a stretched parent needs Three's separate
    // normal matrix for accurate lighting. Keep those draws independent.
    if(mesh.material.isMeshStandardMaterial){
      const e=mesh.matrixWorld.elements;
      const x=e[0]**2+e[1]**2+e[2]**2;
      const y=e[4]**2+e[5]**2+e[6]**2;
      const z=e[8]**2+e[9]**2+e[10]**2;
      if(Math.abs(x-y)+Math.abs(x-z)>1e-7)return;
    }
    hidden.push(mesh);
    mesh.visible=false;
    if(!mirror.intersectsObject(mesh)&&!direct.intersectsObject(mesh))return;
    let pool=pools.get(key);
    if(!pool){
      pool={sources:[],size:0};
      pools.set(key,pool);
    }
    pool.sources.push(mesh);
    pool.size+=mesh.count;
  }
  function collect(camera){
    // Source matrices already include the reflection. Check both views
    // before deciding a part is outside the frame.
    projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    mirror.setFromProjectionMatrix(projection);
    direct.setFromProjectionMatrix(projection.multiply(flip));
    world.traverseVisible(gather);
    for(const pool of pools.values()){
      const {sources,size}=pool;
      if(!size)continue;
      if(!pool.draw||pool.draw.instanceMatrix.count<size){
        if(pool.draw){pool.draw.removeFromParent();pool.draw.dispose();}
        const {geometry,material}=sources[0];
        const capacity=T.MathUtils.ceilPowerOfTwo(size);
        const draw=pool.draw=new T.InstancedMesh(geometry,material,capacity);
        draw.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3);
        draw.instanceMatrix.setUsage(T.DynamicDrawUsage);
        draw.instanceColor.setUsage(T.DynamicDrawUsage);
        draw.frustumCulled=false;
        draw.receiveShadow=true;
        draw.matrixWorld.copy(world.matrixWorld);
        world.add(draw);
      }
      const draw=pool.draw;
      draw.count=size;
      draw.visible=true;
      let n=0;
      for(const mesh of sources){
        pose.multiplyMatrices(flip,mesh.matrixWorld);
        draw.instanceColor.array.set(mesh.instanceColor.array,n*3);
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,local);
          draw.setMatrixAt(n++,part.multiplyMatrices(pose,local));
        }
      }
      draw.instanceMatrix.needsUpdate=draw.instanceColor.needsUpdate=true;
    }
  }
  function release(){
    for(const mesh of hidden)mesh.visible=true;
    hidden.length=0;
    for(const pool of pools.values()){
      pool.draw.visible=false;
      pool.sources.length=pool.size=0;
    }
  }
  return {collect,release};
}
