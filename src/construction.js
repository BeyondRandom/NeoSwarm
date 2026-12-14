import {MathUtils} from '../node_modules/three/build/three.module.js';

export function sharedCourses(before,after){
  let n=0;
  while(before.additions?.[n] && before.additions[n].stamp===after.additions?.[n]?.stamp)n++;
  return n;
}

// A floor opens from its sill. Its roof follows the same vertical and
// lateral transform, even when a single update adds several offset rooms.
export function assemble(lifts,t){
  for(const {capRoot,start,end,extension,floors,spans} of lifts){
    extension.visible=t>0;
    capRoot.position.copy(start);
    if(t<=0)continue;
    const progress=MathUtils.smoothstep(t,0,1)*floors.length;
    const index=Math.min(Math.floor(progress),floors.length-1);
    const {bottom,height,dx,dz}=floors[index];
    const size=progress-index;
    for(let i=0;i<index;i++){
      capRoot.position.x+=floors[i].dx;
      capRoot.position.z+=floors[i].dz;
    }
    capRoot.position.x+=dx*size;
    capRoot.position.z+=dz*size;
    capRoot.position.y+=bottom+height*size;
    if(t>=1)capRoot.position.copy(end);
    for(const span of spans){
      const {mesh,ends}=span;
      const attr=mesh.instanceMatrix;
      if(!span.rest){
        mesh.computeBoundingSphere();
        span.rest=attr.array.slice();
      }
      const {rest}=span;
      const first=ends[index-1]??0;
      mesh.count=size>0?(ends[index]??0):first;
      attr.array.set(rest.subarray(0,mesh.count*16));
      if(size<1)for(let i=first;i<mesh.count;i++){
        const j=i*16;
        // Scale the world-up row, including tilted rafters and brackets.
        for(const k of [1,5,9])attr.array[j+k]*=size;
        attr.array[j+12]-=dx*(1-size);
        attr.array[j+13]=bottom+(rest[j+13]-bottom)*size;
        attr.array[j+14]-=dz*(1-size);
      }
      attr.needsUpdate=true;
      if(t>=1)delete span.rest;
    }
  }
}
