import {T,group,batch} from './geometry.js';
import {flock,perches,capHeight} from './flock.mjs';

const {sin,cos,PI}=Math;
const white=0xf9fbff,slate=0x283347,amber=0xffae21;

const feathers=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const bubbleMaterial=new T.MeshBasicMaterial({color:0xbbeef8});
const bubbleGeometry=new T.IcosahedronGeometry(.5,0);
const ringGeometry=new T.RingGeometry(.95,1,48);
// Continuous airfoil rings. Both surfaces share the same leading and
// trailing edges, wrist and dark tips even at full extension.
function wing(parent,side){
  const geo=new T.BufferGeometry(),faces=[],colors=[];
  const rings=[
    [0,.23,.12,.055],[.15,.19,.17,.054],[.36,.12,.185,.046],
    [.52,.13,.132,.034],[.68,.16,.039,.027],[.79,.19,-.05,.019],[.91,.211,-.201,.005]
  ];
  const xyz=new T.BufferAttribute(new Float32Array(rings.length*12),3);
  xyz.setUsage(T.DynamicDrawUsage);
  for(let j=0;j<rings.length;j++){
    const c=new T.Color(j>=5?slate:j===4?white:0xd8e4ef);
    for(let k=0;k<4;k++){
      colors.push(c.r,c.g,c.b);
      const a=j*4+k,b=j*4+(k+1)%4;
      if(j)faces.push(a-4,b-4,a,b-4,b,a);
    }
  }
  const end=rings.length*4-4;
  faces.push(0,1,2,0,2,3,end,end+1,end+2,end,end+2,end+3);
  geo.setAttribute('position',xyz);
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(faces);
  geo.boundingSphere=new T.Sphere(new T.Vector3(),1.3);
  parent.add(new T.Mesh(geo,feathers));
  return (phase,beat,open)=>{
    const angle=.18+.57*beat*sin(phase);
    const wrist=angle-.34+.36*beat*sin(phase-1.05);
    for(let j=0;j<rings.length;j++){
      const [span,back,front,thick]=rings[j],u=span/.91;
      const a=Math.min(.36,span),b=span-a;
      const x=.045+a*cos(angle)+b*cos(wrist);
      const y=.032+a*sin(angle)+b*sin(wrist);
      const tuck=.062+.05*sin(PI*u);
      const h=(.035+.025*sin(PI*u))*(1-open)+y*open;
      const width=(1-open)*.093*(1-u);
      const z=(.131-.55*u)*(1-open);
      const lateral=side*(tuck*(1-open)+x*open);
      const leading=z+front*open+width,trailing=z-back*open-width;
      const depth=thick*(1.4-.4*open);
      xyz.setXYZ(j*4,lateral,h,trailing);
      xyz.setXYZ(j*4+1,lateral+side*width*.45,h+depth,(leading+trailing)/2);
      xyz.setXYZ(j*4+2,lateral,h,leading);
      xyz.setXYZ(j*4+3,lateral,h-depth*.63,(leading+trailing)/2);
    }
    xyz.needsUpdate=true;
  };
}

function gull(world,i){
  const bird=group(world),body=batch(bird),head=group(bird,0,.064,.202),face=batch(head);
  bird.name='Harbor gull '+(i+1);
  bird.scale.setScalar(1.05+.07*(i%3));
  body.round(0,0,0,.24,.215,.56,0xfffdf2);
  body.round(0,.018,-.26,.29,.052,.335,0xe4eaf0);
  face.round(0,.02,.052,.209,.204,.237,white);
  face.peak(0,.015,.212,.083,.193,amber).x=PI/2;
  face.round(0,-.003,.293,.043,.043,.043,0xeb701a);
  const feet=group(bird),legs=batch(feet);
  for(const side of [-1,1]){
    face.round(.087*side,.039,.102,.037,.038,.037,slate);
    legs.tube(side*.056,-.118,0,.023,.105,amber);
    legs.round(side*.056,-.16,.032,.075,.026,.116,amber);
  }
  legs.finish();face.finish();body.finish();
  const wings=[wing(bird,-1),wing(bird,1)];
  const fish=group(head,0,-.017,.25),f=batch(fish);
  f.round(0,0,0,.34,.103,.085,0x87d9dc);
  f.round(0,.027,0,.307,.069,.077,0x347395);
  for(const side of [-1,1]){
    f.round(.119,.016,.037*side,.021,.021,.021,slate);
    f.box(-.182,.033*side,0,.098,.047,.027,0x418399).z=-side*.53;
  }
  f.finish();
  const spray=new T.InstancedMesh(bubbleGeometry,bubbleMaterial,22);
  spray.frustumCulled=false;world.add(spray);
  const drop=new T.Object3D();
  const rings=Array.from({length:4},()=>{
    const ring=new T.Mesh(ringGeometry,new T.MeshBasicMaterial({color:0xd3fbff,transparent:true,depthWrite:false,side:T.DoubleSide}));
    ring.rotation.x=-PI/2;world.add(ring);return ring;
  });
  return (t,p)=>{
    const phase=t*(6.2+i*.26)+i*2+p.flutter*2;
    const beat=Math.max(p.flutter,1-p.cruise,T.MathUtils.smoothstep(sin(.93*t+i*2.47),-.38,.68))*p.open;
    bird.position.set(p.x,p.y-.036*beat*p.cruise*sin(phase),p.z);
    bird.rotation.set(p.pitch,p.yaw,p.bank,'YXZ');
    bird.visible=p.y>-.29;
    feet.visible=p.open<.65&&p.surface<.1;
    head.rotation.x=.32*p.snatch-.97*p.swallow+.15*sin(phase*.56)*(1-p.open);
    head.rotation.y=-.78*p.guard+.46*sin(.86*t+i)*(1-p.open);
    fish.visible=p.catchSize>0;
    fish.scale.setScalar(p.catchSize);
    fish.position.z=.25-.16*p.swallow;
    fish.rotation.z=.28*sin(t*22)+p.swallow*1.4;
    for(const update of wings)update(phase,beat,p.open);
    rings.forEach((ring,j)=>{
      const age=p.scatter>=0?p.scatter-j*.52:p.splash-j*1.34;
      ring.visible=age>=0&&age<2.57;
      if(!ring.visible)return;
      const u=age/(p.scatter>=0?.93:2.57);
      if(u>=1){ring.visible=false;return;}
      ring.position.set(p.x,.024,p.z-.51*age);
      ring.scale.setScalar(.19+u*(j===0?2.1:1.35));
      ring.material.opacity=.67*(1-u)**2;
    });
    spray.visible=p.scatter>=0||(p.splash>=0&&p.splash<6.27);
    if(!spray.visible)return;
    let count=0;
    for(let j=0;j<22;j++){
      const bubble=p.bubbles>=0&&p.bubbles<1.36&&j<10;
      const breach=p.bubbles>=1.41;
      const age=p.scatter>=0?p.scatter:bubble?p.bubbles:p.splash>5.2?p.splash-5.2:breach?p.bubbles-1.41:p.splash;
      const u=(age-.016*j)/(bubble?.98:.62);
      if(u<0||u>=1)continue;
      const r=.11+(.41+.22*sin(j*34))*u,a=j*2.4;
      const h=bubble?.045+.04*sin(PI*u):(.32+.19*sin(j*7))*4*u*(1-u);
      drop.position.set(p.x+cos(a)*r,h,p.z+sin(a)*r-.21*u);
      drop.scale.setScalar((bubble?.104:.072)*sin(u*PI));
      drop.updateMatrix();spray.setMatrixAt(count++,drop.matrix);
    }
    spray.count=count;spray.instanceMatrix.needsUpdate=true;
  };
}

export function gulls(world){
  const posts=batch(world),step=flock();
  const birds=perches.map(([x,z],i)=>{
    const h=capHeight(i);
    posts.tube(x,(h+1)/2,z,.21,h-1,0x824737);
    posts.tube(x,h-.15,z,.225,.094,0xe2ae72);
    posts.tube(x,h-.035,z,.32,.07,slate);
    return gull(world,i);
  });
  posts.finish();
  return (t,dt,day,storm,reduced)=>birds.forEach((paint,i)=>paint(t,step(i,t,dt,day,storm,reduced)));
}
