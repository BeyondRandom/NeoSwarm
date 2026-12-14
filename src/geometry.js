import {glazeWindows} from './windows.js';
import {cherryTuft,registerTuft} from './sakura.js';
import {beach} from './beach.js';
import {portrait,spectacles,strawHat} from './people.js';
import {headland,ridgeCap,surfProfile,edgeTile} from './shores.js';
import {farmPaths,farmGrade} from './farms.js';
import {temple} from './temple.js';
import {trailX,trailHeight} from './trails.mjs';
import * as T from '../node_modules/three/build/three.module.js';
import {progress,shoreline} from './tides.mjs';
import {random,hash} from './village.mjs';
export {T};
const rounded=new T.SphereGeometry(.5,12,9);
const cube=new T.BoxGeometry(),ball=new T.DodecahedronGeometry(.5),cylinder=new T.CylinderGeometry(.5,.5,1,12);
const cone=new T.CylinderGeometry(.06,.5,1,8),ring=new T.TorusGeometry(.5,.027,6,40);
const wireRim=new T.TorusGeometry(.5,.047,6,32);
const pixels=new Uint8Array(64*64*4);
for(let i=0;i<4096;i++){
  const distance=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32;
  pixels.set([255,255,255,Math.round(255*Math.pow(Math.max(0,1-distance),3))],i*4);
}
const halo=new T.DataTexture(pixels,64,64);
halo.needsUpdate=true;
const glow=new T.SpriteMaterial({map:halo,color:0xff973c,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.78});
export function lamp(parent,x,y,z,size){
  const sprite=new T.Sprite(glow);
  sprite.position.set(x,y,z);sprite.scale.setScalar(size);parent.add(sprite);
}
const shade=new T.MeshBasicMaterial({map:halo,color:0x170921,transparent:true,opacity:.82,depthWrite:false});
const flat=new T.PlaneGeometry();
function shadow(parent,x,y,z,w,d){
  const patch=new T.Mesh(flat,shade);
  patch.position.set(x,y,z);patch.rotation.x=-Math.PI/2;patch.scale.set(w,d,1);parent.add(patch);
}
const lit=new T.MeshStandardMaterial({roughness:.85,flatShading:true});
const mist=new T.MeshBasicMaterial({color:0xffe2d1,transparent:true,opacity:.22,depthWrite:false});
const luminous=new T.MeshBasicMaterial();
const obsidian=new T.MeshStandardMaterial({roughness:.24,metalness:.31,flatShading:true});
export function group(parent,x=0,y=0,z=0){
  const node=new T.Group();
  parent.add(node);node.position.set(x,y,z);return node;
}
// Batch identical primitive shapes within each moving assembly.
export function batch(root){
  const shapes=new Map();
  function shape(geometry,x,y,z,w,h,d,color,light=false){
    const key=geometry.id+'-'+(typeof light==='object'?'shoji':light);
    if(!shapes.has(key))shapes.set(key,{geometry,light,parts:[]});
    // Bricks only need their transform, never a scene graph or event handlers.
    const rotation=new T.Euler();
    shapes.get(key).parts.push({x,y,z,w,h,d,rotation,color,light});
    return rotation;
  }
  const box=(...args)=>shape(cube,...args), orb=(...args)=>shape(ball,...args);
  const tube=(x,y,z,w,h,c,l)=>shape(cylinder,x,y,z,w,h,w,c,l);
  const rim=(x,y,z,w,h,c)=>shape(wireRim,x,y,z,w,h,w,c);
  const hoop=(x,y,z,w,c)=>shape(ring,x,y,z,w,w,w,c,true);
  const peak=(x,y,z,w,h,c)=>shape(cone,x,y,z,w,h,w,c);
  // Keep course boundaries across material batches without extra draw calls.
  function checkpoint(index){
    for(const shape of shapes.values())(shape.ends??=[])[index]=shape.parts.length;
  }
  function finish(onPart,spans){
    const part=new T.Object3D(),tint=new T.Color();
    for(const {geometry,light,parts,ends} of shapes.values()){
      const mesh=new T.InstancedMesh(geometry,light==='obsidian'?obsidian:light?luminous:lit,parts.length);
      if(spans)spans.push({mesh,ends});
      if(light==='shoji'||typeof light==='object')glazeWindows(mesh,parts);
      else if(parts.length<=48)mesh.userData.bundle=geometry.id+":"+mesh.material.id;
      // Batch leaves are identity transforms. The parent carries the pose.
      mesh.matrixAutoUpdate=false;
      parts.forEach(({x,y,z,w,h,d,rotation,color},i)=>{
        part.position.set(x,y,z);part.scale.set(w,h,d);
        part.quaternion.setFromEuler(rotation);
        registerTuft(mesh,i,rotation);
        onPart?.(mesh,i,{position:part.position,scale:part.scale,rotation});
        part.updateMatrix();mesh.setMatrixAt(i,part.matrix);mesh.setColorAt(i,tint.set(color));
      });
      mesh.receiveShadow=true;mesh.castShadow=!light;root.add(mesh);
    }
  }
  return {box,orb,tube,hoop,rim,peak,finish,checkpoint,round:(...args)=>shape(rounded,...args)};
}
const timber=0x894437,ink=0x302238,gold=0xf6ab48,cream=0xffe1af,light=0xffda84;
export function lantern(b,x,y,z){
  b.tube(x,y+.22,z,.29,.08,ink);b.tube(x,y-.22,z,.27,.08,ink);
  b.orb(x,y,z,.38,.5,.38,light,true);b.tube(x,y-.32,z,.055,.17,0xfc4742);
}
function woodland(b,x,y,z,r,kind,scale=1,wind=0){
  const h=scale*(1.55+r()*1.16);
  if(kind===0){
    for(let j=0;j<7;j++){
      const a=j*2.4,px=x+scale*.53*Math.sin(a),pz=z+scale*.53*Math.cos(a);
      const length=h*(.74+r()*.8),tilt=.16*Math.sin(a)+wind*.36;
      b.tube(px+tilt*length/2,y+length/2,pz,.096*scale,length,0x6a9944).z=-tilt;
      for(let k=1;k<=5;k++){
        const dy=k*length/5,bx=px+tilt*dy;
        b.tube(bx,y+dy,pz,.124*scale,.045*scale,0xb5bd5b).z=-tilt;
        if(k>=3){
          const angle=a+k*1.23;
          b.box(bx+.26*scale*Math.cos(angle),y+dy+.07*scale,pz-.26*scale*Math.sin(angle),
            .69*scale,.105*scale,.22*scale,k===5?0x81a951:0x479451).set(0,angle,.28);
        }
      }
    }
    return;
  }
  const palette=[[0x124844,0x1d7160,0x65994f],[0xa52846,0xd75231,0xff9842],
    [0x254d37,0x437441,0x83ae56],[0x264664,0x347872,0x6eaa82]][kind-1];
  const tint=.88+r()*.28;
  const leaves=palette.map(c=>new T.Color(c).multiplyScalar(tint));
  const lean=(r()-.5)*.28+wind,spread=scale*(.88+r()*.32);
  const evergreen=kind===4,tiers=evergreen?6:4+Math.floor(r()*2);
  const angle=r()*Math.PI*2;
  const offset=Math.sin(angle)*1.18;
  b.box(x+lean*h*.51,y+h*.51,z,.23*scale,h*1.07,.24*scale,0x573437).z=-Math.atan(lean);
  for(let j=0;j<tiers;j++){
    const t=j/(tiers-1),a=angle+j*2.4;
    const axis=h*(.44+t*.62),width=spread*(evergreen?1.12-.72*t:1.08-.32*t)*(.88+r()*.23);
    const reach=width*(1-t)*(evergreen?.25:.85),dx=reach*Math.cos(a),dz=reach*Math.sin(a);
    const px=x+lean*axis+dx,pz=z+dz,py=y+axis;
    if(reach>.08){
      const rise=.29*scale;
      b.box(px-dx/2,py-rise/2,pz-dz/2,Math.hypot(reach,rise)+.13*scale,.15*scale,.17*scale,timber)
        .set(0,-a,Math.atan2(rise,reach),'YXZ');
    }
    for(let k=0;k<5;k++){
      // Center the upper tuft. Stagger the others in depth and height so
      // neighboring leaves never share an entire face as the camera turns.
      const crown=k===4,direction=a+k*Math.PI/2,radius=crown?0:width*(.36+r()*.15);
      const size=width*(crown?.81:.84+r()*.19);
      const shade=crown?2:(k+j)%2;
      const tuft=b.box(px+Math.sin(direction)*radius,py+scale*(crown?.29:r()*.19),pz+Math.cos(direction)*radius,
        size,.42*scale+r()*.18*scale,size*.91,leaves[shade]);
      // A slight pitch breaks up nearly coplanar horizontal canopy faces.
      tuft.set(.043*Math.cos(direction),.12*Math.sin(direction+j),.043*Math.sin(direction));
      if(kind===3)cherryTuft(tuft,{offset,shade,tint,seed:Math.abs(Math.sin(direction*79+j*3.71))});
    }
  }
}
function torii(b,node,x,y,z){
  for(const s of [-1,1]){
    b.box(x+s*1.3,y+1.71,z,.29,3.42,.3,0xe64326).z=s*.058;
    b.box(x+s*1.39,y+.29,z,.4,.58,.4,ink);
    lantern(b,x+s*.87,y+2.08,z);lamp(node,x+s*.87,y+2.08,z+.16,2.1);
  }
  b.box(x,y+2.59,z,3.94,.23,.24,0xd63021);
  b.box(x,y+3.17,z,4.27,.23,.41,0xe83b22);
  for(let j=-5;j<=5;j++)b.box(x+j*.44,y+3.42+.012*j*j,z,.46,.23,.62,ink).z=.055*j;
  b.box(x,y+2.87,z,.54,.79,.38,gold);
  b.box(x,y+2.87,z+.22,.39,.64,.08,ink);
}
function hillside(scene,s,x,y,z,index,curve){
  const house=group(scene,x,y,z),b=batch(house);
  const trim=[0xa32830,0x267478,0x453b71][index];
  // Local +Z faces the inlet. A stilted veranda bridges changes in grade.
  house.name='Farmhouse';
  house.rotation.y=-s*1.24;
  for(const i of [-1,1])for(const j of [-1,1]){
    b.box(i*1.58,-1.7,j*1.24,.21,3.45,.21,timber);
    b.box(i*1.54,.87,j*.87-.44,.16,1.84,.16,timber);
  }
  b.box(0,-.08,0,3.7,.24,3.34,timber);
  for(let i=-4;i<=4;i++)b.box(i*.4,.06,1.12,.38,.07,1.09,0xd08a50);
  b.box(0,.83,-.44,3.04,1.65,1.85,cream);
  for(let j=-3;j<=3;j++){
    b.box(j*.41,.85,.524,.38,1.33,.092,ink);
    b.box(j*.41,.95,.591,.314,.86,.062,light,true);
    b.box(j*.41,1.01,.633,.32,.054,.05,timber);
    b.box(j*.41,1.53,.73,.38,.37,.06,trim);
  }
  for(const i of [-1,1]){
    lantern(b,i*1.6,1.34,.82);lamp(house,i*1.6,1.34,.82,1.76);
    b.box(i*1.57,.94,-.46,.13,.91,1.26,light,true);
    for(let j=-2;j<=2;j++)b.box(i*1.65,.92,-.46+j*.285,.06,.98,.059,timber);
  }
  for(let j=0;j<6;j++){
    const width=3.86-j*.23;
    b.box(0,1.86+j*.19,-.36,width,.23,2.91-j*.42,0x273249);
    for(const i of [-1,1])b.box(i*width*.49,2.05+j*.19,-.36,.42,.18,2.95-j*.42,trim).z=i*.41;
  }
  b.box(0,3.01,-.36,3,.18,.38,trim);
  b.tube(-.94,2.85,-.63,.29,.95,ink);
  b.tube(-.94,3.31,-.63,.42,.12,timber);
  b.finish();
  const smoke=new T.InstancedMesh(ball,mist,5);
  smoke.frustumCulled=false;house.add(smoke);
  const host=group(scene),m=batch(host);
  host.name='Farmer';
  m.box(0,.39,0,.4,.5,.3,trim);
  portrait(m,.79,1,0xeaa56d,ink,index);
  m.box(0,.33,0,.415,.078,.318,ink);
  strawHat(m,.988,1.12,trim);
  for(const side of [-1,1]){
    m.box(side*.206,.45,.124,.128,.15,.37,trim);
    m.orb(side*.21,.46,.305,.13,.13,.13,0xeaa56d);
  }
  const boots=[-1,1].map(s=>{
    const foot=group(host,s*.1,.22,0),shoe=batch(foot);
    shoe.box(0,-.11,0,.14,.21,.21,ink);shoe.finish();return foot;
  });

  m.box(0,.46,.34,.39,.17,.27,0x9a542d);
  m.box(0,.535,.34,.42,.046,.29,0xf0ba68);
  for(let i=-1;i<=1;i++)m.orb(i*.114,.57,.34,.14,.129,.15,i?0x96bd46:0xff953b);
  m.finish();
  const point=new T.Object3D(),pos=new T.Vector3(),dir=new T.Vector3();
  const length=curve.getLength(),walk=length/1.03;
  return {house,animate(t){
    const phase=(t+index*8+6+s*3)%(2*walk+15);
    const u=Math.min(1,Math.max(0,(phase-3)/walk))-Math.min(1,Math.max(0,(phase-8-walk)/walk));
    curve.getPointAt(u,pos);
    // Look a short step either side so the farmer rounds a junction smoothly.
    curve.getPointAt(Math.min(1,u+.32/length),dir);
    dir.sub(curve.getPointAt(Math.max(0,u-.32/length),point.position));
    const swing=Math.sin(u*length*10.8)*Math.min(1,u*25,(1-u)*25);
    host.position.copy(pos);host.position.y+=.019*Math.abs(swing);
    boots[0].rotation.x=.66*swing;
    boots[1].rotation.x=-boots[0].rotation.x;
    host.rotation.y=Math.atan2(dir.x,dir.z)+Math.PI*(progress(phase,7+walk,8+walk)+progress(phase,9+2*walk,10+2*walk));
    for(let j=0;j<5;j++){
      const u=(t*.27+j*.2+index*.14)%1;
      point.position.set(-.94+u*u*s,3.36+u*2,-.63+Math.sin(u*5)*.15);
      point.scale.setScalar(.47*Math.sin(u*Math.PI));point.updateMatrix();smoke.setMatrixAt(j,point.matrix);
    }
    smoke.instanceMatrix.needsUpdate=true;
  }};
}

function natureWalk(scene,s){
  const b=batch(scene);
  for(let j=0;j<=64;j++){
    const z=9.5-j*.25,x=trailX(z,s),y=trailHeight(z);
    b.box(s*x,y-.114,z,1.72,.18,.246,j%4?0xa86139:0xbb7945);
    for(const edge of [-1,1]){
      const xx=s*(x+edge*.78);
      b.box(xx,y-.21,z,.14,.23,.25,timber);
      if(edge===1&&(Math.abs(z-2.25)<.7||s>0&&Math.abs(z-1)<.75))continue;
      if(s<0&&edge===1&&Math.abs(z+5.5)<.87)continue;
      if(j<3||edge===1&&Math.abs(z-7.5)<.95)continue;
      if(j%4===0)b.tube(xx,y/2+.18,z,.117,y+.86,timber);
      b.box(xx,y+.49,z,.095,.085,.249,0x9b3723);
      if(j%16===0&&edge===1)lantern(b,xx,y+.83,z);
    }
  }
  const y=trailHeight(7.5);
  b.box(s*19.73,y-.133,7.5,.55,.18,1.51,0xb97846);
  // Only the first level landing above the dock stairs warrants a gate.
  // Its opening is normal to the local direction of travel.
  const gateZ=4.5;
  const gate=group(scene,s*trailX(gateZ,s),trailHeight(gateZ),gateZ);
  gate.name='Trail torii';
  gate.rotation.y=Math.atan2(s*(trailX(gateZ+.125,s)-trailX(gateZ-.125,s)),.25);
  const posts=batch(gate);
  for(const sign of [-1,1]){
    posts.box(sign*1.38,-.83,0,.69,1.66,.84,0x554957);
    posts.box(sign*1.38,-.077,0,.79,.154,.93,0x827477);
  }
  torii(posts,gate,0,0,0);
  posts.finish();
  for(let j=0;j<10;j++){
    const x=20.01+j*.296;
    b.box(s*x,y-.105,7.5,.291,.18,1.52,0xb97846);
    for(const z of [6.79,8.21])b.box(s*x,y+.32,z,.296,.082,.083,timber);
  }
  for(const x of [20.23,22.62])for(const z of [6.79,8.21])b.tube(s*x,.41,z,.126,1.51,timber);
  b.box(s*22.62,y+.32,7.5,.08,.083,1.44,timber);

  // Bamboo and cherry trees frame the lookout without crossing the path.
  for(const [x,z,k] of [[23.82,7.7,0],[22.18,5.97,3],[23.41,9,4],[21.79,-5.7,3],[21.84,-3.1,4]]){
    if(s<0&&z<0)continue;
    b.box(s*x,.16,z,1.31,.53,1.37,0x476d46);
    woodland(b,s*x,.42,z,random(hash([s,x,z].join('/'))),k,1.04);
  }
  b.finish();
}
// Group adjacent terrain instances by row
// order so a center pick can reject whole stretches of coastline at once.
export function indexBank(mesh){
  const chunks=[],matrix=new T.Matrix4(),sphere=new T.Sphere(),ray=new T.Ray();
  const primitive=new T.Mesh(mesh.geometry,mesh.material);
  if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
  for(let i=0;i<mesh.count;i++){
    if(i%64===0)chunks.push(new T.Sphere());
    mesh.getMatrixAt(i,matrix);
    chunks.at(-1).union(sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix));
  }
  // Same conservative travel allowance as the coast's culling volume.
  for(const chunk of chunks)chunk.radius+=4;
  mesh.raycast=function(caster,hits){
    ray.copy(caster.ray).applyMatrix4(matrix.copy(this.matrixWorld).invert());
    for(let j=0;j<chunks.length;j++){
      if(!ray.intersectsSphere(chunks[j]))continue;
      const end=Math.min(this.count,(j+1)*64);
      for(let i=j*64;i<end;i++){
        this.getMatrixAt(i,matrix);
        primitive.matrixWorld.multiplyMatrices(this.matrixWorld,matrix);
        const start=hits.length;
        primitive.raycast(caster,hits);
        for(let n=start;n<hits.length;n++){
          hits[n].object=this;hits[n].instanceId=i;
        }
      }
    }
  };
}
function coast(scene,r){
  let porchTrail;
  const shops=[],strand=beach(scene);
  const coasts=new Float32Array(200),innerEdges=new Float32Array(100);
  // Separate the banks into short stretches. Camera and reflection can
  // now cull terrain independently without removing any visible detail.
  const node=group(scene),sections=[];
  let b;
  const tags=new WeakMap();
  // Track the original row of every branch and tuft. Move them with
  // their foundation without re-rolling or rebuilding vegetation.
  let row;
  const fringes=new WeakMap(),facets=[],slopes=new WeakMap();
  let heightFactor=0;
  const land={};
  for(const name of ['box','tube','orb','peak','hoop']){
    land[name]=(...args)=>{
      const rotation=b[name](...args);
      tags.set(rotation,row);
      if(heightFactor)slopes.set(rotation,heightFactor);
      return rotation;
    };
  }
  // Two continuous terraced banks. Broad coves and narrow spurs have
  // different wavelengths from the inland ridge and the tideline.
  for(const s of [-1,1]){
    natureWalk(node,s);
    farmPaths(node,s,{T,group,batch,lantern}).forEach(({z,y,curve,porch},index)=>{
      if(porch)porchTrail=porch;
      shops.push(hillside(node,s,s*23.2,y,z,index,curve));
    });
    const offset=r()*15;
    if(s<0)temple(node,{group,batch,lantern,lamp,woodland},offset);
    for(let j=-28;j<=21;j++){
      row=(s>0?50:0)+j+28;
      if(row%10===0){b=batch(node);sections.push(b);}
      const z=j*1.07;
      const head=Math.min(j+28,21-j);
      const inner=19.55+1.35*Math.sin(j*.35+offset)+.69*Math.sin(j*.81)+Math.max(0,z-12)*.45;
      const edge=Math.max(inner,29.7-2.7*Math.sqrt(head)-.73*head);
      const ridge=2.8+1.55*Math.sin(j*.28+s)+1.29*Math.cos(j*.53+offset);
      for(let k=0;k<13;k++){
        const x=s*(18+k*1.04),distance=Math.abs(x)-edge;
        if(distance<-.55&&k!==12)continue;
        if(!innerEdges[row])innerEdges[row]=Math.abs(x)-.52;
        const garden=s<0&&j>=-9&&j<=-1&&k<=11;
        const reserved=garden||j>=-7&&j<=13&&(k<=2||j>=6&&j<=9&&k<=5);
        const raw=reserved?.21:.21+.38*Math.floor(Math.max(0,Math.min(distance*.95,ridge+.21*distance)+r()*.67)*1.7);
        const grade=farmGrade(j,k),h=Math.min(grade,raw,ridgeCap(s,j,k));
        if(k===12)headland(land,s,j,h,woodland,
          (rotation,weight)=>fringes.set(rotation,[s,weight]),
          (px,py,pz,outer)=>facets.push({px,py,pz,outer,row}),value=>heightFactor=value);
        heightFactor=0;
        const sand=h<.68;
        const darkShingle=s<0&&sand&&!reserved;
        land.box(x,h/2-.2325,z,1.04,h+.315,1.07,k%2?0x595065:0x4a5264);
        land.box(x,h,z,1.04,.15,1.07,darkShingle?0x39304b:sand?0xe2bb84:r()<.5?0x578454:0x427557);
        if(reserved||s>0&&Math.abs(j-10)<=1)continue;
        if(darkShingle){
          const gravel=random(hash('shingle/'+j+'/'+k));
          for(let n=0;n<4;n++)land.orb(x+gravel()-.5,h+.065,z+gravel()-.5,.37+gravel()*.4,.25+gravel()*.33,.45,n%2?0x443360:0x222032,'obsidian');
        }
        if(distance<.52){
          land.box(x-s*.69,.045,z,.27,.04,.82,0x72bcbb,true);
          if(j%3===0)land.box(x-s*1.1,.066,z,.14,.04,.58,0xc7f3dc,true);
        }
        if(Number.isFinite(grade))continue;
        if(h>.7&&r()<.105){
          // Local soil and exposure vary smoothly across a stand. Each tree
          // gets a separate stream so adding branches never reshapes the coast.
          const growth=random(hash([s,j,k].join('/')));
          const shelter=Math.min(1,distance/5);
          const grove=Math.sin(.48*z+offset)+.6*Math.cos(.66*x+.25*z);
          const scale=(.59+.52*shelter+.12*grove+.024*h)*(.62+.85*growth());
          const kind=growth()<.47?(grove>.5?4:grove<-.55?3:1):Math.floor(growth()*5);
          woodland(land,x,h,z,growth,kind,scale,s*(1-shelter)*.22);
        }
        else if(r()<.16){
          const bloom=[0xf7ab52,0xee6e96,0xffddd2][Math.abs(j+k)%3];
          for(let q=0;q<3;q++){
            const px=x+.28*q-.3,pz=z+r()*.5,stem=.18+r()*.24;
            if(darkShingle)continue;
            if(sand)land.box(px,h+.08,pz,.27,stem*.64,.29,0xb4977b);
            else{
              land.box(px,h+stem*.5,pz,.09,stem,.08,0x648934);
              land.box(px,h+stem,pz,.16,.13,.16,bloom);
            }
          }
        }
        if(!sand){
          const sprout=random(hash('grass/'+s+'/'+j+'/'+k));
          const patch=Math.cos(z*.8+x*.52)+Math.sin(z*.44-x*.67);
          if(sprout()<.31+patch*.16){
            const px=x+sprout()*.65-.32,pz=z+sprout()*.65-.32;
            for(let n=-1;n<=1;n++){
              const height=.16+sprout()*.3;
              land.box(px+n*.1,h+.05+height*.4,pz+sprout()*.17,.105,height,.085,
                n===0?0x99b855:0x48743a).z=-n*.53;
            }
          }
        }
      }
    }
  }
  const instances=[],tides=[],shelves=[];
  for(const section of sections)section.finish((mesh,i,part)=>{
    const index=tags.get(part.rotation);
    if(slopes.has(part.rotation))shelves.push([mesh.instanceMatrix.array,i*16+13,part.position.y,index,slopes.get(part.rotation)]);
    if(fringes.has(part.rotation)){
      const [side,weight]=fringes.get(part.rotation);
      tides.push([mesh.instanceMatrix.array,i*16,part.position.x,index,side,weight,part.scale.x]);
    }else if(index!==undefined)instances.push([mesh.instanceMatrix.array,i*16+12,part.position.x,index]);
  });
  const meshes=node.children.filter(o=>o.isInstancedMesh);
  // Bound all possible coast offsets once. Bank travel is at most 2.77,
  // surf adds .91 and the vertical grade contributes less than .3.
  for(const mesh of meshes){
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius+=4;
    if(mesh.count>128)indexBank(mesh);
  }
  const sparkle=new T.InstancedMesh(ball,luminous,facets.length*3);
  sparkle.name='Violet shingle';sparkle.frustumCulled=false;
  for(let i=0;i<facets.length*3;i++)sparkle.setColorAt(i,new T.Color(i%3?0xc2a4ff:0xfff3ff));
  node.add(sparkle);
  const flash=new T.Object3D();
  const surf=new Float32Array(100);
  let desiredSurf=surf;
  let current=new Float32Array(100),goal=current,moving=false;
  function mapCoast(){
    for(let j=0;j<50;j++){
      coasts[4*j]=innerEdges[j]-current[j];
      coasts[4*j+1]=18+(edgeTile(-1,j-28)+.5)*1.04-current[j]+surf[j];
      coasts[4*j+2]=innerEdges[j+50]+current[j+50];
      coasts[4*j+3]=(strand.edges[j]+strand.edges[j+1])*.5;
    }
  }
  mapCoast();
  function twinkle(time){
      // Brief specular pinpricks on individual polished stones, following their row.
      let count=0;
      for(const {px,py,pz,row,outer} of facets){
        const u=Math.sin(time*(1.1+.34*Math.cos(px))+px*32+pz*7);
        if(u<.96)continue;
        const size=.22*((u-.96)/.04)**2;
        flash.position.set(px+current[row]-(outer?surf[row]:0),py,pz);
        for(let axis=0;axis<3;axis++){
          flash.scale.set(axis===0?size:.032,axis===1?size:.032,axis===2?size:.032);
          flash.updateMatrix();sparkle.setMatrixAt(count++,flash.matrix);
        }
      }
      sparkle.count=count;sparkle.instanceMatrix.needsUpdate=true;
  }
  return {
    edges:strand.edges,coasts,porchTrail,
    update(list){
      const profile=surfProfile(list);
      if(profile.some((v,i)=>v!==desiredSurf[i])){desiredSurf=profile;moving=true;}
      const next=shoreline(list);
      if(next.some((v,i)=>v!==goal[i])){goal=next;moving=true;}
    },
    animate(dt,reduced,time,day=1,storm=0,tide=0){
      strand.light(time,day,storm,tide);
      for(const shop of shops)shop.animate(time);
      if(!moving)return twinkle(time);
      moving=false;
      const blend=reduced?1:1-Math.exp(-dt*.55);
      for(let i=0;i<100;i++){
        // Keep the bank clear of the fixed trail even when a project moves the coast.
        const j=i%50-28;
        const desired=goal[i]*Math.min(1,Math.max(0,(i<50?-9:-7)-j,j-13)/4);
        const tide=desiredSurf[i]-surf[i];
        if(Math.abs(tide)<.002||reduced)surf[i]=desiredSurf[i];
        else {surf[i]+=blend*tide;moving=true;}
        const delta=desired-current[i];
        if(Math.abs(delta)<.002||reduced)current[i]=desired;
        else {current[i]+=blend*delta;moving=true;}
      }
      strand.reshape(current,surf);
      mapCoast();
      for(const [array,offset,y,index,factor] of shelves)array[offset]=y+factor*surf[index];
      for(const [array,offset,x,index,side,weight,width] of tides){
        array[offset+12]=x+current[index]+side*weight*surf[index];
        if(weight===.5)array[offset]=width+surf[index];
      }
      for(const [array,offset,x,index] of instances)array[offset]=x+current[index];
      for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true;
      twinkle(time);

    }
  };
}
export function island(parent,index,x,z,y){
  const node=group(parent,x,y,z),b=batch(node),r=random(index+54);
  b.box(0,-y/2-.16,0,9.7,y+.2,7.6,0x4e5066);
  for(let i=0;i<11;i++)for(let j=0;j<8;j++){
    b.box((i-5)*.89,-.13,(j-3.5)*.96,.88,.24,.95,[0xcdad97,0xe2c6a7,0xd3bba5][Math.floor(r()*3)]);
  }
  for(let k=0;k<Math.ceil(y/.46);k++){
    for(let i=0;i<10;i++)b.box((i-4.5)*.97,-.39-k*.46,3.8,.94,.435,.44+r()*.2,r()<.55?0x74738b:0x59576d);
    for(let i=0;i<10;i++)b.box((i-4.5)*.97,-.39-k*.46,-3.8,.94,.435,.44+(i*7+k*3)%5*.036,(i+k)%3?0x69647a:0x827789);
    for(const s of [-1,1])for(let i=0;i<8;i++)b.box(s*4.8,-.39-k*.46,i-3.5,.46,.43,.96,0x6c6576);
  }
  for(const s of [-1,1]){
    const growth=random(hash('quay/'+index+'/'+s));
    woodland(b,s*4.12,0,-2.89,growth,(index+(s===1?1:3))%5,.58+.68*growth(),s*.08);
    for(let i=0;i<6;i++)b.orb(s*(3.8+r()*.56),.28,-.95+r()*1.7,.66,.64,.7,i%2?0x38885c:0x81a75d);
    b.tube(4.23*s,.79,3.24,.13,1.58,ink);lantern(b,4.23*s,1.7,3.24);lamp(node,4.23*s,1.7,3.46,2.2);
    for(let i=0;i<4;i++){
      b.box(s*(3.9-i*.65),.39,3.54,.1,.8,.1,timber);b.orb(s*(3.9-i*.65),.82,3.54,.15,.13,.15,gold);
    }
    b.box(s*2.93,.67,3.54,2.06,.1,.12,0xc54435);
  }
  // Interlocking quay bricks, brass mooring rings and cascades of greenery.
  for(let i=-10;i<=10;i++){
    const px=i*.455;
    b.box(px,-.076,3.89,.444,.16,.46,i%3?0x94808a:0xbc9f91);
    b.tube(px,.032,3.89,.195,.067,0xb59b8c);
    if(i%5===0)b.hoop(px,-.42,4.14,.32,0xca8441);
    if(Math.abs(i)<4||r()>.72)continue;
    const length=2+Math.floor(r()*5);
    for(let j=0;j<length;j++){
      const dx=(j%2?1:-1)*.07;
      b.orb(px+dx,-.15-j*.147,4.17,.23,.24,.21,j%3?0x38845b:0x81af4b);
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const px=s*(3.87+r()*.46),pz=1.37+j*.33;
      b.orb(px,.32,pz,.56,.57,.52,0x21624e);
      for(let k=0;k<4;k++)b.orb(px+r()*.42-.21,.54+r()*.16,pz+r()*.36-.18,.16,.16,.16,k%2?0xff788a:0xffafac);
    }
  }
  shadow(node,0,0,0,12,9);
  b.tube(0,.014,0,3.4,.06,0x6d6877);b.hoop(0,.05,0,2.7,gold).x=Math.PI/2;
  b.finish();return node;
}
export function bridge(parent,a,b){
  const delta=b.position.clone().sub(a.position),along=Math.abs(delta.x)<1;
  const length=(along?Math.abs(delta.z)-7.4:Math.abs(delta.x)-9.5);
  const node=group(parent);node.position.lerpVectors(a.position,b.position,.5);
  if(along)node.rotation.y=-Math.PI/2;
  const kit=batch(node);
  for(let i=0;i<=12;i++){
    const u=i/12,x=(u-.5)*length,y=.052+.34*Math.sin(u*Math.PI)+(u-.5)*delta.y;
    kit.box(x,y,0,length/12-.003,.15,1.55,0xba7043);
    for(const s of [-1,1]){
      if(i%3===0)kit.box(x,y+.39,s*.73,.105,.85,.105,ink);
      kit.box(x,y+.75,s*.73,length/12-.001,.12,.13,0xf43531);
    }
  }
  kit.finish();return node;
}
// Lacquer, glazed tile, fired brick, enamel and lantern glass.
const glazes=[
  [0x122d48,0x207e85,0xc93532,0x54ffe6,0xffce73],
  [0x302145,0x843b76,0xdf4560,0xff92bf,0xffdf8c],
  [0x162754,0x495abb,0x883742,0x90caff,0xffba59],
  [0x4d1939,0xb32943,0x952633,0xff8053,0xffdd82],
  [0x153e42,0x23865a,0x924933,0x87ffad,0xffbe5c],
  [0x352355,0x7346a6,0xaf5445,0xd9a5ff,0xffd986],
  [0x4a222c,0xbd5727,0x7d3342,0xffc651,0xffedaa],
  [0x192b51,0x1662a1,0x146b82,0x56eeff,0xffcf71]
];
function superstructure(roof,b,p,palette){
  const [dark,glaze,red,jewel,glass]=palette;
  const stable=random(p.plan),pattern=random(p.pattern);
  const trim=0xffb84c,black=0x27182a;
  const pick=(colors)=>colors[Math.floor(pattern()*colors.length)];
  const tiles=[dark,dark,glaze,new T.Color(dark).lerp(new T.Color(glaze),.32)];
  const brick=[red,red,new T.Color(red).multiplyScalar(.77),new T.Color(red).multiplyScalar(1.22)];
  // Tile along the four edges of nested rectangles. Each corner rises
  // along a fourth-power curve, leaving a broad, level span at the ridge.
  function eaves(x,y,z,w,d,rows,rise){
    const sweep=.22+stable()*.19;
    for(let row=0;row<rows;row++){
      const u=row/rows,halfW=w*(.5-.34*u),halfD=d*(.5-.38*u);
      const h=y+rise*(.39*u+.61*u*u);
      const lift=sweep*(1-u);
      b.box(x,h-.047,z,halfW*2-.13,.22,halfD*2-.13,dark);
      for(const s of [-1,1]){
        for(const horizontal of [true,false]){
          const extent=horizontal?halfW:halfD;
          const count=Math.ceil(2*extent/.36),step=2*extent/count;
          for(let i=0;i<count;i++){
            const t=(2*i+1)/count-1,up=lift*t**4;
            const px=x+(horizontal?t*halfW:s*halfW);
            const pz=z+(horizontal?s*halfD:t*halfD);
            const pitch=.17+u*.49;
            const slope=4*lift*t**3/extent;
            const depth=(horizontal?d*.38:w*.34)/rows+.19;
            const rot=b.box(px,h+up,pz,horizontal?step-.014:depth,.164,horizontal?depth:step-.014,pick(tiles));
            rot.set(horizontal?s*pitch:-slope,0,horizontal?slope:-s*pitch);
            if(row===0){
              b.box(px,h+up-.132,pz,horizontal?step:.28,.087,horizontal?.28:step,i%3?trim:glass).set(horizontal?0:-slope,0,horizontal?slope:0);
              if(i%2===0)b.tube(px,h+up+.098,pz,.17,.088,glaze);
            }
          }
        }
        for(const side of [-1,1]){
          const px=x+side*halfW,pz=z+s*halfD;
          b.box(px,h+lift+.06,pz,.26,.18,.33,trim).z=side*.35;
          if(!row){
            b.peak(px,h+lift+.36,pz,.22,.57,trim);
            b.orb(px,h+lift+.68,pz,.15,.17,.15,jewel,true);
            b.tube(px,h-.06,pz,.048,.53,trim);
            b.orb(px,h-.37,pz,.26,.34,.26,glass,true);
            b.tube(px,h-.64,pz,.065,.23,red);
            if(s>0)lamp(roof,px,h-.4,pz+.1,1.53);
          }
        }
      }
    }
    return y+rise*.82;
  }
  function hall(x,y,z,w,d,height,bays){
    const top=y+height;
    b.box(x,y+height/2,z,w-.06,height,d-.06,black);
    for(let row=0;row<5;row++){
      const bh=height/5;
      for(const side of [-1,1]){
        const count=Math.ceil(w/.58),len=w/count;
        for(let i=0;i<count;i++){
          const px=x+(i-(count-1)/2)*len;
          b.box(px,y+bh*(row+.5),z+side*d/2,len-.018,bh-.017,.135,pick(brick));
        }
        for(let i=0;i<4;i++)b.box(x+side*w/2,y+bh*(row+.5),z+(i-1.5)*d/4,.12,bh-.019,d/4-.016,pick(brick));
      }
    }
    for(const side of [-1,1]){
      const front=z+side*(d/2+.1);
      for(let i=0;i<bays;i++){
        const step=w/bays,px=x+(i-(bays-1)/2)*step;
        b.box(px,y+height*.55,front,step*.77,height*.74,.116,black);
        const color=pattern()<.19?jewel:glass;
        b.box(px,y+height*.55,front+side*.07,step*.65,height*.57,.064,color,'shoji');
        b.box(px,y+height*.55,front+side*.115,.043,height*.63,.045,red);
        b.box(px,y+height*.62,front+side*.119,step*.7,.043,.045,red);
        if(side===1)lamp(roof,px,y+height*.55,front+.25,1.47);
      }
      for(const end of [-1,1]){
        b.box(x+end*w/2,y+height/2,front,.17,height,.18,red);
        b.box(x+end*w/2,top-.14,front,.26,.13,.26,trim);
      }
      for(let j=-1;j<=1;j++){
        b.box(x+side*(w/2+.08),y+height*.56,z+j*d*.28,.065,height*.54,d*.19,glass,'shoji');
      }
      b.box(x,y+.14,front+side*.23,w+.43,.11,.54,black);
      b.box(x,y+.5,front+side*.45,w+.4,.065,.074,trim);
      for(let j=0;j<=bays*2;j++)b.box(x+(j/bays-1)*w*.51,y+.31,front+side*.45,.062,.4,.062,red);
    }
  }
  const side=p.plan%2?1:-1;
  const deck=.15;
  function tower(x,z,w,tiers,windows){
    let y=deck;
    const taper=.65+stable()*.24;
    for(let i=0;i<tiers;i++){
      // Successive action batches cantilever the top storeys in different directions.
      if(i>0){
        const step=(p.pattern>>>(i*5))&7;
        x+=(step-3.5)*.09;
        z+=((p.pattern>>>(i*4))&3)*.08-.12;
      }
      const h=.92+stable()*.34;
      const depth=w*.66+.2;
      hall(x,y,z,w,depth,h,Math.max(2,windows-i));
      y=eaves(x,y+h,z,w+1.12,depth+.97,4,.84);
      w*=taper;
    }
    b.box(x,y,z,w*.72,.18,.66,glaze);
    b.tube(x,y+.35,z,.13,.84,trim);
    for(let j=0;j<3;j++)b.tube(x,y+.18+j*.19,z,.62-j*.13,.076,trim);
    return {x,y:y+.79,z};
  }
  const scale=.84+((p.plan>>>12)%21)/100;
  let summit;
  if(p.form==='orrery'){
    const radius=2.25+scale*.43,h=.85+p.bays*.26;
    b.tube(0,.05,0,radius*2+.66,.28,dark);
    b.tube(0,h/2,0,radius*2-.12,h,red);
    const count=12+2*p.windows;
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count,x=Math.sin(a)*radius,z=Math.cos(a)*radius;
      b.box(x,h*.55,z,5.3*radius/count,h*.74,.15,i%4?glass:jewel,'shoji').y=a;
      b.box(x,h*.55,z,.055,h,.21,trim).y=a;
    }
    for(let j=0;j<9;j++){
      const d=2*radius*Math.sqrt(1-(j/9)**2);
      b.tube(0,h+j*.235,0,d+.36,.28,j%3?glaze:dark);
      b.tube(0,h+j*.235+.14,0,d+.38,.05,trim);
    }
    const pivot=group(roof,0,h+2.15,0),scope=batch(pivot);
    pivot.userData.speed=.18;
    scope.orb(0,0,0,1.6,1.6,1.6,jewel,true);
    for(let i=0;i<3;i++)scope.hoop(0,0,0,2.6+i*.42,trim).set(.6+i*.5,.26*i,0);
    for(const [t,w,l,c] of [[1.6,.78,4.4,dark],[2.95,1.06,1.8,glaze],[2.1,1.18,.16,trim],[3.88,1.38,.31,trim],[4.04,1.08,.1,glass]]){
      scope.tube(t*.8,t*.6,0,w,l,c,c===glass).z=-Math.atan2(.8,.6);
    }
    scope.finish();return pivot;
  }else if(p.form==='gate'){
    summit=tower(side*2.75,-.32,2.28,2,3);
    tower(-side*2.75,.26,2,1+Number(p.tiers===3),2);
    for(let i=-9;i<=9;i++){
      const x=i*.22,y=.53-.12*x*x;
      b.box(x,y,0,.24,.23,1.56,red).z=-.24*x;
      for(const s of [-1,1]){
        b.box(x,y+.6,s*.73,.25,.082,.09,trim).z=-.24*x;
        if(i%2===0)b.tube(x,y+.3,s*.73,.1,.62,red);
        if(i%4===0)lantern(b,x,y+.91,s*.73);
      }
    }
  }else if(p.form==='lodge'){
    const x=-side*.52,h=4.2*scale+.27*p.tiers;
    // Half a row overhangs the eave. End the last row at the ridge.
    // The dark deck seals the joints without coplanar tile faces.
    const rows=16,slope=Math.hypot(h,3),angle=Math.atan2(3,h);
    const step=slope/(rows-.5),middle=(rows-1)*.5/(rows-.5);
    for(const s of [-1,1]){
      b.box(x+s*(3*(1-middle)+.09),h*middle,0,.19,rows*step,5.36,dark).z=s*angle;
    }
    for(let i=0;i<rows;i++){
      const u=i/rows,w=(1-u)*6,t=i/(rows-.5);
      b.box(x,.12+h*u,0,w,h/rows,4.4,i%4?red:black);
      // Thin, recessed paper keeps the glowing sides from swallowing the
      // lattice at an oblique angle. One shadow spans four panes vertically.
      if(i===0||i===4){
        const mid=.14+h*(i+1.5)/rows;
        for(let j=-2;j<=2;j++){
          b.box(x+j*.54,mid,2.2,.46,4*h/rows-.047,.026,glass,'shoji');
        }
        for(let k=-1;k<=1;k++)b.box(x,mid+k*h/rows,2.23,2.68,.042,.046,black);
      }
      for(const s of [-1,1])for(let j=-5;j<=5;j++){
        b.box(x+s*(3*(1-t)+.09),h*t,j*.49,.29,step-.012,.48,pick(tiles)).z=s*angle;
      }
    }
    b.box(x,h,0,.42,.38,5.8,trim);
    for(const s of [-1,1])b.box(x,h+.14,s*2.41,.22,1.48,.21,trim).z=s*.75;
    b.orb(x,h*.67,2.28,1.2,1.2,.18,jewel,true);
    b.hoop(x,h*.67,2.38,1.24,trim);
    for(const s of [-1,1]){
      b.box(x+s*1.57,h*.48,2.59,.14,slope,.11,trim).z=s*angle;
      lantern(b,x+s*1.86,.56,2.42);
    }
    summit=tower(side*2.83,1.02,1.65,1,2);
  }else if(p.form==='mill'){
    tower(-side*1.66,-.55,3.4,Math.min(2,p.tiers),p.windows);
    hall(side*1.8,0,-.7,2.87,2.44,1.28,3);
    eaves(side*1.8,1.3,-.7,3.58,3.1,4,.76);
    const radius=1.99*scale+.13;
    for(let i=-4;i<=4;i++){
      const px=-side*1.48+i*.45;
      b.box(px,.15,2.02,.432,.125,1.69,pick(tiles)).x=.22;
      b.box(px,-.05,2.86,.438,.085,.17,trim);
    }
    const pivot=group(roof,side*2.43,-.37,3.26),wheel=batch(pivot);
    pivot.userData.axis='z';pivot.userData.speed=side*.37;
    wheel.tube(0,0,-1.61,.52,4.38,trim).x=Math.PI/2;
    for(const z of [-.32,.32]){
      wheel.hoop(0,0,z,radius*1.84,trim);
      for(let i=0;i<8;i++)wheel.box(0,0,z,.12,radius*1.91,.12,red).z=i*Math.PI/8;
    }
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10;
      wheel.box(radius*Math.sin(a),radius*Math.cos(a),0,.54,.28,.94,i%2?dark:glaze).z=-a;
    }
    wheel.finish();return pivot;
  }else if(p.form==='junk'){
    for(let i=-9;i<=9;i++){
      const y=.77*(i/9)**4;
      b.box(i*.47,y,0,.48,.4,4.08-1.92*(i/9)**2,red);
      for(const s of [-1,1]){
        const z=s*(2-.96*(i/9)**2);
        b.tube(i*.47,y+.27,z,.072,.54,trim);
        b.box(i*.47,y+.53,z,.56,.095,.12,trim).z=.72*(i/9)**3;
        if(i%3===0)lantern(b,i*.47,y-.24,z);
      }
    }
    for(let j=0;j<2;j++){
      const x=side*(j?2.46:-1.13),h=j?2.4+p.bays*.36:5.6*scale;
      b.tube(x,h/2+.45,0,.16,h+1.2,black);
      for(let i=0;i<10;i++){
        const u=i/10,w=(j?2.46:3.87)*(1-u*.42),z=Math.sin(u*Math.PI)*.66;
        b.box(x+side*u*.53,1+h*u,z,w,h*.11,.19,i%3?cream:glaze).z=.09*side;
        b.box(x+side*u*.53,1+h*u,z+.12,w+.13,.065,.076,red).z=.09*side;
      }
      b.box(x+side*.51,h+.93,0,1.04,.3,.09,jewel);
    }
    for(const s of [-1,1]){
      const px=s*3.41;
      b.box(px,.98,0,.63,.75,.77,timber);
      b.box(px,1.36,0,.84,.09,.91,trim);
      lantern(b,px,1.69,0);
    }
    summit={x:-side*1.13,y:5.6*scale+1.12,z:0};
  }else if(p.form==='garden'){
    const x=side*1.52;
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16;
      b.box(x+2.03*Math.sin(a),1.9+2.03*Math.cos(a),0,.42,.46,.69,i%4?glaze:trim).z=-a;
    }
    for(let i=-2;i<=2;i++){
      const len=1.14+.6*stable();
      b.tube(x+i*.58,3.55-len/2,0,.044,len,trim);
      lantern(b,x+i*.58,3.55-len,0);
    }
    for(let i=0;i<38;i++){
      const x=-3.55+stable()*7.1,z=i%2?1.39+stable()*.5:-1.61;
      b.orb(x,.13,z,.65,.49,.64,i%3?0x357a59:0x598447);
      if(i%3===0)b.orb(x,.39,z,.19,.2,.22,glass,true);
    }
    const trunk=-side*2.15;
    b.tube(trunk,2.1,-.72,.49,4.3,red).z=-side*.16;
    for(let i=0;i<5+p.bays;i++){
      const u=i/(5+p.bays),s=i%2?1:-1,y=1.35+3.46*u;
      const bx=trunk+side*.16*(y-2.1)+s*(1.32-u*.56);
      b.box(bx-s*.57,y-.48,-.72,1.89,.24,.3,red).z=s*.68;
      for(let j=0;j<12;j++){
        b.orb(bx+stable()*1.97-.96,y+stable()*.74,stable()*2-1.72,1.15,.82,1.09,pick([0xff88a6,0xffbdd0,0xcb4066,jewel]));
      }
    }
    summit=tower(side*3.12,-1.76,1.57,1,2);
  }else if(p.form==='kiln'){
    for(const s of [-1,1]){
      b.tube(s*2.54,.19,0,1.97,.41,dark);
      b.tube(s*2.54,.42,0,1.98,.09,trim);
      b.tube(s*1.32,.65,1.66,.22,2.71,trim).z=Math.PI/2;
      for(let k=0;k<4;k++)b.tube(s*(.42+k*.57),.65,1.66,.34,.09,red).z=Math.PI/2;
      b.tube(s*2.64,.34,1.66,.24,.71,trim);
    }
    for(let i=0;i<3+p.bays;i++){
      const x=side*((i%3)-1)*2.55,z=i<3?-.96:1.25;
      const h=i===1?5.7*scale:1.3+stable()*3.1,w=i<3?2.32:1.54;
      for(let j=0;j<12;j++){
        const d=w*(1-.52*Math.min(1,j/9));
        b.tube(x,h*(j+.5)/12,z,d,h/12+.015,j%3?pick(brick):dark);
        if(j%3===0)b.tube(x,h*j/12,z,d+.06,.085,trim);
      }
      b.tube(x,h,z,w*.62,.25,glaze);
      b.tube(x,h+.14,z,w*.48,.045,glass,true);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        b.box(x+w*.45*Math.sin(a),h*.18,z+w*.45*Math.cos(a),.21,h*.22,.16,glass,true).y=a;
      }
      if(i===1)summit={x,y:h+.33,z};
    }
  }else{
    summit=tower(0,0,3.76*scale,Math.max(2,p.tiers),p.windows);
    for(let i=0;i<p.bays;i++){
      const x=(i%2?side:-side)*2.62,z=i===2?-1.86:1.39;
      hall(x,0,z,1.37,1.34,1.12,2);
      eaves(x,1.16,z,2.08,2.06,3,.67);
    }
  }
  // The project crest revolves above the finial. Its petals encode blocks of tests.
  const crown=group(roof,summit.x,summit.y+.34,summit.z),c=batch(crown);
  c.orb(0,0,0,.43,.63,.43,jewel,true);
  const crest=(p.plan+p.kind)%5;
  if(crest===0){
    for(let j=0;j<3;j++)c.hoop(0,0,0,1.21+j*.16,trim).set(.6*j,j,.51);
  }else if(crest===1){
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3;
      c.peak(Math.sin(a)*.43,.28,Math.cos(a)*.43,.34,.82,jewel).set(Math.cos(a)*.55,0,-Math.sin(a)*.55);
    }
    c.peak(0,.46,0,.52,1.34,trim);
  }else if(crest===2){
    c.tube(0,0,0,1.12,.88,glass,true);
    c.peak(0,.72,0,1.71,.61,dark);
    for(let j=0;j<8;j++)c.tube(.56*Math.cos(j*.785),0,.56*Math.sin(j*.785),.067,1,red);
    c.orb(0,1.11,0,.27,.31,.27,trim);
  }else if(crest===3){
    c.hoop(0,.09,0,1.65,glass);
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4;
      c.box(.6*Math.sin(a),.09+.6*Math.cos(a),0,.13,.39,.14,trim).z=-a;
    }
  }else{
    for(let j=0;j<5;j++)c.tube(0,j*.19,0,1-j*.15,.09,j%2?trim:jewel,true);
    c.peak(0,1,0,.36,.81,trim);
  }
  const petals=3+Math.floor(p.mix.test/5)%6;
  for(let i=0;i<petals;i++){
    const a=i*Math.PI*2/petals;
    c.orb(.53*Math.cos(a),.12,.53*Math.sin(a),.115,.18,.115,glass,true);
  }
  c.finish();
  return crown;
}
// Local -Z is the harbor-facing back of the workshop. The outermost
// railing fits between the existing veranda and the island's stone edge.
function waterside(b,width,rear,palette){
  const [tile,glaze,red,accent,paper]=palette;
  const {bays,door,growth}=rear,step=(width-.36)/bays.length;
  const center=i=>((bays.length-1)/2-i)*step;
  const cloth=[glaze,red,tile][rear.trim];
  b.box(0,.36,-2.9,width,.48,.13,glaze);
  for(const y of [.57,2.31])b.box(0,y,-2.96,width,.13,.17,timber);
  for(let j=0;j<=bays.length;j++){
    const x=center(j)+step/2;
    b.box(x,1.37,-2.97,.15,2.55,.18,timber);
    b.box(x,.31,-3,.2,.34,.21,ink);
    b.box(x,2.34,-3.09,.23,.18,.36,red);
    b.box(x,2.39,-3.22,.25,.06,.14,gold);
  }
  // Lapped tiles, gilded drip edge and planked engawa.
  b.box(0,2.54,-3.18,width+.14,.11,.79,tile).x=-.22;
  b.box(0,2.43,-3.57,width+.18,.061,.08,gold);
  for(let j=-12;j<=12;j++)b.box(j*width/25,2.6,-3.19,width/25-.018,.065,.79,glaze).x=-.22;
  for(let i=0;i<4;i++)b.box(0,.19,-3.04-i*.18,width,.11,.173,i%2?0xb26b42:0xd08750);
  b.box(0,.09,-3.6,width,.16,.14,timber);
  for(const [i,bay] of bays.entries()){
    const x=center(i),span=step-.22;
    const {station,lights,height,weave}=bay;
    if(station==='entry'){
      b.box(x,1.23,-3,span,2,.13,ink);
      for(const s of [-1,1]){
        const px=x+s*span*.245;
        b.box(px,1.15,-3.08,span*.45,1.73,.065,timber);
        b.box(px,1.19,-3.13,span*.35,1.46,.045,paper,'shoji');
        for(let k=0;k<4;k++)b.box(px,.61+k*.29,-3.17,span*.4,.059,.046,ink);
        b.box(px,1.94,-3.23,span*.46,.66,.06,cloth);
        b.box(px,1.68,-3.27,span*.46,.036,.032,gold);
      }
      b.box(x,1.99,-3.28,.32,.32,.044,gold).z=.785;
      b.box(x,1.99,-3.31,.19,.19,.03,tile).z=.785;
      b.box(x,.065,-3.81,span,.14,.31,0xb37951);
      continue;
    }
    const sill=1.04-.061*height,top=2.18;
    b.box(x,1.43,-2.93,span,1.6,.09,cream);
    if(station==='test'){
      const size=Math.min(span*.87,1.42);
      b.tube(x,1.46,-3.02,size,.1,ink).x=Math.PI/2;
      b.tube(x,1.46,-3.09,size*.82,.07,paper,true).x=Math.PI/2;
      for(const sign of [-1,1])b.box(x,1.46,-3.15,.066,size*.88,.05,timber).z=sign*Math.PI/4;
    }else{
      b.box(x,(top+sill)/2,-3,span,top-sill+.1,.11,ink);
      for(let j=0;j<lights;j++){
        const px=x+span*((j+.5)/lights-.5);
        b.box(px,(top+sill)/2,-3.07,span/lights-.06,top-sill,.055,(weave>>j)&1?paper:0xffad57,'shoji');
      }
      for(const y of [top-.31,sill+.22])b.box(x,y,-3.12,span,.058,.07,timber);
    }
    b.box(x,sill-.05,-3.16,span+.06,.1,.34,timber);
    if(station==='research'){
      for(let j=0;j<6;j++){
        const h=.24+((weave>>j)&3)*.057;
        b.box(x+span*(j-2.5)/7,sill+h/2,-3.21,span/7-.019,h,.18,[red,tile,cream,glaze,gold][(weave+j)%5]);
      }
    }else if(station==='dock'){
      for(let j=0;j<2;j++){
        const px=x+span*(j-.5)*.42;
        b.box(px,.5,-3.39,span*.39,.51,.41,0xcb8753);
        b.box(px,.5,-3.39,.073,.53,.43,ink);
      }
    }else if(station==='build'){
      for(let j=0;j<lights+1;j++)b.box(x+span*(j-lights/2)/(lights+1),1.52,-3.18,.05,1.39,.06,timber);
    }else{
      b.box(x,sill,-3.27,span*.87,.19,.25,red);
      for(let j=0;j<5;j++)b.orb(x+(j-2)*span*.16,sill+.13+.08*((weave>>j)&1),-3.31,.26,.24,.26,j%2?0x429058:accent);
    }
    if(station!=='dock'){
      b.box(x,.63,-3.58,step,.085,.09,red);
      for(const s of [-1,1])b.box(x+s*step*.39,.45,-3.58,.07,.46,.07,timber);
    }
  }
  for(let i=0;i<rear.lanterns;i++){
    const x=(door<bays.length/2?1:-1)*(i?-1:1)*(width/2-.21);
    b.box(x,2.37,-3.35,.061,.27,.06,ink);
    lantern(b,x,2.02,-3.35);
  }
  for(let j=0;j<growth;j++){
    const px=center((door+1)%bays.length)+step*(j-2.5)*.13;
    b.orb(px,.42+(j%2)*.1,-3.66,.22,.27,.23,j%3?0x468656:0x86b44d);
  }
}

// Let extensions lean toward open water, keeping their bearing inside the parcel.
export function setback(block,previous,stamp){
  function axis(center,extent,below,size,bits,edge){
    const width=extent*(.68+.045*(bits%6));
    const step=Math.min(.83,size*.23);
    const direction=(bits&8)?1:-1;
    const inset=(extent-width)/2;
    const min=Math.max(center-inset-edge[0],below-step);
    const max=Math.min(center+inset+edge[1],below+step);
    const position=T.MathUtils.clamp(below+direction*step,min,max);
    return [position,width];
  }
  const free=(v,half,limit)=>[-1,1].map(sign=>sign*v+half>limit-.1 ? .46 : -.08);
  const [x,w]=axis(block.x,block.w,previous.x,previous.w,stamp,free(block.x,block.w/2,4.5));
  const [z,d]=axis((block.z+.48)/.82,block.d/.82,previous.z,previous.d,stamp>>>6,free(block.z,block.d/2,2.5));
  return {x,z,w,d};
}

// Preserve the wing's section even when several additions arrive in one poll.
// Each stamp describes a permanent storey, independent of later growth.
export function storey(block,below,record,index){
  const {stamp,station}=record;
  const {motif,facets,taper,rise}=block;
  const frame=setback(block,below,stamp);
  const drum=facets===2||motif==='orrery'||motif==='kiln';
  const rhythm=2+Math.round(taper*10)%2;
  const landing=(index+facets)%rhythm===0;
  const interval=3+(facets+Math.round(taper*100))%2;
  const solid=(index+1+(facets%2))%interval===0;
  const gallery=!solid&&(motif==='garden'||(landing&&motif!=='kiln')||station==='dock');
  const split=!solid&&!drum&&frame.w>=3.15&&(motif==='gate'?!landing:motif==='mill'&&landing);
  if(motif==='spire'){
    const taperStep=1-Math.min(.21,index*(.025+taper*.06));
    frame.w*=taperStep;
    frame.d*=taperStep;
  }
  if(drum){
    const {w:setbackWidth,d:setbackDepth}=frame;
    const diameter=Math.min(frame.w,frame.d,below.w*1.22,below.d*1.22);
    frame.w=frame.d=diameter;
    // A round tower has less bearing surface at its corners.
    const follow=(from,to,extent)=>T.MathUtils.clamp(T.MathUtils.lerp(from,to,.51),
      to-(extent-diameter)/2,to+(extent-diameter)/2);
    frame.x=follow(below.x,frame.x,setbackWidth);
    frame.z=follow(below.z,frame.z,setbackDepth);
  }
  const tall=motif==='gate'||motif==='lodge'||motif==='orrery';
  return {...frame,drum,motif,gallery,landing,split,solid,
    height:.55+rise*.55+((stamp>>>13)%4)*.065+(tall?.15:0)+(gallery?.09:0)};
}

function corbels(b,below,above,y,tile){
  if(above.drum){
    const r=below.w/2;
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,s=Math.sin(a),c=Math.cos(a);
      const x=below.x+s*r,z=below.z+c*(below.d/2);
      const dx=above.x+s*above.w/2-x,dz=above.z+c*above.d/2-z;
      const run=Math.hypot(dx,dz);
      if(run<.12||dx*s+dz*c<0)continue;
      b.box(x+dx/2,y-.14,z+dz/2,.095,.105,Math.hypot(run,.28)+.08,tile)
        .set(-Math.atan2(.28,run),Math.atan2(dx,dz),0,'YXZ');
    }
    return;
  }
  // The projecting sill is braced back into the storey immediately below.
  for(const along of [false,true])for(const sign of [-1,1]){
    const edge=p=>along?p.z+sign*p.d/2:p.x+sign*p.w/2;
    const run=(edge(above)-edge(below))*sign;
    if(run<.15)continue;
    const cross=p=>along?p.x:p.z,half=p=>(along?p.w:p.d)/2;
    const left=Math.max(cross(above)-half(above),cross(below)-half(below));
    const right=Math.min(cross(above)+half(above),cross(below)+half(below));
    const reach=run+.08,angle=Math.atan2(.34,reach);
    for(const f of [.18,.5,.82]){
      const u=left+(right-left)*f,v=edge(below)+sign*run/2;
      const len=Math.hypot(reach,.34);
      if(along)b.box(u,y-.16,v,.092,.085,len,timber).x=-sign*angle;
      else b.box(v,y-.16,u,len,.085,.092,timber).z=sign*angle;
      b.box(along?u:v,y-.022,along?v:u,along?.135:reach,.079,along?reach:.135,tile);
    }
  }
}

// Build a band of timber, windows and tile under the existing roof.
function course(b,record,frame,y,palette){
  const {station,stamp}=record;
  const {x,z,drum,motif,gallery,landing,height}=frame;
  const [roof,ridge,lacquer,jewel,glass]=palette;
  const dye={research:0x388f85,test:0x537ab8,build:0xc96038,review:0x779953,
    dock:0x237e9b,chat:0xc45c78}[station];
  const blend=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t).getHex();
  const papers=[0xffbc60,0xffdf97,glass,blend(glass,jewel,.72)];
  const paint=blend(lacquer,dye,.23+.13*((stamp>>>18)%4));
  const tile=blend(roof,landing?ridge:dye,landing?.56:.12);
  const inset=gallery?Math.min(.39,Math.min(frame.w,frame.d)*.12):0;
  const w=frame.w-2*inset,d=frame.d-2*inset;
  const randomDetail=random(stamp);
  const eave=gallery||motif==='spire'||motif==='junk'||(stamp&8);
  const top=y+height,mid=y+height*.46;
  function slab(v,h,extra,color){
    if(drum)b.tube(x,v,z,w+extra,h,color);
    else b.box(x,v,z,w+extra,h,d+extra,color);
  }
  // A covered passage between two independently glazed pavilions.
  if(frame.split){
    const gap=frame.w*(.21+.035*((stamp>>>17)%3));
    const width=Math.min((frame.w-gap)/2,motif==='mill'?frame.d:Infinity);
    for(const side of [-1,1]){
      const wing={...frame,x:x+side*(gap+width)/2,w:width,split:false,
        drum:motif==='mill',gallery:false};
      if(wing.drum)wing.d=width;
      course(b,{station,stamp:(stamp+side*7919)>>>0},wing,y,palette);
      const edge=z+side*(wing.d/2-.13);
      b.box(x,y+.28,edge,gap,.043,.058,paint);
      for(let i=-2;i<=2;i++)b.box(x+i*gap/5,y+.2,edge,.034,.16,.036,timber);
      b.tube(x,top-.19,edge,.025,.2,timber);
      b.orb(x,top-.33,edge,.166,.219,.166,glass,true);
    }
    b.box(x,y+.063,z,frame.w,.126,frame.d,tile);
    b.box(x,top-.055,z,frame.w+.08,.11,frame.d+.08,ridge);
    return height;
  }
  slab(y+height/2,height-.018,-.25,ink);
  slab(y+.059,.118,.13+2*inset,paint);
  slab(y+.129,.026,.16+2*inset,landing?gold:ridge);
  slab(top-.058,.116,.16+2*inset,tile);
  const faces=drum?12:4;
  for(let face=0;face<faces;face++){
    // Match the apothem and chord of the actual twelve-sided cylinder.
    const angle=(face+(drum?.5:0))*2*Math.PI/faces;
    const s=Math.sin(angle),cos=Math.cos(angle);
    const span=drum?w*Math.sin(Math.PI/12):face%2?d:w;
    const offset=drum?w/2*Math.cos(Math.PI/12):(face%2?w:d)/2;
    const bays=Math.max(drum?1:2,Math.round(span/(.72+((stamp>>>4)%4)*.085)));
    const pitch=span/bays;
    // Local coordinates follow each facade, with positive depth facing outside.
    function part(u,v,out,width,h,depth,c,lit=false){
      return b.box(x+u*cos+(offset+out)*s,v,z-u*s+cos*(offset+out),width,h,depth,c,lit)
        .set(0,angle,0,'YXZ');
    }
    function slant(rotation,a){rotation.z=a;}
    const firstLit=(stamp>>>face)%bays;
    const windowH=height-.314;
    if(frame.solid){
      // Recall the foundation's brick courses and narrow ribbon of shoji.
      const band=height*.29, row=(height-.24-band)/2;
      const center=y+.13+row+band/2;
      const clay=blend(lacquer,paint,.32);
      const blocks=Math.max(1,Math.round(span/.52));
      for(const sign of [-1,1]){
        const n=blocks+Number(!drum&&sign>0);
        for(let j=0;j<n;j++){
          part(span*((j+.5)/n-.5),center+sign*(band+row)/2,-.05,
            span/n-.013,row-.012,.16,(j+face)%3?clay:blend(clay,tile,.16));
        }
      }
      for(let j=0;j<blocks;j++){
        const lit=drum?(face+stamp)%3!==0:j>0&&j<blocks-1&&(j+stamp)%4!==0;
        part(span*((j+.5)/blocks-.5),center,-.06,span/blocks-.016,band-.018,.14,
          lit?glass:clay,lit?'shoji':false);
      }
      part(0,center-band/2,.035,span,.034,.054,drum?gold:ridge);
      part(-span/2,y+height/2,.023,.067,height-.12,.081,timber);
      continue;
    }
    const panes=pitch>.8?3:pitch>.46?2:1;
    const unit=(pitch-.09)/panes;
    for(let j=0;j<bays;j++){
      const u=pitch*(j+.5)-span/2;
      // Recessed shoji with individual panes, a clerestory and deep timber reveals.
      // Keep the same lighting schedule across panes and their transoms.
      const seed=(Math.imul(stamp^Math.imul(face,7919)^j,0x9e3779b1)>>>0)/4294967296;
      const preferred=bays===1?(face+stamp)%3!==0:j===firstLit||(j!==(firstLit+1)%bays&&randomDetail()>.42);
      const paper=papers[(stamp+j+face)%4];
      part(u,mid,-.081,pitch-.012,windowH+.052,.075,ink);
      for(let k=0;k<panes;k++){
        const center=u+unit*(k-(panes-1)/2);
        const screen=preferred&&k===0&&j%3===0;
        const pane={seed,start:k/panes,width:1/panes};
        part(center,mid-.048,-.026,unit-.022,windowH-.123,.03,
          screen?0xd58242:paper,pane);
        part(center,mid+windowH/2-.049,-.022,unit-.022,.077,.034,0xffedb3,{...pane,upper:true});
        if(k)part(center-unit/2,mid,.009,.021,windowH,.046,timber);
      }
      part(u,mid+windowH/2-.101,.018,pitch-.064,.031,.061,timber);
      for(const end of [-1,1])part(u,mid+end*windowH/2,.013,pitch-.018,.043,.168,timber);
      part(u,mid-windowH/2-.019,.072,pitch-.045,.038,.149,preferred?0xcf8a48:ridge);
      part(u-pitch/2,mid,.055,.067,height-.13,.092,paint);
      part(u-pitch/2,top-.165,.096,.15,.083,.154,timber);
      part(u-pitch/2,top-.114,.146,.23,.056,.194,gold);
      // Each activity leaves a different craft in the timber frame.
      if(motif==='garden'&&j%2===0){
        part(u,y+.196,inset*.71,pitch*.9,.126,.19,paint);
        for(let k=-1;k<=1;k++){
          const h=.12+.13*randomDetail();
          part(u+k*pitch*.265,y+.24+h/2,inset*.73,pitch*.25,h,.17,k?0x2a7954:0x83aa54);
          if((j+face+stamp)%3===0)part(u+k*pitch*.265,y+.24+h,inset*.73,.105,.086,.111,0xff9e9a);
        }
      }
      if(pitch<.39)continue;
      if(motif==='orrery'&&(face+j)%3===0){
        const size=Math.min(windowH,pitch)*.81;
        b.rim(x+u*cos+(offset+.09)*s,mid,z-u*s+(offset+.09)*cos,size,size,gold).y=angle;
        part(u,mid,.09,.069,.069,.075,jewel,true);
      }else if(motif==='kiln'&&face%2===0){
        part(u,mid,.065,pitch*.34,windowH+.092,.148,paint);
        for(const sign of [-1,1])part(u,mid+sign*windowH*.39,.15,pitch*.39,.052,.034,gold);
      }else if(motif==='lodge'&&face%2===0&&j%2===0){
        for(const sign of [-1,1]){
          const u0=u+sign*pitch*.24;
          part(u0,top-.166,.18,pitch*.57,.083,.42,tile).z=-sign*.51;
          part(u0,top-.181,.394,pitch*.57,.044,.042,ridge).z=-sign*.51;
        }
      }else if(motif==='junk'&&j%2===0){
        for(let k=-1;k<=1;k++)part(u+k*pitch*.29,top-.24,.136,pitch*.27,.28,.033,k?paint:cream).x=-.22;
      }else if(station==='research'){
        part(u,mid,.071,pitch,.035,.12,timber);
        for(let k=-1;k<=1;k++){
          const h=.077+randomDetail()*.082;
          part(u+k*.096,mid+.02+h/2,.087,.081,h,.055,[ridge,paint,0x369887][k+1]);
        }
      }else if(station==='test'&&j%2===0){
        slant(part(u,mid,.073,.209,.209,.055,tile),Math.PI/4);
        slant(part(u,mid,.109,.133,.133,.036,gold),Math.PI/4);
        part(u,mid,.14,.065,.065,.043,jewel,true);
      }else if(station==='review'){
        for(const sign of [-1,1])part(u+sign*pitch*.31,mid,.056,.042,windowH,.052,ridge);
        part(u,mid-windowH*.26,.089,pitch-.04,.033,.043,gold);
      }else if(station==='dock'){
        const cloth=j%2?paint:ridge;
        for(const sign of [-1,1])part(u+sign*pitch*.211,top-.271,.068,pitch*.39,.24,.048,cloth);
        slant(part(u,top-.272,.099,.096,.094,.025,gold),Math.PI/4);
      }else if(station==='build'){
        for(let k=1;k<=3;k++)part(u+pitch*(k/4-.5),mid,.053,.027,windowH,.027,timber);
      }else if(station==='chat'){
        part(u,mid-.064,.071,pitch-.067,.029,.026,timber);
      }
    }
    if(gallery&&inset>.13){
      const rail=inset+.033;
      part(0,y+.326,rail,span+(drum?rail*.53:rail*2),.044,.059,ridge);
      for(let k=0;k<bays;k++)part(pitch*(k+.5)-span/2,y+.222,rail,.046,.205,.047,paint);
    }
    if(eave){
      const reach=motif==='spire'?.41:motif==='kiln'?.19:.32;
      const lip=drum?reach*.4:reach;
      part(0,top-.066,reach/2,span+lip,.073,reach+.04,tile).x=.29;
      part(0,top-.12,reach,span+lip+.04,.042,.046,gold);
      const count=Math.ceil(span/.32);
      for(let j=0;j<count;j++){
        const u=span*((j+.5)/count-.5);
        part(u,top-.038,reach*.55,.073,.053,reach,ridge).x=.29;
      }
    }
  }
  if(drum)return height;
  for(const a of [-1,1])for(const c of [-1,1]){
    const px=x+a*w/2,pz=z+c*d/2;
    b.tube(px,mid,pz,.15,height-.14,paint);
    b.tube(px,top-.177,pz,.191,.069,gold);
    if(!eave)continue;
    // Upturned ridge ends and suspended festival lights at the corners.
    b.box(px+a*.161,top-.046,pz+c*.186,.41,.083,.135,ridge).z=a*.23;
    b.orb(px+a*.34,top+.009,pz+c*.19,.091,.12,.091,gold);
    if(station==='dock'||station==='chat'||station==='review'){
      const lx=px+a*.20,lz=pz+c*.19;
      b.tube(lx,top-.214,lz,.027,.252,ink);
      b.orb(lx,mid,lz,.215,.296,.215,station==='dock'?0xff6742:glass,true);
      for(const sign of [-1,1])b.tube(lx,mid+sign*.14,lz,.13,.045,tile);
      b.tube(lx,mid-.206,lz,.037,.093,0xe85036);
    }
  }
  return height;
}
export function building(parent,p,existing=p.additions?.length??0){
  const node=group(parent),room=group(node),base=batch(room),roof=group(node,0,2.85,-.48),b=batch(roof);
  const main=p.blocks[0];
  const x=main.x,z=main.z+.48,w=main.w/6.8,d=main.d/4.86;
  room.position.set(x,0,z);room.scale.set(w,1,d);
  const {kind,seed,level}=p,r=random(seed);
  const palette=glazes[(seed>>>16)%glazes.length],accent=palette[3];
  roof.scale.z=.82;
  const tile=palette[0];
  const width=6.45+(p.plan%57)*.01;
  base.box(0,.11,-.48,width,.22,4.86,timber);
  for(let i=0;i<17;i++)base.box((i-8)*width/17,.245,-.48,width/17-.018,.07,4.78,i%3?0xca8050:0xdb9057);
  base.box(0,1.53,-2.77,width,2.6,.18,cream);
  waterside(base,width,p.rear,palette);
  for(const s of [-1,1]){
    base.box(s*(width/2-.12),.64,-.5,.22,.77,4.65,tile);
    for(const z of [-2.7,-.5,1.8]){
      base.box(s*(width/2-.12),1.5,z,.24,2.8,.24,ink);
      base.box(s*(width/2-.12),.42,z,.34,.32,.34,gold);
    }
    lantern(base,s*2.83,2.15,1.85);lamp(room,s*2.83,2.15,2.05,2.25);
    for(let j=0;j<3;j++){
      base.box(s*2.39,.76+j*.61,-2.38,1.36,.09,.48,timber);
      for(let i=0;i<6;i++)base.box(s*2.39+(i-2.5)*.19,1+j*.61,-2.38,.155,.31+r()*.17,.29,[tile,accent,timber,0x469487,gold][i%5]);
    }
  }
  base.box(0,1.62,-2.64,2.8,1.63,.09,ink);
  for(let i=0;i<9;i++)base.box((i-4)*.28,1.62,-2.57,.239,1.44,.06,i%2?light:0xffae5a,true);
  base.box(0,1.62,-2.51,2.8,.085,.09,timber);
  base.box(0,2.69,-2.52,width,.2,.3,timber);
  base.box(0,.14,2.18,3.32,.27,.58,0xaf7450);
  for(let i=0;i<level;i++){
    const x=(i%2?1:-1)*(3.55-Math.floor(i/2)*.62);
    base.tube(x,.32,2.51,.57,.53,0x9c533f);
    for(let j=0;j<7;j++){
      const angle=j*2.4;
      base.orb(x+.19*Math.cos(angle),.6+r()*.31,2.51+.19*Math.sin(angle),.32,.36,.32,j%3?0x35715a:accent);
    }
  }
  for(const s of [-1,1]){
    base.box(s*3.19,1.76,-.53,.14,1.64,4.29,timber);
    for(let i=0;i<6;i++){
      base.box(s*3.19,1.84,-2.27+i*.69,.2,1.07,.57,light,'shoji');
      base.box(s*3.19,1.83,-2.27+i*.69,.22,.07,.59,ink);
    }
  }
  base.box(0,.29,-.54,4.97,.02,3.91,tile);
  for(const s of [-1,1]){
    base.box(s*2.37,.31,-.54,.045,.02,3.69,gold);
    base.box(0,.31,-.54+s*1.82,4.78,.02,.044,gold);
  }
  for(let i=0;i<3;i++)base.hoop(0,.315,-.54,.7+i*.19,accent).x=Math.PI/2;
  const annex=batch(node);
  // Each bay continues down the seawall with a mooring or a trail of ivy.
  for(const [i,bay] of p.rear.bays.entries()){
    const px=(.5-(i+.5)/p.rear.bays.length)*9;
    const length=Math.min(8,p.rear.growth+(bay.weave%3));
    const span=9/p.rear.bays.length;
    annex.box(px,-.082,-3.93,span-.03,.15,.46,0x897a74);
    annex.box(px,-.23,-4.04,.13,.41,.15,timber);
    annex.hoop(px,-.41,-4.17,.31,gold);
    for(const side of [-1,1]){
      if(side<0&&bay.station!=='review')continue;
      for(let j=0;j<length;j++){
        const dx=side*(span*.29+((bay.weave>>j)&1)*.13);
        annex.orb(px+dx,-.1-j*.136,-4.16,.23,.235,.2,j%3?0x28724e:0x8bb959);
      }
    }
  }
  // A parcel that shares its rear wall with a second block has no exterior there.
  for(const [index,block] of p.blocks.slice(1).entries()){
    const {x,z,w,d,floor:h,arcade}=block,back=z-d/2;
    if(p.blocks.some(other=>other!==block&&Math.abs(other.x-x)<.01&&Math.abs(other.z+other.d/2-back)<.01))continue;
    if(arcade){
      annex.box(x,h-.25,back,w,.17,.2,timber);
      lantern(annex,x,h-.63,back);
      continue;
    }
    const panel=p.rear.bays[(index+1)%p.rear.bays.length];
    const panes=panel.lights;
    annex.box(x,h*.52,back,w*.84,h*.57,.085,ink);
    for(let j=0;j<panes;j++){
      const px=x+w*.78*((j+.5)/panes-.5);
      annex.box(px,h*.52,back-.06,w*.78/panes-.068,h*.46,.06,palette[4],'shoji');
    }
    for(const y of [.24,.56,.79])annex.box(x,h*y,back-.12,w*.88,.073,.08,timber);
    annex.box(x,h*.82,back-.12,w*.96,.09,.36,tile).x=-.21;
    for(const side of [-1,1])annex.box(x+side*w*.44,h/2,back,.11,h,.13,timber);
  }
  for(const {x,z,w,d,floor:h,arcade,facets} of p.blocks.slice(1)){
    const front=z+d/2;
    if(arcade){
      for(const s of [-1,1])for(const t of [-1,1]){
        const col=x+s*(w/2-.17),cz=z+t*(d/2-.16);
        annex.box(col,h/2,cz,.18,h,.18,palette[2]);
        annex.box(col,.21,cz,.32,.42,.32,ink);
        annex.box(col,h-.23,cz,.39,.14,.38,gold);
      }
      annex.box(x,.11,z,w,.22,d,timber);
      annex.box(x,h-.24,front,w,.17,.21,timber);
      lantern(annex,x,h-.63,front);
      lamp(node,x,h-.65,front+.18,1.43);
      for(let i=-1;i<=1;i++)annex.box(x+i*.37,.45,z,.33,.43,.51,i?timber:gold);
    }else{
      const rows=Math.ceil(h/.34);
      for(let j=0;j<rows;j++)annex.box(x,(j+.5)*h/rows,z,w-.04,h/rows-.018,d-.04,j%3?palette[2]:tile);
      const panes=2+facets;
      for(let i=0;i<panes;i++){
        const px=x+w*((i+.5)/panes-.5);
        annex.box(px,h*.54,front,w*.71/panes,h*.48,.08,palette[4],'shoji');
        annex.box(px,h*.58,front+.06,w*.85/panes,.065,.06,timber);
      }
      for(const s of [-1,1])annex.tube(x+s*w*.455,h/2,front,.13,h,gold);
    }
    annex.box(x,h-.06,z,w+.16,.15,d+.17,tile);
  }
  annex.finish();
  const ceiling=group(room),lid=batch(ceiling);
  lid.box(0,2.8,-.48,width+.32,.18,5.06,tile);
  for(const s of [-1,1]){
    lid.box(0,2.71,-.48+s*2.53,width+.29,.069,.092,gold);
    for(let i=-7;i<=7;i++)lid.box(i*width/16,2.65,-.48+s*2.48,.17,.17,.32,palette[2]);
  }
  for(let i=0;i<4;i++)lid.orb((i-1.5)*1.48,2.52,1.75,.11,.11,.11,accent,true);
  const crowns=[],lifts=[];
  let chimneyParent=roof;
  for(const [i,block] of p.blocks.entries()){
    const {w:span,d:depth,stack,motif,rise,facets,taper}=block;
    const px=block.x,pz=(block.z+.48)/.82;
    const bottom=block.floor-2.85;
    let dx=0,dz=0,wide=span,deep=depth/.82;
    for(const [row,[sx,sz]] of stack.entries()){
      const u=row/stack.length;
      dx=Math.max(-.43,Math.min(.43,dx+.15*sx));
      dz=Math.max(-.41,Math.min(.41,dz+.14*sz));
      const y=bottom+rise*(row+.5);
      wide=span*(1-taper*u)-.12;
      deep=depth/.82*(1-taper*u*.79)-.09;
      const window=(row+facets)%3===1;
      if(facets===2){
        const r=Math.min(wide,deep)/2;
        b.tube(px+dx,y,pz+dz,2*r,rise-.012,window?palette[4]:palette[2],window?'shoji':false);
        for(let k=0;k<12;k++){
          const a=k*Math.PI/6;
          b.box(px+dx+r*Math.sin(a),y,pz+dz+r*Math.cos(a),.095,rise,.11,timber).y=a;
        }
        if(!window)b.tube(px+dx,y+rise*.42,pz+dz,2*r+.14,.063,gold);
        wide=deep=2*r;
        continue;
      }
      b.box(px+dx,y,pz+dz,wide,rise-.012,deep,tile);
      for(const side of [-1,1]){
        const count=Math.ceil(wide/.52)+row%2;
        for(let j=0;j<count;j++){
          const bx=px+dx+wide*((j+.5)/count-.5);
          const glass=window&&j>0&&j<count-1&&(j+facets)%4!==0;
          b.box(bx,y,pz+dz+side*deep/2,wide/count-.021,rise-.03,.13,glass?palette[4]:palette[2],glass?'shoji':false);
        }
        for(let j=0;j<5;j++)b.box(px+dx+side*wide/2,y,pz+dz+deep*(j-2)/5,.14,rise-.03,deep/5-.02,window?palette[4]:palette[2],window?'shoji':false);
        if(facets===3&&row%3===2){
          b.box(px+dx,y,pz+dz+side*(deep/2+.18),wide+.54,.13,.58,tile).x=side*.31;
          b.box(px+dx,y-.1,pz+dz+side*(deep/2+.45),wide+.57,.059,.08,gold);
        }
      }
    }
    const top=bottom+stack.length*rise;
    let capRoot=roof,trim=b;
    const records=(p.additions||[]).filter(a=>a.wing===i);
    if(records.length){
      let fixed=0,added=0,extension,kit;
      const floors=[],spans=[];
      let below={x:px+dx,z:pz+dz,w:wide,d:deep};
      const origin=below;
      let settled=below;
      capRoot=group(roof);
      trim=batch(capRoot);
      for(const [index,record] of records.entries()){
        const above=storey(block,below,record,index);
        if(p.additions.indexOf(record)<existing){
          corbels(b,below,above,top+fixed,tile);
          fixed+=course(b,record,above,top+fixed,palette);
          settled=above;
        }else{
          if(!kit){
            extension=group(roof,0,top+fixed,0);
            kit=batch(extension);
          }
          floors.push({bottom:added,height:above.height,dx:above.x-below.x,dz:above.z-below.z});
          corbels(kit,below,above,added,tile);
          added+=course(kit,record,above,added,palette);
          kit.checkpoint(floors.length-1);
        }
        below=above;
      }
      capRoot.position.set(settled.x-origin.x,fixed,settled.z-origin.z);
      if(!i)chimneyParent=capRoot;
      if(kit){
        kit.finish(null,spans);
        lifts.push({floors,spans,extension,capRoot,fixed,added,start:capRoot.position.clone(),
          end:new T.Vector3(below.x-origin.x,fixed+added,below.z-origin.z)});
      }
    }
    trim.box(px+dx,top,pz+dz,wide+.21,.14,deep+.21,gold);
    trim.box(px+dx,top+.11,pz+dz,wide+.32,.15,deep+.32,tile);
    for(const side of [-1,1])for(let j=0;j<Math.floor(wide/.4);j++)
      trim.tube(px+dx-wide/2+.24+j*.4,top+.21,pz+dz+side*deep/2,.18,.109,palette[1]);
    if(trim!==b)trim.finish();
    if(block.terrace){
      const garden=random(p.plan+i);
      const level=top+.18;
      for(let j=0;j<7;j++){
        const u=(garden()-.5)*wide,v=(garden()-.5)*deep;
        b.box(px+dx+u,level+.12,pz+dz+v,.41,.25,.45,j%2?0x639447:0x286c57);
        b.orb(px+dx+u,level+.31,pz+dz+v,.19,.19,.16,j%2?light:accent,true);
      }
      woodland(b,px+dx,level,pz+dz-.16,garden,(block.facets+i)%5,Math.min(.91,wide*.39));
      continue;
    }
    const cap=group(capRoot,px+dx,top+.17,pz+dz);
    const width={orrery:6.3,spire:7.6,mill:9,junk:9,gate:9,garden:8.5,lodge:8,kiln:7.7}[motif];
    const sx=(wide+.32)/width;
    cap.scale.set(sx,Math.min(1.07,(.26+sx*.67+block.weight*.018)*block.lift),Math.min(deep*.82/4.35,sx*1.4));
    // Keep the wheel outside the stepped front wall at any tower depth.
    if(motif==='mill')cap.position.z+=deep*.53-2.35*cap.scale.z;
    const parts=batch(cap);
    crowns.push(superstructure(cap,parts,{...p,form:motif,seed:p.seed+i,plan:p.plan+i},palette));
    parts.finish();
  }
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const x=side*(1.05+i*.31);
      lid.box(x,2.53,1.84,.29,.43,.095,i%3?palette[2]:tile);
      lid.box(x,2.33,1.9,.29,.036,.045,gold);
      if(i%3===1)lid.box(x,2.52,1.91,.14,.14,.04,accent,true).z=.785;
    }
  }
  lid.finish();
  // Split silk standards carry a miniature crest under each front eave.
  for(const sign of [-1,1]){
    const x=sign*3.34;
    base.box(x,2.45,2.07,.77,.074,.09,gold);
    base.box(x,1.76,2.07,.58,1.34,.07,palette[1]);
    base.box(x,1.18,2.12,.58,.043,.045,gold);
    base.hoop(x,1.93,2.12,.37,palette[4]);
    base.box(x,1.93,2.14,.15,.15,.056,accent,true).z=Math.PI/4;
    for(let j=-1;j<=1;j++)base.tube(x+j*.18,1.035,2.08,.045,.2,gold);
  }
  b.finish();
  // Project-specific back wall exhibits behind the active desks.
  for(const side of [-1,1]){
    const x=side*1.02;
    base.box(x,.69,-1.96,.98,.77,.65,timber);
    base.box(x,1.12,-1.96,1.06,.11,.76,gold);
    if(kind===0 || kind===4){
      base.orb(x,1.54,-1.96,.39,.39,.39,accent,true);
      base.hoop(x,1.54,-1.96,.83,gold).x=.46;
      base.hoop(x,1.54,-1.96,.73,accent).y=1.16;
    }else if(kind===2){
      for(let i=0;i<3;i++)base.tube(x,1.28+i*.19,-1.96,.72,.17,0xe6a96d);
      base.orb(x,1.8,-1.96,.49,.34,.49,accent);
    }else if(kind===1){
      base.tube(x,1.51,-1.96,.22,.73,ink);
      base.orb(x,1.84,-1.96,.51,.47,.51,gold);
      base.box(x,1.57,-1.96,.73,.1,.13,timber);
    }else{
      for(let i=-2;i<=2;i++){
        const height=.25+r()*.69;
        base.box(x+i*.16,1.18+height/2,-1.96,.12,height,.17,accent,true);
      }
    }
  }
  base.finish();
  const shutters=group(room),doors=batch(shutters);
  for(let i=-6;i<=6;i++){
    doors.box(i*.45,1.45,1.67,.441,2.4,.09,i%2?0x743f3a:0x60333a);
    doors.box(i*.45,1.83,1.73,.34,.69,.04,0xbc7843,true);
    doors.box(i*.45,1.86,1.76,.36,.063,.05,ink);
  }
  for(const y of [.39,1.41,2.25])doors.box(0,y,1.82,5.98,.08,.12,ink);
  doors.finish();
  const sparks=new T.InstancedMesh(ball,luminous,36);
  sparks.frustumCulled=false;
  for(let i=0;i<sparks.count;i++)sparks.setColorAt(i,new T.Color(i%2?accent:light));
  room.add(sparks);
  const chimney=group(chimneyParent,x-2*w,main.stack.length*main.rise+.31,(main.z+.48-d*1.64)/.82),stack=batch(chimney);
  stack.box(0,.27,0,.43,1.14,.46,ink);stack.box(0,.9,0,.59,.18,.61,timber);stack.finish();
  const steam=new T.InstancedMesh(ball,mist,7);
  steam.frustumCulled=false;chimney.add(steam);
  return {node,room,ceiling,roof,crowns,accent,shutters,sparks,steam,lifts,raised:0,courses:p.additions?.length??0};
}
export function workerModel(parent,w,index){
  const node=group(parent),seed=hash(w.id),coat=[0x36acaf,0x8067dd,0xf28148,0xdb4867,0x498bd7,0x64ba85][seed%6];
  const skin=[0xf7c28c,0xb66d48,0xffdcac,0x874632][(seed>>4)&3];
  const hair=[ink,0x7f392e,0x423971,0xefd19a][(seed>>6)&3];
  shadow(node,0,.05,.79,2.1,2.2);
  const body=group(node,0,.018,.65),b=batch(body);
  body.rotation.y=index%2?-.92:.92;
  b.box(0,.26,-.09,.55,.12,.53,timber);
  b.box(0,.49,-.32,.56,.52,.095,timber);
  for(const s of [-1,1])for(const q of [-1,1])b.box(.21*s,.11,-.09+.19*q,.075,.28,.075,ink);
  const torso=group(body,0,.36,0),jacket=batch(torso);
  jacket.box(0,.21,0,.51,.5,.39,coat);
  jacket.box(0,.046,0,.533,.089,.408,ink);
  jacket.box(0,.239,.202,.045,.32,.027,cream);
  for(const side of [-1,1]){
    jacket.box(.087*side,.374,.216,.071,.243,.048,cream).z=-side*.76;
    jacket.box(.149*side,.187,.214,.127,.105,.026,ink);
    jacket.box(.15*side,.22,.239,.121,.02,.031,gold);
    b.box(side*.14,.321,.239,.238,.207,.46,ink);
    b.round(side*.14,.31,.453,.239,.208,.211,ink);
    b.box(side*.14,.187,.447,.194,.26,.185,ink);
    b.box(side*.14,.062,.496,.221,.14,.298,0x502d2d);
    b.box(side*.14,.008,.496,.229,.05,.308,timber);
  }
  jacket.finish();
  const head=group(torso,0,.764,0),face=batch(head);
  portrait(face,0,1.51,skin,hair,seed,seed%3===0,coat);
  if(seed%3===1){
    face.round(0,.351,-.015,.843,.369,.806,coat);
    face.tube(0,.302,0,.845,.069,ink);
    face.round(0,.284,.328,.682,.069,.434,coat);
    face.orb(0,.407,.38,.102,.099,.042,gold);
  }else if(seed%3===2)spectacles(face,0,1.51,seed);
  face.finish();b.finish();
  const arms=[],hands=[],packing=w.station==='dock',reading=['research','review'].includes(w.station);
  const segments=batch(body);
  for(const side of [-1,1]){
    const arm=group(body),palm=group(body),f=batch(palm);
    arms.push(arm);hands.push(palm);
    segments.round(side*.28,.721,.027,.19,.191,.2,coat);
    segments.box(side*.303,.686,.117,.158,.182,.246,coat).x=.65;
    segments.round(side*.322,.642,.19,.166,.17,.167,coat);
    f.round(0,0,0,.142,.106,.144,skin);
    for(let i=-1;i<=1;i++)f.round(i*.039,-.021,.064,.042,.057,.093,skin);
    f.round(-side*.057,.017,.015,.054,.059,.084,skin);
    f.finish();
  }
  segments.finish();
  const elbow=new T.Vector3(),axis=new T.Vector3(0,0,1),direction=new T.Vector3();
  arms.forEach(sleeve=>{
    const cloth=batch(sleeve);
    cloth.box(0,0,.46,.149,.138,.94,coat);
    cloth.box(0,0,.91,.154,.142,.17,cream);
    cloth.finish();
  });
  const desk=group(body,0,0,.67),d=batch(desk);
  d.box(0,.55,0,1.04,.105,.64,timber);
  for(const s of [-1,1])d.box(s*.42,.25,0,.09,.5,.46,ink);
  const tool=group(desk),k=batch(tool);
  if(reading){
    for(const s of [-1,1]){
      k.box(s*.215,.644,0,.415,.065,.48,cream).z=s*.04;
      for(let i=-2;i<=2;i++)k.box(s*.215,.68,i*.076,.27,.005,.019,timber).z=s*.04;
    }
  }else if(w.station==='dock'){
    k.box(0,.76,-.088,.464,.30,.334,0xd39056);
    k.box(0,.76,-.088,.063,.312,.344,cream);
    k.box(0,.76,-.088,.469,.315,.044,ink);
  }else{
    k.box(0,.63,-.16,.6,.055,.21,ink);
    for(let i=-4;i<=4;i++)for(let j=0;j<3;j++)k.box(i*.059,.663,-.223+j*.063,.049,.017,.047,0x63748c);
    k.box(0,.91,.21,.82,.57,.09,ink);k.box(0,.619,.21,.22,.036,.14,ink);
    k.box(0,.91,.156,.71,.46,.025,0x203457);
    for(let i=0;i<5;i++)k.box(-.12+(i%2)*.06,.77+i*.069,.134,.22+(i%3)*.09,.022,.01,w.station==='test'?0x81ffbf:0x61dfff,true);
    k.box(0,.91,.265,.22,.057,.02,coat,true);
  }
  d.finish();k.finish();
  function work(time,waiting=false){
    const phase=time*5+seed%70;
    const lift=progress(Math.sin(phase*.52),-.31,.88);
    torso.rotation.x=.024+.017*Math.sin(phase*.43);
    head.rotation.x=(reading?.29:.1)+.033*Math.sin(phase*.66);
    head.rotation.y=(reading?.23:.11)*Math.sin(phase*.39);
    if(packing)tool.position.set(0,waiting?0:.123*lift,waiting?0:-.06*lift);
    hands.forEach((hand,i)=>{
      const side=i?1:-1,tap=.5+.5*Math.sin(phase*2.6+3.1*i);
      if(packing){
        hand.position.set(side*.302,.76+tool.position.y,.54+tool.position.z);
        hand.rotation.z=-side*Math.PI/2;
      }else if(waiting){
        hand.position.set(side*.32,.682,.45);
      }else if(reading){
        hand.position.set(side*(.23+.046*Math.cos(phase*.43)),.744,.55+.067*Math.sin(phase*.49+i));
      }else{
        hand.position.set(side*(.147+.044*Math.sin(phase*.71+i)),.723+.036*tap,.45+.035*Math.cos(phase*.69+i));
      }
      const sleeve=arms[i];
      elbow.set(side*.322,.642,.19);
      sleeve.position.copy(elbow);
      direction.subVectors(hand.position,elbow);
      sleeve.scale.z=direction.length()-.045;
      sleeve.quaternion.setFromUnitVectors(axis,direction.normalize());
    });
  }
  work(0);
  return {node,body,torso,head,arms,tool,seed,w,work,hands};
}
export function scenery(scene){
  const node=group(scene),b=batch(node),r=random(602);
  const banks=coast(scene,r);
  for(const s of [-1,1]){
    for(let i=0;i<17;i++)b.box(s*9,.35,9.05+i*.32,2.4,.16,.31,i%2?0xb67952:0xa76341);
    for(let i=0;i<4;i++)for(const side of [-1,1]){
      b.tube(s*9+side*1.12,.32,9+i*1.72,.2,1.44,timber);
      if(i===3)lantern(b,s*9+side*1.12,1.27,9+i*1.72);
    }
    for(let i=0;i<5;i++)b.box(s*9,.96-i*.13,8.64+i*.24,2,.2,.29,timber);
  }
  b.finish();
  return banks;
}
