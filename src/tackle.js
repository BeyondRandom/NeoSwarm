import {T,group,batch} from './geometry.js';
import {shoreCast} from './shoreCast.mjs';
import {progress} from './tides.mjs';

const mix=T.MathUtils.lerp,pi=Math.PI,brass=0xffb436,navy=0x24283c;
function part(parent,x,y,z,build){
  const node=group(parent,x,y,z),b=batch(node);
  build(b);b.finish();return node;
}

function keepNet(body){
  const bag=part(body,.397,.418,-.154,b=>{
    b.hoop(0,0,0,.335,brass).x=pi/2;
    b.hoop(0,-.31,0,.218,0xa27145).x=pi/2;
    b.tube(0,-.316,0,.211,.023,0x744631);
    b.box(-.151,-.035,.077,.151,.17,.036,0x865033);
    b.orb(-.12,.017,.1,.052,.05,.045,brass);
  });
  // Interlaced strands taper from the hoop to the foot of the bag.
  const points=[];
  for(const side of [-1,1])for(let j=0;j<10;j++){
    for(let k=0;k<6;k++)for(const step of [k,k+1]){
      const f=step/6,a=pi*(j/5+side*f*.52),r=.166-.058*f;
      points.push(r*Math.cos(a),-.31*f,r*Math.sin(a));
    }
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.Float32BufferAttribute(points,3));
  bag.add(new T.LineSegments(mesh,new T.LineBasicMaterial({color:0xf6d59a,transparent:true,opacity:.72})));
  return bag;
}

function minnow(parent,color){
  const fish=part(parent,0,0,0,b=>{
    b.round(0,-.121,0,.113,.256,.08,color);
    b.round(.019,-.122,0,.084,.231,.078,0xd8f4ef);
    for(const s of [-1,1]){
      b.orb(.012,-.067,s*.037,.023,.024,.019,navy);
      b.box(-.006,-.145,s*.045,.04,.063,.016,color).z=.5;
      b.orb(s*.026,-.261,0,.045,.09,.027,color).z=s*.63;
    }
  });
  fish.name='Rod catch';
  fish.visible=false;
  return fish;
}

export function tackle(body,gear,limbs,index,range){
  let shaft=gear;
  const joints=[];
  for(let i=0;i<4;i++){
    shaft=part(shaft,0,i?.65:0,0,b=>{
      b.tube(0,.325,0,.058-i*.01,.673,i%2?navy:0xd08a50);
      if(i===3)b.orb(0,.66,0,.065,.075,.065,0xd33832,true);
    });
    joints.push(shaft);
  }
  part(gear,0,0,0,b=>{
    b.tube(0,-.057,0,.065,.227,0x985038);
    b.tube(-.054,.07,0,.132,.069,brass).z=pi/2;
    b.tube(-.094,.07,0,.092,.024,navy).z=pi/2;
  });
  const crank=part(gear,-.11,.07,0,b=>{
    b.box(0,.034,0,.018,.084,.026,brass);
    b.tube(-.026,.074,0,.032,.066,0x854724).z=pi/2;
  });
  const bag=keepNet(body);
  bag.name='Hip net';
  crank.name='Reel crank';
  const fish=[0x1489ab,0xf77844,0x4eaa8c].map(color=>minnow(body,color));
  const bob=part(body,0,0,0,b=>{
    b.orb(0,.038,0,.116,.121,.116,0xffe9b9);
    b.tube(0,.123,0,.056,.12,0xd33832,true);
  });
  const wire=new T.BufferGeometry().setFromPoints(Array.from({length:14},()=>new T.Vector3()));
  const line=new T.Line(wire,new T.LineBasicMaterial({color:0xe6f9ee,transparent:true,opacity:.8}));
  line.frustumCulled=false;body.add(line);
  const ripple=new T.Mesh(new T.RingGeometry(.94,1,32),new T.MeshBasicMaterial({
    color:0xb9f5ff,transparent:true,depthWrite:false}));
  ripple.rotation.x=-pi/2;body.add(ripple);
  const hand=new T.Vector3(),tip=new T.Vector3(),hook=new T.Vector3(),slot=new T.Vector3();
  const raised=new T.Vector3(.54,.95,.79),tempRotation=new T.Quaternion();
  const down=new T.Vector3(0,-.278,.05).normalize(),arm=limbs[0];
  let started,held=0,landed=-1;
  function update(time,phase,remaining,rest,back,stride,trip){
    line.visible=bob.visible=ripple.visible=false;
    arm.scale.setScalar(1);
    for(const joint of joints)joint.rotation.x=0;
    if(phase===0){held=0;landed=-1;started=undefined;}
    bag.position.set(.397,.418,-.154);
    bag.rotation.z=0;
    bag.rotation.x=.14*stride*(1-rest);
    for(let j=0;j<fish.length;j++){
      const f=fish[j];
      f.visible=j<held;
      if(f.visible){
        f.position.set((j-1)*.075,-.006,j===1?.045:-.025).applyEuler(bag.rotation).add(bag.position);
        f.rotation.copy(bag.rotation);f.rotation.z=(1-j)*.14;
      }
    }
    if(rest<1||back){started=undefined;landed=-1;return;}
    started??=time;
    const state=shoreCast(time-started,remaining,index,trip,held);
    if(!state)return;
    const {round,t,caught,strike,pull,wind,tug,lift,swing,drop,reset,cast,release}=state;
    const keeping=caught||landed===round;
    const tension=keeping?pull:0;
    const work=progress(t,.04,.45)-reset;
    const turn=keeping?swing-reset:0;
    // Draw the grip in to the centerline so the other hand reaches the crank.
    limbs[1].rotation.z=mix(.23,-.48,work-turn);
    limbs[1].rotation.x+=.14*tension*tug-.18*lift*(1-reset);
    gear.position.set(0,-.278,.05).applyEuler(limbs[1].rotation).add(limbs[1].position);
    gear.rotation.x=.36+.67*(cast-lift)+.11*strike+.09*tension*tug+.04*Math.sin(time*2)*(cast-lift)+.09*lift*(1-reset);
    gear.rotation.z=-.42*turn;
    for(let j=1;j<4;j++)joints[j].rotation.x=(.023*j)*(.6*strike+tension*(1+.45*tug));
    crank.rotation.x=wind*12*pi;
    hand.set(-.045,.074,0).applyEuler(crank.rotation).add(crank.position)
      .applyEuler(gear.rotation).add(gear.position).sub(arm.position);
    const grip=progress(t,1.5,2.25)-progress(t,11.95,12.4);
    const reach=hand.length();
    arm.quaternion.slerp(tempRotation.setFromUnitVectors(down,hand.normalize()),grip);
    arm.scale.y=mix(1,reach/.2825,grip);
    if(cast<=0||release>=1)return;
    line.visible=bob.visible=true;
    tip.set(0,.66,0);
    for(let j=3;j>=0;j--)tip.applyEuler(joints[j].rotation).add(joints[j].position);
    tip.applyEuler(gear.rotation).add(gear.position);
    const water=-body.position.y;
    const fight=keeping?tug:0;
    const gap=range-1.48*wind;
    const surface=water+.026*Math.sin(time*4)-.16*strike+.065*fight;
    hook.set(.12+.18*fight,surface,gap+.18*fight);
    hook.lerp(raised,lift);
    hook.y+=.43*Math.sin(pi*lift);
    const target=landed===round?held-1:held;
    slot.set(bag.position.x+(target-1)*.075,bag.position.y-.006,bag.position.z+(target===1?.045:-.025));
    hook.lerp(slot,swing);
    hook.y+=swing*(1-drop)*.37;
    hook.x+=.28*Math.sin(pi*swing)+.112*swing*(1-drop);
    if(!keeping)hook.lerp(tip,lift);
    hook.lerp(tip,1-cast);
    hook.y+=1.23*Math.sin(pi*cast);
    const hooked=keeping&&wind>0&&drop<1;
    if(hooked){
      const f=fish[held];
      f.visible=true;f.position.copy(hook);
      const kick=(1-swing)*Math.sin(t*26);
      f.rotation.set(.82*(1-lift)+.42*kick,.35*Math.cos(t*13),.37*kick+(1-target)*.14*swing);
    }
    if(keeping&&drop>=1&&landed!==round){held++;landed=round;}
    bob.position.copy(hook).lerp(tip,.088*lift+release*(1-.088*lift));
    bob.scale.setScalar(Math.min(1,cast*6)*(1-release));
    const v=wire.attributes.position;
    for(let j=0;j<=12;j++){
      const f=j/12;
      v.setXYZ(j,mix(tip.x,bob.position.x,f),mix(tip.y,bob.position.y,f)-.52*f*(1-f)*(1-wind),mix(tip.z,bob.position.z,f));
    }
    v.setXYZ(13,release>0?bob.position.x:hook.x,release>0?bob.position.y:hook.y,release>0?bob.position.z:hook.z);
    v.needsUpdate=true;
    const ring=(t*1.6)%1;
    ripple.visible=cast===1&&lift<.16;
    ripple.position.set(hook.x,water+.022,hook.z);
    ripple.scale.setScalar((.07+.28*ring)*(1+tension));
    ripple.material.opacity=(1-ring)*(.36+.5*tension);
  }
  update.load=()=>held;
  update.unload=()=>{held=0;};
  // Move the net around the belt, lift it over the counter and tip it.
  // The individual fish remain the same objects throughout the sale.
  update.deliver=(age,hand)=>{
    const forward=progress(age,0,.68)-progress(age,2.55,3.23);
    const up=progress(age,.68,1.6)-progress(age,2,2.55);
    const pour=progress(age,1.46,1.86)-progress(age,1.88,2.37);
    bag.position.set(.397-.492*forward,.418+.62*up,
      -.154+.356*forward+.29*progress(up,.65,1)+.113*Math.sin(pi*forward));
    bag.position.x+=.21*Math.sin(pi*forward)-.19*up;
    bag.rotation.z=-1.85*pour;
    hand.set(-.05,-.091,0).applyEuler(bag.rotation).add(bag.position);
    for(let j=0;j<held;j++){
      const f=fish[j],slide=progress(age,1.53+j*.08,2.22+j*.08);
      f.visible=age<3.52+j*.87;
      f.position.set((j-1)*.075,-.006,j===1?.045:-.025).applyEuler(bag.rotation).add(bag.position);
      f.position.lerp(slot.set(.21-j*.177,.677,.75-.099*j),slide);
      f.position.y+=.107*Math.sin(pi*slide);
      f.rotation.z=mix(bag.rotation.z,-pi/2,slide);
      f.rotation.x=0;
    }
  };
  return update;
}
