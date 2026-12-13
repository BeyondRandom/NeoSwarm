import {MathUtils} from '../node_modules/three/build/three.module.js';

export function sharedCourses(before,after){
  let n=0;
  while(before.additions?.[n] && before.additions[n].stamp===after.additions?.[n]?.stamp)n++;
  return n;
}

// Keep the completed transforms immutable. Only the new pieces need a
// construction pose, and only while the roof is lifted.
function prepare({extension,added}){
  return extension.children.map(mesh=>{
    mesh.computeBoundingSphere();
    const rest=mesh.instanceMatrix.array.slice();
    const timing=new Float32Array(mesh.count);
    for(let i=0;i<mesh.count;i++){
      const j=i*16;
      const height=MathUtils.clamp(rest[j+13]/added,0,1);
      const sweep=.5+.5*Math.sin(rest[j+12]*1.7+rest[j+14]*.83);
      timing[i]=.09+.52*height+.09*sweep+(mesh.userData.shoji?.09:0);
    }
    return {mesh,rest,timing};
  });
}

export function assemble(lifts,t){
  // Lift the original roof clear of the work, then seat it on the new sill.
  const rise=MathUtils.smoothstep(t,0,.68);
  const clearance=.32*MathUtils.smoothstep(t,0,.25)*(1-MathUtils.smoothstep(t,.78,1));
  for(const lift of lifts){
    const {capRoot,start,end,extension}=lift;
    capRoot.position.lerpVectors(start,end,rise);
    capRoot.position.y+=clearance;
    extension.visible=t>0;
    if(!extension.visible)continue;
    lift.parts??=prepare(lift);
    for(const {mesh,rest,timing} of lift.parts){
      const attr=mesh.instanceMatrix;
      if(t===1)attr.array.set(rest);
      else for(let i=0;i<mesh.count;i++){
        const j=i*16;
        const size=MathUtils.smoothstep(t,timing[i],timing[i]+.19);
        for(let k=0;k<11;k++)attr.array[j+k]=rest[j+k]*size;
        attr.array[j+13]=rest[j+13]+.16*(1-size);
      }
      attr.needsUpdate=true;
    }
    if(t===1)delete lift.parts;
  }
}
