import {orca} from './whales.js';
import {intensity} from './sky.js';
import {beacon,lighthouse} from './beacon.js';
import {T,batch,group,lamp} from './geometry.js';
import {random} from './village.mjs';
import {progress,route} from './tides.mjs';

function particles(parent,count,color){
  const m=new T.InstancedMesh(new T.DodecahedronGeometry(.5),new T.MeshBasicMaterial({color,transparent:true,opacity:.65,depthWrite:false}),count);
  parent.add(m);m.frustumCulled=false;
  const o=new T.Object3D();
  return (j,x,y,z,w,h,d,yaw=0)=>{
    o.rotation.y=yaw;
    o.position.set(x,y,z);o.scale.set(w,h,d);o.updateMatrix();
    m.setMatrixAt(j,o.matrix);if(!j)m.instanceMatrix.needsUpdate=true;
  };
}
function dolphin(parent){
  const body=group(parent),b=batch(body);
  const top=0x5289a1;
  b.orb(0,0,0,.81,.71,2.15,top);
  b.orb(0,-.134,.19,.77,.54,1.81,0xb9d4d6);
  b.orb(0,-.06,.87,.285,.18,.89,top);
  b.peak(0,.38,-.25,.33,.51,top).x=-.5;
  for(const s of [-1,1]){
    b.orb(s*.315,.024,.62,.066,.074,.076,0x192438);
    b.orb(s*.49,-.14,.12,.54,.103,.29,top).y=s*.52;
  }
  b.finish();
  const tail=group(body,0,0,-.73),f=batch(tail);
  f.orb(0,0,-.31,.38,.31,1,top);
  for(const s of [-1,1])f.orb(s*.26,0,-.84,.75,.09,.34,top).y=s*.42;
  f.finish();body.scale.setScalar(.68);
  return {body,tail};
}
export function shoal(boat,index,big){
  // Surface silhouettes stay just over the opaque ocean shader.
  const fish=group(boat.parent),draw=particles(fish,32,0x55a6ad);
  const tails=particles(fish,32,0x4899af);
  const school=Array.from({length:32},()=>({}));
  function stock(voyage){
    const r=random((voyage+11)*78331+index*5689);
    for(const f of school)Object.assign(f,{
      phase:r()*6.28,speed:.66+r()*.67,offset:r()*2-1,depth:r()*2-1,
      size:.71+r()*.56,arrival:13+r()*2.3,alarm:18.65+r()*1.32
    });
  }
  let lastVoyage;
  // Three loose shoals converge from different bearings. The outer fish bolt
  // first, with separate departure headings and a staggered dive.
  function swim(out,f,lane,t,phase){
    const u=t-13,turn=lane*2.1+phase;
    const sweep=u*.69+turn,beat=u*f.speed+f.phase;
    const flee=progress(t,f.alarm,f.alarm+1.97);
    const width=1-progress(t,15,19)*.56;
    const bearing=turn+.76*f.offset;
    out.x=width*(1.36*Math.sin(sweep)+.91*f.offset)+.32*Math.sin(beat*1.63)
      +flee*(2.46*Math.cos(bearing)-.76);
    out.z=width*(2.67*Math.cos(sweep*.79+turn)+1.23*f.depth)+.46*Math.cos(beat)
      +flee*3.52*Math.sin(bearing);
    // Compress the boat side smoothly instead of stacking fish on a hard edge.
    if(out.x>.8)out.x=.8+.62*Math.tanh((out.x-.8)/.62);
  }
  const here={},next={};
  const dolphins=[dolphin(boat),dolphin(boat)];
  return (p,time)=>{
    const t=p.t;
    fish.visible=t>13&&t<22;
    if(fish.visible){
      const spot=route(time-t+21,index);
      fish.position.set(spot.x,0,spot.z);
      fish.rotation.y=spot.yaw;
      if(lastVoyage!==p.voyage){stock(p.voyage);lastVoyage=p.voyage;}
      const phase=p.voyage*2.37+index;
      for(let j=0;j<school.length;j++){
        const f=school[j];
        swim(here,f,j%3,t,phase);
        swim(next,f,j%3,t+.03,phase);
        const yaw=Math.atan2(next.x-here.x,next.z-here.z);
        const dx=-(big?3.9:3.26)-.28*Math.sin(phase)+here.x,dz=.31+.5*Math.cos(phase)+here.z;
        const size=f.size*progress(t,f.arrival,f.arrival+.92)*(1-progress(t,f.alarm+.82,f.alarm+2));
        const beat=.45*Math.sin(14*t*f.speed+f.phase);
        draw(j,dx,.036,dz,.113*size,.026,.35*size,yaw+.16*beat);
        tails(j,dx-.19*size*Math.sin(yaw+beat*.4),.036,dz-.19*size*Math.cos(yaw+beat*.4),.095*size,.02,.114*size,yaw+beat);
      }
    }
    dolphins.forEach(({body,tail},j)=>{
      body.visible=(p.voyage+index)%3===0&&t>5&&t<14;
      if(!body.visible)return;
      const u=t-5-j*.51,a=u*3.18;
      body.position.set((j?1:-1)*(1.73+.23*Math.sin(u*2)),.59*Math.sin(a)-1.6*(1-progress(t,5,6)+progress(t,13,14)),(big?3.7:2.57)+.44*Math.cos(a));
      body.rotation.x=-.57*Math.cos(a);
      tail.rotation.x=.48*Math.sin(a);
    });
  };
}
export function seascape(world){
  const island=group(world,beacon.x,0,beacon.z),b=batch(island);
  for(let i=0;i<11;i++)b.orb(1.18*Math.sin(i*2.4),.1,1.18*Math.cos(i*2.4),1.67,1.31+.49*Math.sin(i),1.69,0x49526a);
  for(let j=0;j<6;j++)b.tube(0,.94+.61*j,0,2.16-j*.18,.62,j%2?0xffecd1:0xbe3a31);
  b.tube(0,4.41,0,1.82,.19,0x202b42);
  b.tube(0,4.95,0,1.05,.95,0xffdb84,true);
  for(let j=0;j<8;j++)b.tube(.71*Math.sin(j*.785),4.96,.71*Math.cos(j*.785),.066,1.14,0x253550);
  b.peak(0,5.8,0,2.09,.89,0x263d50);
  b.finish();lamp(island,0,5,0,4);
  const sweep=lighthouse(island);
  const swim=orca(world);
  return (time,day,storm)=>{sweep(time,day);swim(time,storm);};
}
export function weather(scene){
  const next=random(718),seeds=Float32Array.from({length:15600},()=>next());
  const rain=new T.BufferGeometry(),points=new T.BufferAttribute(new Float32Array(5200*6),3);
  rain.setAttribute('position',points);
  const drops=new T.LineSegments(rain,new T.LineBasicMaterial({transparent:true,depthWrite:false,fog:false,color:0xc3e5ff}));
  drops.frustumCulled=false;scene.add(drops);
  const fog=new T.Fog(0x758ba0,151,201);
  return (time,center,width,day,mirror=false,strength=intensity(time),distance=160,mist=0,air)=>{
    scene.fog=strength+mist>.001?fog:null;
    fog.near=Math.max(.1,distance-9-14*mist);
    fog.far=fog.near+38/Math.max(.01,strength,1.37*mist);
    if(air)fog.color.copy(air);else fog.color.set(day>.6?0x9ebbc3:0x364564);
    drops.visible=!mirror&&strength>0;
    if(!drops.visible)return;
    drops.material.opacity=.44*strength;
    const span=Math.max(16,width*2.8);
    const count=Math.floor(5200*strength);
    rain.setDrawRange(0,count*2);
    const tilt=.06+.53*strength+.13*Math.sin(time*1.54)*strength;
    for(let j=0;j<count;j++){
      const y=12-(time*17+seeds[3*j]*12)%12;
      const x=center.x+span*(seeds[j*3+1]-.5)+(y-6)*tilt,z=center.z+span*(seeds[j*3+2]-.5);
      points.setXYZ(j*2,x,y,z);points.setXYZ(j*2+1,x+tilt*(.16+.29*strength),y+.16+.29*strength,z);
    }
    points.needsUpdate=true;
  };
}
export function thunder(world){
  const bolt=group(world);
  const segments=new T.InstancedMesh(new T.CylinderGeometry(.5,.5,1,5),new T.MeshBasicMaterial({
    color:0xe5f4ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }),224);
  segments.frustumCulled=false;bolt.add(segments);
  const halo=new T.InstancedMesh(segments.geometry,segments.material.clone(),224);
  halo.material.color.set(0x7faaff);
  halo.frustumCulled=false;bolt.add(halo);
  const flare=new T.PointLight(0x9dbfff,0,23,1.6);
  // Keep the light count stable. Toggling a point light's visibility
  // forces shader variants to compile at the first lightning strike.
  world.add(flare);
  const rod=new T.Object3D(),up=new T.Vector3(0,1,0),dir=new T.Vector3();
  let at=-1,id=0;
  function strike(center,width){
    const next=random(137+id++*711);
    // Pick a patch of open sea, never the project buildings.
    const near=center.z>16;
    const x=near?center.x+(next()-.5)*width:next()>.5?3:-3;
    const z=near?center.z+1:15+next()*3;
    bolt.position.set(x,0,z);
    flare.position.set(x,3,z);
    let count=0;
    function segment(a,b,r){
      rod.position.lerpVectors(a,b,.5);
      rod.scale.set(r,a.distanceTo(b)+r*.56,r);
      rod.quaternion.setFromUnitVectors(up,dir.subVectors(b,a).normalize());
      rod.updateMatrix();segments.setMatrixAt(count,rod.matrix);
      rod.scale.x*=5;rod.scale.z*=5;rod.updateMatrix();halo.setMatrixAt(count++,rod.matrix);
    }
    let a=new T.Vector3();
    const lean=next()-.5;
    for(let j=0;j<76;j++){
      const b=a.clone().add(new T.Vector3((next()-.5)*1.41+lean*.52,.69,(next()-.5)*.98));
      segment(a,b,.078+next()*.065);
      if(j%5===3){
        let p=b;const s=next()>.5?1:-1;
        for(let k=0;k<9;k++){
          const q=p.clone().add(new T.Vector3(s*next()*.71,-next()*.51,next()-.5));
          if(q.y<=0)break;
          segment(p,q,.061*(1-k/10));p=q;
        }
      }
      a=b;
    }
    halo.count=segments.count=count;halo.instanceMatrix.needsUpdate=segments.instanceMatrix.needsUpdate=true;
  }
  return (t,intensity,reduced,center,width)=>{
    bolt.visible=false;flare.intensity=0;
    if(reduced||intensity<.82){bolt.userData.at=null;at=-1;return 0;}
    if(at<0)at=t+1.35;
    if(t>=at&&t-at<1&&bolt.userData.at!==at){
      strike(center,width);bolt.userData.at=at;
    }
    const age=t-at;
    if(age>=1){at=t+5.6+3.6*(1+Math.sin(id*42));return 0;}
    if(age<0)return 0;
    const flash=Math.exp(-5.7*age)*(1-progress(age,.8,1));
    bolt.visible=true;segments.material.opacity=1-progress(age,.08,.47);
    halo.material.opacity=.22*segments.material.opacity;
    flare.intensity=260*flash;
    return flash;
  };
}
