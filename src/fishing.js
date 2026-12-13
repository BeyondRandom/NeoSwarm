import {T,group,batch} from './geometry.js';
import {progress} from './tides.mjs';
const mix=T.MathUtils.lerp;
const tau=2*Math.PI;
function droplets(parent,count){
  const n=new T.InstancedMesh(new T.IcosahedronGeometry(.5),new T.MeshBasicMaterial({color:0xb3edff,transparent:true,opacity:.81,depthWrite:false}),count);
  n.frustumCulled=false;parent.add(n);
  const o=new T.Object3D();
  return (visible,place)=>{
    n.visible=visible;
    if(!visible)return;
    for(let i=0;i<count;i++){
      place(o,i);
      o.updateMatrix();n.setMatrixAt(i,o.matrix);
    }
    n.instanceMatrix.needsUpdate=true;
  };
}

export function sprayRails(boat){
  const b=batch(boat);
  for(const s of [-1,1]){
    for(const z of [-.49,1.93])b.tube(1.16*s,.92,z,.09,.83,0x717e8e);
    b.tube(1.16*s,1.32,.71,.11,2.57,0xadc4c9).x=Math.PI/2;
    for(let i=0;i<4;i++){
      const z=-.31+i*.68;
      b.tube(1.03*s,1.32,z,.081,.32,0xbae4e4).z=Math.PI/2;
      b.tube(.87*s,1.29,z,.117,.13,0xe3a448).z=-s*.54;
    }
  }
  b.finish();
  const spray=droplets(boat,136);
  const mist=droplets(boat,72);
  return (time,p)=>{
    const active=p.squid&&p.t>31&&p.t<48;
    mist(active,(o,i)=>{
      const f=(time*3.5+i*.381)%1;
      o.position.set((i%2?1:-1)*(.32+f*.38),.85+f*(.67-f),-.31+(i%4)*.68+.25*f*Math.cos(i*2.4));
      o.scale.setScalar(.044*(1-f));
    });
    spray(active,(o,i)=>{
      const s=i%2?1:-1,u=(i/17+time*2.35)%1,z=-.31+.68*(Math.floor(i/2)%4);
      o.position.set(s*(.84-.68*u),1.25-.18*u-.41*u*u,z+.046*Math.sin(time*7+i)*u);
      o.scale.set(.047,.09,.043);o.rotation.z=-s*(1.19-.72*u);
    });
  };
}

// Each stroke has a reach, a loaded stroke, and a short recoil as the
// free hand takes up the line. The wet mesh trails the hands slightly.
const beats=[23.35,24.11,24.82,25.75,26.56,27.55,28.34,29.36,30.26];
const taken=[0,.096,.19,.33,.45,.608,.72,.873,1];
export function haulStroke(t,heavy){
  const delay=heavy?.19:.115;
  let draw=0,effort=0,grip=0;
  for(let i=0;i<beats.length-1;i++){
    const u=(t-beats[i])/(beats[i+1]-beats[i]);
    const v=u-delay;
    const slip=heavy?.24:.135;
    draw+=(taken[i+1]-taken[i])*((1+slip)*progress(v,.11,.61)-slip*progress(v,.64,.99));
    const pull=progress(u,.08,.53)-progress(u,.59,1);
    effort+=pull;
    grip+=(i%2?-1:1)*pull;
  }
  return {draw,effort,grip};
}
export function castNet(boat,index,big){
  const rows=11,cols=36,root=group(boat),geometry=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(new Float32Array((rows+1)*cols*3),3);
  const links=[];
  for(let j=1;j<=rows;j++)for(let i=0;i<cols;i++){
    const k=j*cols+i;
    links.push(k,k-cols,k,(j-1)*cols+(i+(j%2?1:-1)+cols)%cols);
    if(j===rows||j===1)links.push(k,j*cols+(i+1)%cols);
  }
  geometry.setIndex(links);geometry.setAttribute('position',xyz);
  const web=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xe2e7c2,transparent:true,opacity:.66,depthWrite:false}));
  web.name='Cast mesh';web.frustumCulled=false;root.add(web);
  const corks=new T.InstancedMesh(new T.IcosahedronGeometry(.5),new T.MeshStandardMaterial(),cols);
  corks.frustumCulled=false;root.add(corks);
  for(let i=0;i<cols;i++)corks.setColorAt(i,new T.Color(i%3?0x5a6973:0xff8845));
  const o=new T.Object3D(),splash=droplets(boat,72);
  const jumpers=Array.from({length:5},(_,i)=>{
    const n=group(boat),b=batch(n);
    b.orb(0,0,0,.53,.18,.15,[0x99eef9,0xff9966,0x519cd7][i%3]);
    b.peak(-.27,0,0,.19,.21,0x36799c).z=-Math.PI/2;
    b.orb(.158,.064,.049,.047,.045,.044,0x162839);
    b.finish();return n;
  });
  const ripples=jumpers.map(()=>droplets(boat,14));
  const anchor=new T.Vector3(),center=new T.Vector3(),hand=new T.Vector3(),eye=new T.Vector3();
  const draining=droplets(boat,42);
  const rigging=new T.BufferGeometry();
  const strands=new T.BufferAttribute(new Float32Array(5*6),3);
  rigging.setAttribute('position',strands);
  const lines=new T.LineSegments(rigging,new T.LineBasicMaterial({color:0xffe5af}));
  lines.frustumCulled=false;lines.name='Purse lines';boat.add(lines);
  return (p,skipper)=>{
    const t=p.t,phase=p.voyage*2.37+index;
    const aim=progress(t,15.8,17.9),flight=progress(t,18,20.3);
    const {draw:travel,effort,grip}=haulStroke(t,p.squid);
    const draw=progress(travel,0,.56),haul=progress(t,29.94,31.5);
    const spread=progress(t,18.15,20.15)*(1-draw),fold=progress(t,31.4,32.6);
    const cast=aim*(1-haul),brace=progress(t,22.75,23.5)*(1-progress(t,30,30.75));
    const far=(big?3.9:3.26)+.28*Math.sin(phase),reach=.31+.5*Math.cos(phase);
    const deck=big?.79:.64;
    const body=skipper.body;
    boat.rotation.z+=effort*(p.squid?.028:.017);
    body.rotation.order='YXZ';
    const swing=progress(t,29.84,31.5);
    body.rotation.y=(-1.54+.16*reach)*cast+.19*grip-.51*swing*(1-progress(t,31.5,32.6));
    body.rotation.x=brace*.18-effort*(p.squid?.42:.35);
    skipper.pose(t,0,.3+cast*(.8+.82*Math.sin(Math.PI*flight))+.83*swing);
    body.rotation.z+=.073*grip;
    body.updateMatrix();
    for(let j=0;j<2;j++){
      const arm=skipper.limbs[j],side=j?1:-1;
      arm.rotation.order='YXZ';
      arm.rotation.y=-side*.59*cast;
      arm.rotation.x+=brace*.12-.46*effort-.39*side*grip-.56*progress(t,29.85,30.33)*(1-swing);
      arm.updateMatrix();
    }
    // Drag in the water first, then lift at the gunwale and swing onto deck.
    const lift=progress(travel,.55,1);
    const approach=travel*.64+draw*.36;
    const rail=big?2.32:1.28;
    const carry=progress(t,30.11,31.45);
    const height=(big?1.77:.775)*lift+.085*effort*draw;
    center.set(mix(mix(body.position.x-.26,-far+(far-rail)*approach,flight),big?0:-.08,carry),
      mix(mix(1.23,.102,flight)+1.56*Math.sin(Math.PI*flight)+height,big?.81:.725,progress(t,30.89,31.52)),
      mix(mix(.26,reach,flight),deck,progress(travel,.36,1))+.055*grip);
    root.visible=t>=15.8&&t<32.6;
    // A floating net stays level even as the vessel rolls beneath the crew.
    const afloat=flight*(1-lift);
    root.rotation.set(-boat.rotation.x*afloat,0,-boat.rotation.z*afloat,'ZXY');
    center.y+=afloat*(-boat.position.y+center.z*boat.rotation.x-center.x*boat.rotation.z);
    root.position.copy(center);
    root.scale.setScalar(Math.max(.001,aim*(1-fold)));
    if(p.squid){
      root.rotation.y=-Math.PI/2*progress(t,25,29.5);
      root.scale.x*=1+draw*(.77+.69*haul);
    }else if(!big){
      root.scale.x*=1-.27*lift;
      root.scale.z*=1-.4*lift;
      root.scale.y*=1-.48*lift;
    }
    if(root.visible){
      for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
        const u=j/rows,a=tau*(i+.5*(j%2))/cols;
        const edge=1+.105*Math.sin(a*3+phase)+.056*Math.cos(a*5-.7*phase)+.036*Math.sin(a*2+t);
        const radius=.17*Math.sin(u*2.5)+spread*(big?2.18:1.81)*u*edge+
          draw*(.59*Math.sin(u*2.45)+.24*u-.42*u**4);
        const y=.16*Math.cos(u*3.14)*(1-spread-draw)+spread*(.043*Math.sin(a*4+t)*u-.047*(1-u))+
          draw*((p.squid?.58:.9)*u*u-.18)+Math.sin(Math.PI*flight)*u*.29*Math.sin(a+t*2);
        const k=j*cols+i;
        xyz.setXYZ(k,radius*Math.cos(a),y+.085*effort*draw*u*u,radius*Math.sin(a));
        if(j===rows){
          o.position.fromBufferAttribute(xyz,k);
          o.scale.setScalar(i%3?.064:.113);o.updateMatrix();corks.setMatrixAt(i,o.matrix);
        }
      }
      xyz.needsUpdate=corks.instanceMatrix.needsUpdate=true;
    }
    anchor.copy(center);
    lines.visible=t>=18&&t<32.6;
    if(lines.visible){
      // Bridle and hand line share the exact moving transforms of rim and palms.
      root.updateMatrix();
      eye.copy(center);
      eye.y+=(draw*(p.squid?.57:.86)+.085*effort)*root.scale.y;
      anchor.copy(eye);
      for(let j=0;j<4;j++){
        hand.fromBufferAttribute(xyz,rows*cols+9*j).applyMatrix4(root.matrix);
        hand.lerp(eye,1-progress(t,22.9,24.1));
        strands.setXYZ(j*2,hand.x,hand.y,hand.z);
        strands.setXYZ(j*2+1,eye.x,eye.y,eye.z);
      }
      for(let j=0;j<2;j++){
        hand.set(0,-.278,.05).applyMatrix4(skipper.limbs[j].matrix).applyMatrix4(body.matrix);
        if(!j)eye.copy(hand);else eye.lerp(hand,.5+.5*grip);
        strands.setXYZ(8+j,hand.x,hand.y,hand.z);
      }
      strands.needsUpdate=true;
    }
    // Water drains through the mesh as it breaks the surface.
    draining(lift>0&&t<30.83,(drop,j)=>{
      const u=(t*2.6+j*.618)%1,a=j*2.4;
      const fall=Math.max(0,center.y-.13);
      const r=(.23+.24*Math.sin(j*3.72))*(1+.17*u);
      drop.position.set(center.x+Math.cos(a)*r-.09*u,fall*(1-u*u),center.z+Math.sin(a)*r);
      const w=.026*(1-u*u)*progress(lift,0,.37)*(1-progress(t,29.8,30.83));
      drop.scale.set(w,w*(1.4+3*u),w);
    });
    const pulse=(t-20.1)/.91;
    splash(pulse>0&&pulse<1,(o,i)=>{
      const a=i*2.4,r=(big?2.15:1.78)+.51*pulse+.12*Math.sin(i*7);
      o.position.set(-far+Math.sin(a)*r,.045+(.24+.17*Math.sin(i))*4*pulse*(1-pulse),reach+r*Math.cos(a));
      o.scale.setScalar(.083*(1-pulse));o.rotation.z=a;
    });
    jumpers.forEach((n,i)=>{
      const a=phase+i*2.4,escape=i===1||i===3;
      const start=20.96+i*1.12+.31*Math.sin(a*3.1);
      const u=(t-start)/(.65+.17*Math.cos(a)+(escape?.33:0));
      const size=(big?1.67:1.37)*(1-.63*progress(start,23.3,26.3));
      const x0=size*Math.cos(a)*.81,z0=size*Math.sin(a)*.88;
      const x1=escape?-2.42-.47*Math.sin(a):-.59*size*Math.sin(a);
      const z1=escape?(i===1?1:-1)*(1.75+.74*Math.cos(a)):.65*size*Math.cos(a);
      n.visible=!p.squid&&u>=0&&u<1;
      if(n.visible){
        const arc=4*u*(1-u),h=(escape?1.02:.58)+.21*Math.sin(a);
        n.position.set(center.x+mix(x0,x1,u),center.y+.04+h*arc,center.z+mix(z0,z1,u));
        n.rotation.set(.38*arc*Math.sin(16*u+a),Math.atan2(z0-z1,x1-x0)+.15*arc*Math.sin(19*u),
          Math.atan2(h*4*(1-2*u),Math.hypot(x1-x0,z1-z0)),'YXZ');
      }
      const f=(u-1)*1.84;
      ripples[i](!p.squid&&f>=0&&f<1,(drop,j)=>{
        drop.position.set(center.x+x1+Math.cos(j*2.4)*f*.51,.06+.34*4*f*(1-f),center.z+z1+Math.sin(j*2.4)*f*.51);
        drop.scale.setScalar(.094*(1-f));
      });
    });
    return {center,anchor,grasp:eye};
  };
}




