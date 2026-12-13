import {T,group} from './geometry.js';
import {random} from './village.mjs';
import {encounter,whalePose} from './encounters.mjs';

const tau=2*Math.PI;
function model(parent){
  const body=group(parent);
  function material(color,vertexColors=false){
    const mat=new T.MeshStandardMaterial({color,vertexColors,roughness:.41});
    // The mirror pass inverts the world. Only reflect the exposed part.
    mat.onBeforeCompile=s=>{
      s.vertexShader='varying float seaHeight;\n'+s.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n seaHeight=(modelMatrix*vec4(transformed,1.)).y*sign(determinant(mat3(modelMatrix)));');
      s.fragmentShader='varying float seaHeight;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\n if(seaHeight<0.) discard;');
    };
    return mat;
  }
  const ink=material(0x142338),cream=material(0xfff5dc),eye=material(0x030913);
  const sphere=new T.SphereGeometry(1,16,10);
  function mesh(root,g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m);root.add(o);o.position.set(x,y,z);return o;
  }
  // Nose, melon, shoulders and taper into the fluke hinge.
  const stations=[[2.63,.025,.04,-.14],[2.56,.32,.19,-.115],[2.4,.52,.37,-.06],
    [2.17,.63,.55,0],[1.78,.725,.68,.025],[1.28,.79,.75,.03],[.68,.83,.79,.03],
    [0,.79,.775,.02],[-.61,.68,.68,0],[-1.16,.51,.55,-.03],[-1.75,.34,.4,-.06],
    [-2.28,.215,.265,-.08],[-2.69,.145,.135,-.08],[-2.82,.03,.035,-.08]];
  const pos=[],colors=[],indices=[],steps=32;
  stations.forEach(([z,w,h,mid],i)=>{
    for(let j=0;j<steps;j++){
      const a=tau*j/steps,k=i*steps+j,l=i*steps+(j+1)%steps;
      pos.push(w*Math.sin(a),mid+h*Math.cos(a),z);
      const underside=Math.cos(a)<(z>2?-.18:z< -1.7?-.86:-.59);
      const saddle=Math.max(0,1-Math.abs(z+.84-.59*Math.cos(a))/.66)
        *Math.max(0,Math.min(1,2.2*(Math.cos(a)-.26)));
      const color=new T.Color(underside?0xfff7e4:0x132137).lerp(new T.Color(0x7093a2),saddle);
      colors.push(color.r,color.g,color.b);
      if(i)indices.push(k-steps,l-steps,k,k,l-steps,l);
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  mesh(body,g,material(0xffffff,true));
  function blade(root,outline,thickness){
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
    const geo=new T.ExtrudeGeometry(shape,{depth:thickness,bevelSize:.035,bevelThickness:.034,bevelSegments:2});
    geo.translate(0,0,-thickness/2);
    return mesh(root,geo,ink);
  }
  const dorsal=blade(body,[[-.47,.58],[-.28,1.17],[.02,1.66],[.22,1.84],[.28,1.81],[.2,1.44],[.22,1.1],[.38,.8],[.78,.52]],.105);
  dorsal.rotation.y=Math.PI/2;
  const tail=group(body,0,-.08,-2.49),paddles=[];
  for(const s of [-1,1]){
    const patch=mesh(body,sphere,cream,s*.731,.13,1.49);
    patch.scale.set(.066,.156,.368);patch.rotation.set(-.28,-s*.16,0);
    mesh(body,sphere,eye,s*.678,-.077,1.93).scale.set(.067,.084,.087);
    mesh(body,sphere,cream,s*.737,-.049,1.956).scale.setScalar(.02);
    const fin=group(body,s*.61,-.29,.96);
    blade(fin,[[0,0],[.35,.02],[.89,.35],[1.17,.75],[1.17,.95],[.99,1.09],[.73,1.04],[.32,.71],[0,.52]].map(([x,y])=>[x*s,y]),.09).rotation.x=-Math.PI/2;
    paddles.push(fin);
    blade(tail,[[0,0],[.41,.04],[.9,.19],[1.27,.52],[1.39,.82],[1.05,.71],[.38,.66],[.14,.72],[0,.59]].map(([x,y])=>[x*s,y]),.065).rotation.x=-Math.PI/2;
  }
  return {body,tail,paddles,dorsal};
}

// Water follows its own trajectory after the animal has moved on.
function plume(parent,r){
  const node=group(parent),count=240;node.visible=false;
  const drops=new T.InstancedMesh(new T.DodecahedronGeometry(.5),
    new T.MeshBasicMaterial({color:0xe3fbff,transparent:true,opacity:.83,depthWrite:false}),count);
  drops.frustumCulled=false;node.add(drops);
  const rings=Array.from({length:3},()=>{
    const ring=new T.Mesh(new T.RingGeometry(.965,1,64),new T.MeshBasicMaterial({
      color:0xb2eef2,transparent:true,depthWrite:false}));
    ring.rotation.x=-Math.PI/2;node.add(ring);return ring;
  });
  const o=new T.Object3D(),seeds=Array.from({length:count},()=>[r()*tau,r(),r(),r()]);
  return (age,point,power,mist=false)=>{
    node.visible=age>=0&&age<3.6;
    if(!node.visible)return;
    node.position.set(point.x,mist?.56*power:0,point.z);
    node.rotation.y=point.yaw;
    rings.forEach((ring,i)=>{
      const u=(age-i*.24)/3;
      ring.visible=!mist&&u>0&&u<1;
      if(!ring.visible)return;
      const radius=.45+power*5*Math.sqrt(u);
      ring.position.y=.025+i*.006;
      ring.scale.set(radius,radius*1.16,1);
      ring.material.opacity=.62*(1-u)**2;
    });
    drops.visible=age<2.2;
    if(!drops.visible)return;
    let n=0;
    for(const [a,b,c,d] of seeds){
      const t=age-b*(mist?.63:.25);
      const foam=!mist&&b<.4;
      const speed=power*(2+5*c)*(.86+.14*Math.sin(a*5));
      const y=t*(speed-4.9*t);
      if(t<0||(foam?t>=1.8:y<=0))continue;
      const radius=foam?power*(.35+Math.sqrt(t)*(1+2*c)):mist?t*d:.37+power*t*(1+3*d);
      const size=foam?.48*power*(1-t/1.8): (mist?.09:.19)*power*(.4+b)*Math.min(1,y*5);
      o.position.set(radius*Math.sin(a),foam?.036:y,radius*Math.cos(a)+t*.62);
      o.scale.set(size,size*(1+Math.abs(speed-9.8*t)*.24),size);
      if(foam)o.scale.y=size*.24;
      o.rotation.set(foam?0:.39,a,0,'YXZ');
      o.updateMatrix();drops.setMatrixAt(n++,o.matrix);
    }
    drops.count=n;drops.instanceMatrix.needsUpdate=true;
  };
}

function swimmer(world,r){
  const pod=group(world),{body,tail,paddles,dorsal}=model(pod);
  body.position.y=-4;
  const launch=plume(pod,r),impact=plume(pod,r);
  let p,takeoff,landing,entry,exit;
  return (time,plan)=>{
    pod.visible=!!plan&&time>=plan.start&&time<plan.start+plan.duration+3.6;
    if(!pod.visible)return;
    if(plan!==p){
      p=plan;
      dorsal.scale.y=p.calf?.76:1;
      const crossing=p.jump?.5*Math.sqrt(p.height/(4+p.height)):0;
      entry=p.jump?.5-crossing:.42;
      exit=p.jump?.5+crossing-(p.kind==='leap'?.066:.024):.73;
      takeoff=whalePose(p,entry);landing=whalePose(p,exit);
      // Contact is ahead of the center of mass on a nose-first dive.
      const lead=p.scale*(p.kind==='leap'?1.55:p.kind==='flop'?.35:p.kind==='spy'?0:-1.85);
      landing.x+=lead*Math.sin(landing.yaw);
      landing.z+=lead*Math.cos(landing.yaw);
      if(p.kind==='cruise'){
        takeoff.x+=1.46*p.scale*Math.sin(takeoff.yaw)*Math.cos(takeoff.pitch);
        takeoff.z+=1.46*p.scale*Math.cos(takeoff.yaw)*Math.cos(takeoff.pitch);
      }
      body.scale.setScalar(p.scale);
    }
    const t=time-p.start,u=t/p.duration;
    body.visible=u<=1;
    if(body.visible){
      const pose=whalePose(p,u);
      body.position.set(pose.x,pose.y,pose.z);
      body.rotation.set(-pose.pitch,pose.yaw,pose.roll,'YXZ');
      tail.rotation.x=.49*Math.sin(t*p.beat*2)-.25*pose.pitch;
      const sweep=.51+.22*Math.sin(t*p.beat);
      paddles[0].rotation.z=sweep+.17*pose.roll;
      paddles[1].rotation.z=-sweep+.17*pose.roll;
    }
    launch(t-entry*p.duration,takeoff,p.scale*(p.jump?.78:p.kind==='spy'?.35:1),!p.jump&&p.kind==='cruise');
    impact(t-exit*p.duration,landing,p.jump?p.scale*(p.kind==='flop'?1.32:1.1):.4*p.scale);
  };
}

export function orca(world){
  const r=random(Math.floor(Math.random()*4294967296));
  const swimmers=Array.from({length:3},()=>swimmer(world,r));
  // Prime the underwater materials once before the first sighting.
  let primed=false,p,next=4+4*r();
  return (time,storm)=>{
    if(!primed){primed=true;return;}
    if(time>=next){
      const plan=encounter(time,r,p);
      if(!plan)next=time+3;
      else{
        p=plan;
        let end=p.start+p.duration;
        for(const member of p.family??[])end=Math.max(end,member.start+member.duration);
        next=end+13+22*r()+storm*12;
      }
    }
    swimmers[0](time,p);
    swimmers[1](time,p?.family?.[0]);
    swimmers[2](time,p?.family?.[1]);
  };
}
