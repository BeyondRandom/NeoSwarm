import * as T from '../node_modules/three/build/three.module.js';
import {progress} from './tides.mjs';

// Fractional days since March 28 at midnight in Japan. Using a local
// calendar date rather than day-of-year keeps leap years aligned.
export function springDay(date){
  const jst=new Date(+date+9*3600000);
  return (+jst-Date.UTC(jst.getUTCFullYear(),2,28))/86400000;
}
export function flowering(day,offset=0){
  const age=day-offset;
  return progress(age,0,7)*(1-progress(age,7,14));
}

const leaves=new WeakMap();
let generation=0;
export function cherryTuft(rotation,info){leaves.set(rotation,info);}
export function registerTuft(mesh,index,rotation){
  const info=leaves.get(rotation);
  if(info){
    if(!mesh.userData.sakura){mesh.userData.sakura=[];generation++;}
    mesh.userData.sakura.push({...info,index});
  }
}

const greens=[0x254d37,0x437441,0x83ae56],copper=[0x853139,0xc55427,0xec993e];
const pinks=[0xc85982,0xff99b4,0xffd1d0];
function blossomGeometry(){
  const shape=new T.Shape();
  for(let j=0;j<=50;j++){
    const a=j*Math.PI/25,r=.41+.128*Math.cos(a*5)-.048*Math.cos(a*10);
    const x=r*Math.cos(a),y=r*Math.sin(a);
    if(j)shape.lineTo(x,y);else shape.moveTo(x,y);
  }
  return new T.ShapeGeometry(shape);
}

export function cherrySeason(world){
  const flowers=new T.InstancedMesh(blossomGeometry(),
    new T.MeshStandardMaterial({color:0xffe4e2,side:T.DoubleSide}),8192);
  const petals=new T.InstancedMesh(new T.CircleGeometry(.5,6),
    new T.MeshStandardMaterial({color:0xffcad9,side:T.DoubleSide}),1024);
  flowers.name='Sakura clusters';petals.name='Falling cherry petals';
  for(const mesh of [flowers,petals]){
    mesh.frustumCulled=false;mesh.count=0;world.add(mesh);
  }
  const color=new T.Color(),tint=new T.Color(),part=new T.Object3D();
  const matrix=new T.Matrix4(),local=new T.Matrix4(),origin=new T.Vector3();
  const rotation=new T.Quaternion(),scale=new T.Vector3();
  let lastDay,lastGeneration,branches=[];
  return (date,time,storm=0,reduced=false)=>{
    const day=Math.floor(springDay(date)*480)/480;
    if(lastDay!==day||generation!==lastGeneration){
      lastGeneration=generation;
      lastDay=day;branches=[];
      const autumn=progress(day,195,217)*(1-progress(day,229,251));
      world.traverse(mesh=>{
        if(!mesh.userData.sakura)return;
        let changed=false;
        for(const tuft of mesh.userData.sakura){
          const {index,shade,offset,seed}=tuft;
          const bloom=flowering(day,offset);
          const strength=progress(bloom,.32*seed,.72+.28*seed);
          if(tuft.strength!==strength||tuft.autumn!==autumn){
            color.set(greens[shade]).lerp(tint.set(copper[shade]),autumn)
              .lerp(tint.set(pinks[shade]),strength).multiplyScalar(tuft.tint);
            mesh.setColorAt(index,color);
            tuft.strength=strength;tuft.autumn=autumn;changed=true;
          }
          if(strength>.01)branches.push({mesh,tuft});
        }
        if(changed)mesh.instanceColor.needsUpdate=true;
      });
    }
    let count=0,falling=0,previous=null;
    for(const {mesh,tuft} of branches){
      if(previous!==mesh){
        previous=mesh;
        for(let node=mesh;node!==world;node=node.parent){
          if(!node||!node.visible){previous=null;break;}
        }
        if(!previous)continue;
        mesh.updateWorldMatrix(true,false);
      }
      const {seed,index,strength,offset}=tuft;
      mesh.getMatrixAt(index,local);matrix.multiplyMatrices(mesh.matrixWorld,local);
      const a=seed*6.283;
      // Align each bloom to its own leaf face even on tilted or scaled crowns.
      matrix.decompose(origin,rotation,scale);
      const sizeLimit=Math.min(scale.x,scale.y,scale.z)*.39;
      for(let i=0;i<5&&count<flowers.instanceMatrix.count;i++){
        const phi=a+i*2.094;
        const side=seed>.5?1:-1;
        if(i===3){
          part.position.set(side*.512,.17,.23*Math.sin(phi));
          part.rotation.set(0,side*1.571,phi);
        }else if(i===4){
          part.position.set(.23*Math.cos(phi),-.12,side*.512);
          part.rotation.set(0,0,phi);
        }else{
          part.position.set(.33*Math.sin(phi),.515,.33*Math.cos(phi));
          part.rotation.set(-Math.PI/2,0,phi);
        }
        part.position.applyMatrix4(matrix);
        part.quaternion.premultiply(rotation);
        part.scale.setScalar(Math.min(sizeLimit,.11+.09*seed)*strength);
        part.updateMatrix();flowers.setMatrixAt(count++,part.matrix);
      }
      const age=day-offset;
      if(reduced||age<5||falling>=petals.instanceMatrix.count||seed>.12+.68*progress(age,5,11))continue;
      const u=(time*(.16+seed*.107)+seed*177)%1;
      const size=.123*Math.sin(Math.PI*u)*Math.min(1,strength*3);
      origin.set(.53*Math.sin(a),.35,.53*Math.cos(a)).applyMatrix4(matrix);
      part.position.copy(origin);
      part.position.x+=u*(.74+storm*1.5)+.23*Math.sin(a+u*9);
      part.position.z+=.36*Math.cos(a+u*7);
      part.position.y-=u*2.22;
      part.rotation.set(a+u*8,.8*Math.sin(u*10),u*15);
      part.scale.set(size,size*.57,size);
      part.updateMatrix();petals.setMatrixAt(falling++,part.matrix);
    }
    flowers.count=count;petals.count=falling;
    if(count)flowers.instanceMatrix.needsUpdate=true;
    if(falling)petals.instanceMatrix.needsUpdate=true;
  };
}
