import {sailingPermit} from './marineWeather.mjs';
import {tackle} from './tackle.js';
import {ferryRoute,sampanRoute,seamanship} from './navigation.mjs';
import {portrait,kimono,blossom,dyes,spectacles,strawHat} from './people.js';
import {passHeight,edgeTile} from './shores.js';
import {random,hash} from './village.mjs';
import {trailHeight,trailX,excursion,boarding,ferryClock,sailing} from './trails.mjs';
import {seascape,shoal} from './maritime.js';
import {T,group,batch,lantern,lamp} from './geometry.js';
import {castNet,sprayRails} from './fishing.js';
import {wakeTrail} from './wake.js';
import {trip,progress,route,trawler} from './tides.mjs';

const wood=0x985038,cedar=0xd08a50,navy=0x24283c,ivory=0xffe9b9,red=0xd33832,brass=0xffb436;
const coats=[0x28798c,0xf28c35,0x956dd2,0xea5871,0x67b18b,0x424b89];
const mix=T.MathUtils.lerp;
function model(parent,fn,x=0,y=0,z=0){
  const n=group(parent,x,y,z),b=batch(n);fn(b);b.finish();return n;
}
function local(parent,id,job,marketHands=false){
  const silk=job==='kimono',walking=silk||job==='angler'||job==='guide'||job==='hiker';
  const traits=random(hash(job+'/'+id));
  const hair=silk?[0x281a28,0x452337,0x231f31][id%3]:[navy,0x56282d,0x954738,0x382536,0x703828][Math.floor(traits()*5)];
  const skin=[0xffc694,0xbb7255,0xe19968][id%3],coat=coats[id%6];
  const [cloth,obi,print]=dyes(id);
  const body=model(parent,b=>{
    portrait(b,.806,.975,skin,hair,id,silk,print);
    if(silk){kimono(b,cloth,obi,print);return;}
    b.box(0,.41,0,.38,.41,.28,coat);
    b.box(0,.302,0,.39,.063,.29,navy);
    b.box(0,.307,.15,.076,.045,.026,brass);
    for(const s of [-1,1])b.box(.064*s,.548,.154,.043,.172,.035,ivory).z=-s*.79;
    for(let j=0;j<3;j++)b.box(0,.383+j*.052,.146,.024,.023,.019,brass);
    if(job==='sailor'){
      b.round(0,1.05,-.012,.617,.217,.596,ivory);
      b.tube(0,.989,0,.554,.065,navy);
      b.round(0,.957,.216,.465,.05,.32,navy);
      b.orb(0,.99,.277,.052,.06,.02,brass);
    }else if(job==='vendor'){
      b.tube(0,.964,0,.558,.078,ivory);
      b.round(.24,.957,-.121,.112,.106,.14,red);
      for(const s of [-1,1]){
        b.box(.25+s*.041,.9,-.166,.065,.149,.06,red).z=s*.47;
        b.box(s*.09,.533,.164,.034,.152,.021,ivory).z=s*.25;
      }
      b.box(0,.388,.173,.281,.257,.028,ivory);
      b.box(0,.36,.193,.16,.078,.015,0xc67c48);
      b.box(0,.39,.203,.164,.014,.009,red);
    }else if(job==='guide'||job==='hiker'){
      const band=job==='guide'?red:coats[(id+3)%6];
      b.box(0,.47,-.19,.34,.39,.196,band);
      b.box(0,.627,-.244,.396,.091,.144,ivory);
      for(const side of [-1,1])b.box(.13*side,.63,-.244,.034,.102,.154,wood);
      const brim=job==='guide'||traits()>.42;
      if(brim)b.tube(0,.987,0,id%2?.725:.652,.038,band);
      else b.round(0,.971,.226,.46,.053,.348,band);
      if(traits()>.53)b.round(0,.78,-.279,.225,.228,.23,hair);
      if(traits()>.42)spectacles(b,.806,.975,id);
      b.box(0,.438,-.296,.24,.146,.052,0x734435);
      b.box(0,.49,-.315,.242,.057,.042,wood);
      b.box(0,.466,-.34,.049,.044,.017,brass);
      b.tube(-.19,.416,-.231,.092,.228,0x81cace);
      b.tube(-.19,.4,-.231,.099,.056,wood);
      b.tube(-.19,.543,-.231,.074,.032,ivory);
      b.round(0,1.035,-.012,.535,.24,.537,job==='guide'?ivory:band);
      b.tube(0,1.021,0,.557,.045,job==='guide'?red:navy);
      b.orb(0,1.023,.28,.041,.041,.016,brass);
      b.box(0,.43,.151,.037,.25,.018,ivory);
      for(const s of [-1,1]){
        b.box(.14*s,.5,.142,.048,.25,.045,band);
        if(id%3===0)b.round(.182*s,.79,-.131,.159,.369,.212,hair);
      }
    }else{
      strawHat(b,.998,1,coat);
      if(job!=='guest')b.box(0,.5,-.19,.3,.33,.17,wood);
    }
  });
  body.name=job+' '+id;
  const limbs=[-1,1].map(s=>model(body,b=>{
    const sleeve=silk?cloth:coat;
    b.round(0,-.019,0,.177,.163,.193,sleeve);
    b.box(0,-.117,0,.153,.223,.171,sleeve);
    b.box(0,-.224,.017,.159,.045,.181,silk?obi:ivory);
    if(!marketHands)b.round(0,-.278,.05,.137,.139,.144,skin);
    if(silk){
      b.box(0,-.189,-.065,.163,.379,.179,cloth);
      b.box(0,-.373,-.066,.168,.032,.184,print);
      blossom(b,0,-.309,.028,print);
    }
  },s*.229,.57,0));
  if(marketHands)for(const arm of limbs){
    const palm=model(arm,b=>b.round(0,0,0,.137,.139,.144,skin),0,-.278,.05);
    palm.name='Palm';
  }
  // Market actors bend above their planted feet. The arms keep their
  // original shoulder coordinates inside the hip pivot.
  let waist;
  if(marketHands){
    const upper=[...body.children];
    waist=group(body,0,.25,0);
    waist.name='Waist';
    group(waist,0,-.25,0).add(...upper);
  }
  const feet=[-1,1].map(s=>model(body,b=>{
    if(silk){
      b.box(0,-.128,0,.126,.155,.101,ivory);
      b.box(0,-.189,.031,.152,.067,.213,ivory);
      b.box(0,-.188,.095,.16,.07,.046,obi);
      b.box(0,-.23,.031,.166,.04,.229,wood);
    }else if(walking){
      b.box(0,-.092,0,.16,.186,.165,navy);
      b.box(0,-.191,.038,.174,.094,.236,0x502d29);
      b.box(0,-.228,.038,.177,.033,.241,0xc39260);
    }else{
      b.box(0,-.091,0,.156,.187,.154,navy);
      b.box(0,-.198,.036,.174,.102,.226,0x482939);
      b.box(0,-.229,.036,.18,.035,.232,0x875235);
    }
  },s*.103,.25,0));
  // Remember dye channels only. Change textiles while the ferry is out at sea.
  const panels=[];
  if(silk)body.traverse(mesh=>{
    if(!mesh.instanceColor)return;
    const colors=dyes(id).map(c=>new T.Color(c));
    const value=new T.Color();
    for(let i=0;i<mesh.count;i++){
      mesh.getColorAt(i,value);
      const channel=colors.findIndex(c=>c.getHex()===value.getHex());
      if(channel>=0)panels.push({mesh,i,channel});
    }
  });
  let last;
  function wardrobe(voyage){
    if(!silk||last===voyage)return;
    last=voyage;
    const palette=dyes(id+voyage).map(c=>new T.Color(c));
    body.userData.silk=palette[0].getHex();
    for(const {mesh,i,channel} of panels){
      mesh.setColorAt(i,palette[channel]);mesh.instanceColor.needsUpdate=true;
    }
  }
  return {body,limbs,feet,waist,wardrobe,pose(t,walk=0,reach=0){
    const swing=Math.sin(t*8+id);
    for(let j=0;j<2;j++){
      const phase=(j?1:-1)*swing*walk;
      if(walking){
        // Keep the stance boot flat and lift the trailing boot through the passing phase.
        const stride=(j?1:-1)*Math.cos(t*8+id);
        feet[j].position.z=-(silk?.077:.17)*phase;
        feet[j].position.y=.25+Math.max(0,-stride)*walk*(silk?.026:.082);
      }else feet[j].rotation.x=.57*phase;
      limbs[j].rotation.x=-.16-(silk?.26:.54)*phase-reach;
    }
    body.rotation.z=.023*Math.sin(t*2+id)+swing*.044*walk;
  }};
}
const hullFoam=new T.MeshBasicMaterial({color:0xbdeeff});
function hull(parent,length,width,color,height=1){
  const boat=model(parent,b=>{
    const half=length/2;
    // Individual strakes run into a swept stem and a much squarer transom.
    for(let j=0;j<5;j++){
      const w=width*(.79+.055*j),y=.013+j*.108;
      const paint=[navy,wood,color,color,ivory][j];
      b.box(0,y,0,w,.111,length,paint);
      for(const s of [-1,1]){
        const run=s>0?width*.37:.33;
        for(let k=0;k<6;k++){
          const u=(k+.5)/6;
          b.box(0,y+u*u*(s>0?.19:.05),s*(half+run*u),w*(1-u*u*(s>0?.97:.33)),.13,run/6+.005,paint);
        }
      }
    }
    for(let k=0;k<9;k++)b.box((k-4)*width/9,.498,0,width/9-.008,.074,length,k%3?cedar:0xba7142);
    for(const s of [-1,1]){
      b.box(s*width*.49,.555,0,.085,.15,length,wood);
      b.box(s*width*.49,.64,0,.102,.034,length,brass);
      for(const z of [-.39,.32]){
        b.tube(s*width*.514,.38,z*length,.14,.38,navy);
        b.tube(s*width*.514,.42,z*length,.15,.06,ivory);
        b.tube(s*width*.46,.68,z*length,.09,.17,navy);
      }
      b.orb(s*width*.47,.74,half-.16,.105,.125,.105,s>0?0x44ffbe:red,true);
    }
    b.box(0,.59,half+width*.23,.097,.27,width*.33,wood).x=-.34;
  });
  const trail=wakeTrail(parent,length,width);
  const foam=new T.InstancedMesh(new T.DodecahedronGeometry(.5),hullFoam,44);
  boat.add(foam);foam.frustumCulled=false;
  const drop=new T.Object3D();
  function wake(time,path,day,storm){
    trail(time,path,day);
    const {speed,sign,roll,pitch,heave}=seamanship(path,time,height,storm);
    boat.position.y+=heave;
    boat.rotation.x+=pitch;
    boat.rotation.z+=roll;
    foam.visible=speed>.03;
    if(!foam.visible)return;
    for(let j=0;j<44;j++){
      const u=(time*(1.22+.32*Math.sin(j))+j*.618)%1;
      drop.position.set((j%2?1:-1)*(width*.48+speed*u*(.32+.24*Math.sin(j*7))),.12+speed*u*(1-u)*(1.1+.63*Math.cos(j)),sign*(length*.49-u*1.81));
      drop.scale.setScalar(speed*(1-u)*(.13+.06*Math.cos(j*3)));
      drop.updateMatrix();foam.setMatrixAt(j,drop.matrix);
    }
    foam.instanceMatrix.needsUpdate=true;
  }
  return {boat,wake};
}
function lineBetween(parent,size,color){
  const rod=model(parent,b=>b.tube(0,0,0,size,1,color)),up=new T.Vector3(0,1,0),delta=new T.Vector3();
  return (a,b)=>{
    rod.position.lerpVectors(a,b,.5);
    rod.scale.y=delta.subVectors(b,a).length();
    rod.quaternion.setFromUnitVectors(up,delta.normalize());
  };
}
function rig(boat,i,big){
  const z=big?-1.25:0;
  model(boat,b=>{
    for(const s of [-1,1]){
      for(let j=0;j<3;j++)b.box(s*.63,1.02,z-1.3+j*.46,.05,.39,.05,wood);
      b.box(.31*s,1.02,z-.34,.043,.4,.04,navy);
      b.box(s*.57,1.48,z-.61,.21,.2,.31,navy);
      b.orb(s*.57,1.48,z-.43,.18,.18,.08,0xffef98,true);
      if(big){
        b.box(s*.84,.71,-2.26,.36,.35,.78,0x82bace);
        b.box(s*.84,.91,-2.26,.39,.063,.81,ivory);
        b.tube(s*.88,1.26,-2.55,.17,.85,navy);
        b.tube(s*.88,1.62,-2.55,.19,.09,red);
      }
    }
    // Net drum, winch and an inset hatch keep the central working deck clear.
    if(big){
      b.box(0,.55,.78,1.16,.026,2.97,0x633e38);
      for(let k=-5;k<=5;k++)b.box(0,.57,.78+k*.264,1.09,.036,.24,0x995333);
      for(const edge of [-1,1])b.box(.54*edge,.61,.78,.04,.036,2.96,brass);
    }
    const reel=big?2.38:1.23;
    for(const s of [-1,1]){
      b.tube(s*.27,.76,reel,.49,.055,navy).z=Math.PI/2;
      b.box(s*.27,.65,reel,.06,.25,.26,wood);
    }
    for(let j=-3;j<=3;j++)b.tube(j*.075,.76,reel,.38,.067,j%2?0xb58950:0xe8bc77).z=Math.PI/2;
    b.tube(big?.58:.3,.76,z+.39,.08,.46,wood);
    for(let j=0;j<3;j++)b.hoop(.01,.56+j*.042,big?-2.68:-1.46,.37-j*.026,ivory).x=Math.PI/2;
    
    b.box(0,1.58,z-.98,.052,.51,.06,navy);
    b.orb(0,1.87,z-.98,.12,.12,.12,0xffdb73,true);
  });
  const wheel=model(boat,b=>{
    b.hoop(0,0,0,.36,brass);
    for(let k=0;k<3;k++)b.box(0,0,0,.422,.024,.028,wood).z=k*Math.PI/3;
    b.orb(0,0,0,.086,.086,.086,brass);
  },big?.53:.3,1.02,z+.39);
  const steer=t=>wheel.rotation.z=.58*Math.sin(t*1.74)*(1-progress(t,15,17)+progress(t,32,33)-progress(t,46,47));
  if(!big)return (_,p)=>steer(p.t);
  const mate=local(boat,i+2,'vendor');
  const post=new T.Vector3(-.97,1.69,-1.09);
  model(boat,b=>{
    b.tube(post.x,1.08,post.z,.22,1.12,navy);
    b.orb(post.x,post.y,post.z,.37,.37,.37,brass);
  });
  const arm=lineBetween(boat,.16,brass),boom=lineBetween(boat,.125,navy),wire=lineBetween(boat,.025,ivory);
  const ram=lineBetween(boat,.07,ivory),base=post.clone();base.y-=.52;
  const joint=new T.Vector3(),tip=new T.Vector3(),hook=new T.Vector3();
  return (time,p,center)=>{
    steer(p.t);
    const t=p.t,deploy=progress(t,18,23)-progress(t,31.6,36);
    const pull=progress(t,27.2,31.5);
    // Work the starboard side of the hatch, clear of the helm even
    // when the skipper steps back from the net.
    mate.body.position.set(.89-.18*deploy,.54,-.25+deploy*.71);
    mate.body.rotation.y=-1.58*deploy;
    mate.pose(time,4*deploy*(1-deploy),deploy*(1.11+.21*Math.sin(7*time)));
    joint.set(-.96-deploy*(1-pull)*1.23,2.69+.48*deploy,-.82+.73*deploy);
    tip.set(mix(-.97,center.x,deploy),2.17+.6*deploy+.5*Math.sin(Math.PI*pull),mix(.07,center.z,deploy));
    hook.copy(center).lerp(tip,1-deploy);hook.y-=.17*(1-deploy);
    arm(post,joint);ram(base,joint);boom(joint,tip);wire(tip,hook);
  };
}
function seafood(parent,squid){
  const n=model(parent,b=>{
    if(squid){
      b.orb(.28,0,0,1.17,.53,.64,0xd44c88);
      b.peak(.88,0,0,.47,.56,0xf982a8).z=-Math.PI/2;
      for(const s of [-1,1]){
        b.box(.68,0,s*.27,.53,.075,.24,0xf982a8).y=s*.52;
        b.orb(-.14,.099,s*.265,.19,.2,.13,ivory);
        b.orb(-.16,.109,s*.326,.095,.114,.061,navy);
      }
    }
  });
  const swimmers=squid?[]:[-1,0,1].map(j=>model(n,b=>{
    b.orb(.04,0,0,.89,.26,.26,j===0?0xf77947:0x83ccdb);
    b.box(-.45,0,0,.24,.18,.14,0x3691ae).z=.72;
    b.orb(.32,.08,.061,.065,.064,.06,navy);
  },0,.06,j*.29));
  const arms=[];
  if(squid)for(let j=0;j<8;j++){
    const a=j*Math.PI/4;
    arms.push(model(n,b=>{
      for(let k=0;k<5;k++)b.orb(-.1-k*.176,.05*Math.sin(k+a),Math.sin(a)*k*.077,.25,.106-k*.009,.115,0xf375a0);
    },-.23,.12*Math.cos(a),.115*Math.sin(a)));
  }
  return {n,arms,swimmers};
}
function market(world,x,i,orders){
  const accent=[red,0x177c88,0x466ab3,0xa83b63][i];
  const stall=model(world,b=>{
    for(const s of [-1,1]){
      b.box(s*1.39,1.19,-.63,.12,2.36,.13,wood);
      b.box(s*1.23,.51,.57,.16,1,.16,wood);
      lantern(b,s*1.29,1.93,.35);
      for(let j=0;j<3;j++)b.box(s*1.47,.66+j*.28,-.34,.48,.24,.55,cedar);
    }
    for(let j=-4;j<=4;j++){
      const c=j%2?accent:ivory;
      b.box(j*.36,2.5,-.83,.354,.103,1.28,c).x=.2;
      b.box(j*.36,2.24,-.204,.352,.27,.092,c);
    }
    b.box(0,.68,.64,2.46,.52,.70,wood);
    b.box(0,.953,.67,2.76,.14,.82,cedar);
    b.box(0,1.035,.65,1.74,.024,.72,ivory);
    for(let j=-3;j<=3;j++)b.box(j*.33,.68,1.003,.22,.35,.05,accent);
  },x,0,12.04);
  stall.name='Fish stall '+i;
  lamp(stall,-1.29,1.95,.43,1.6);
  model(stall,b=>b.box(0,.51,-.12,1.76,.18,.68,wood));
  const vendor=local(stall,i+1,'vendor',true),buyer=local(stall,i+2,'visitor',true);
  vendor.body.position.set(0,.6,.03);
  const cuts=Array.from({length:5},(_,j)=>model(stall,b=>{
    b.box(0,.055,0,.157,.11,.324,0xff885c);
    b.box(0,.115,0,.034,.009,.30,ivory);
  },(j-2)*.182,1.047,.51));
  const cleaver=model(stall,b=>{
    b.box(0,0,.023,.053,.05,.22,wood);
    b.box(0,-.037,.21,.032,.146,.19,0x91adbd);
    b.box(0,-.116,.21,.028,.016,.19,ivory);
  });
  cleaver.name='Market knife';
  const parcel=model(stall,b=>{
    b.box(0,0,0,.34,.182,.226,ivory);
    b.box(0,0,0,.047,.189,.233,red);
    b.box(0,0,0,.344,.193,.036,red);
    for(const side of [-1,1])b.rim(side*.036,.116,0,.082,.037,red).z=side*.38;
  });
  parcel.name='Wrapped order';
  const tray=model(stall,b=>{
    b.box(0,.016,0,.27,.032,.25,navy);
    for(const s of [-1,1])b.box(s*.126,.034,0,.018,.035,.25,brass);
    b.box(0,.015,-.196,.058,.027,.18,wood);
    b.box(0,.029,-.277,.12,.049,.05,brass);
  },-.938,1.047,.92);
  tray.name='Payment tray';
  const till=model(stall,b=>{
    b.box(0,.023,0,.26,.046,.30,navy);
    for(const side of [-1,1]){
      b.box(side*.117,.105,0,.025,.152,.30,wood);
      b.box(0,.105,side*.137,.21,.152,.025,cedar);
    }
    b.box(0,.126,.156,.061,.06,.018,brass);
  },-1.219,1.023,.437);
  till.name='Coin box';
  const lid=model(till,b=>{
    b.box(.129,.014,0,.258,.028,.302,red);
    b.box(.129,.033,0,.07,.013,.073,brass).y=Math.PI/4;
  },-.129,.182,0);
  lid.name='Cashbox lid';
  const coins=model(stall,b=>{
    for(let k=0;k<3;k++)b.tube(0,.025*k,0,.101,.024,brass);
  });
  coins.name='Payment';
  // Solve each grip in local shoulder space. Scale along the sleeve only,
  // keeping the palm's forward offset and the wrist on the same target.
  const grip=new T.Vector3(),rest=new T.Vector3(),down=new T.Vector3();
  function reach(person,j,target,u){
    const arm=person.limbs[j];
    arm.rotation.y=arm.rotation.z=0;arm.scale.y=1;
    const palm=arm.children.at(-1);
    palm.scale.y=1;
    if(!u)return;
    rest.set(0,-.278,.05).applyQuaternion(arm.quaternion);
    grip.copy(target);
    const angle=person.waist.rotation.x,y=grip.y-.25,z=grip.z;
    grip.y=.25+y*Math.cos(angle)+z*Math.sin(angle);
    grip.z=z*Math.cos(angle)-y*Math.sin(angle);
    grip.sub(arm.position).lerp(rest,1-u);
    // Lift the wrist first so it crosses the lip above the worktop.
    grip.y+=.222*Math.sin(Math.PI*u);
    const length=Math.sqrt(Math.max(.001,grip.lengthSq()-.05*.05));
    arm.scale.y=length/.278;
    palm.scale.y=1/arm.scale.y;
    arm.quaternion.setFromUnitVectors(down.set(0,-length,.05).normalize(),grip.normalize());
  }
  const inverse=new T.Quaternion(),target=new T.Vector3(),payment=new T.Vector3(),packet=new T.Vector3();
  function buyCatch({age,fishPole,arm}){
    const count=fishPole.load();
    const gesture=(a,b,c,d)=>progress(age,a,b)-progress(age,c,d);
    const work=gesture(2.68,3.07,3.12+.87*count,3.48+.87*count);
    const beat=Math.max(0,(age-3.1)/.87),j=Math.min(count-1,Math.floor(beat));
    const slide=Math.min(count-1,j+progress(beat-j,.82,1));
    const strike=progress(beat-j,.15,.48)-progress(beat-j,.51,.88);
    const pay=gesture(6.06,6.67,7,7.58);
    const pocket=progress(age,7.02,7.81);
    const bow=gesture(7.87,8.25,8.39,8.95);
    vendor.waist.rotation.x=.24*bow+.21*pay;
    vendor.body.position.x=(-.31+.177*slide)*work;
    cleaver.visible=work>0;
    cleaver.scale.setScalar(work);
    cleaver.position.set(vendor.body.position.x+.229,1.177+.176*(1-strike),.42+.099*slide);
    for(let k=0;k<count;k++){
      const cut=cuts[k],size=gesture(3.52+k*.87,3.66+k*.87,7.9,8.92);
      cut.visible=size>0;
      cut.position.set(-.08+.177*k,1.047,.63+.099*k);
      cut.scale.set(.83,.66*size,.49*size);
    }
    coins.visible=age>6.04&&age<7.82;
    coins.position.set(.19,1.101+.073*pay,.28+.72*pay);
    coins.scale.setScalar(progress(age,6.04,6.2)*(1-pocket));
    for(let k=0;k<2;k++){
      target.set(k?.229:-.229,1.132,.317);
      if(k)target.lerp(cleaver.position,work).lerp(packet.set(.19,1.172,.81),pay);
      reach(vendor,k,target.sub(vendor.body.position),1);
    }
    fishPole.deliver(age,target);
    const take=gesture(.4,.73,2.5,2.87);
    const accept=gesture(6.32,6.94,7.77,8.08);
    if(!take&&!accept)return;
    if(accept){
      target.set(-.19,.68,.38).lerp(packet.set(-.24,.33,.1),pocket);
      if(pocket>0)coins.position.set(-target.x,.43+target.y,1.38-target.z);
    }
    rest.set(0,-.278,.05).applyQuaternion(arm.quaternion);
    grip.copy(target).sub(arm.position).lerp(rest,1-take-accept);
    const length=Math.sqrt(Math.max(.001,grip.lengthSq()-.05*.05));
    arm.scale.y=length/.278;
    arm.quaternion.setFromUnitVectors(down.set(0,-length,.05).normalize(),grip.normalize());
  }
  return t=>{
    const chop=progress(t,55,56)-progress(t,61,62);
    const beat=Math.min(5,Math.max(0,t-56)),step=Math.floor(beat),u=beat-step;
    const strike=progress(u,.18,.42)-progress(u,.49,.86);
    const wrap=progress(t,62,64),push=progress(t,66.5,67.9);
    const take=progress(t,68.5,69.4);
    const turn=progress(t,72.35,73.65),leave=progress(t,73.65,76.95);
    const gesture=(a,b,c,d)=>progress(t,a,b)-progress(t,c,d);
    const stepLeft=gesture(67.25,68.03,70.05,70.62);
    const pull=gesture(68.08,68.48,69.75,70.12);
    const lift=progress(t,68.65,68.99),deposit=progress(t,68.92,69.29);
    const drop=progress(t,69.32,69.53);
    const thanks=gesture(70.62,71.07,71.31,71.97);
    const reply=gesture(70.87,71.32,71.54,72.23);
    vendor.waist.rotation.x=.32*thanks+.275*(gesture(67.68,68.06,68.48,68.93)+gesture(69.75,70.12,70.15,70.55));
    buyer.waist.rotation.x=.235*reply;
    tray.position.z=.92-.438*pull;
    lid.rotation.z=1.81*gesture(68.3,68.77,69.64,70.06);
    const arrive=progress(t,57,62),face=progress(t,61.8,63);
    const approach=progress(t,62.5,63.9);

    const xCut=-.455+.182*(Math.min(4,step)+Number(step<4)*progress(u,.84,1));
    vendor.pose(t,4*stepLeft*(1-stepLeft),.22);
    vendor.body.rotation.z=0;
    vendor.body.position.x=chop*(xCut-.229)-.707*stepLeft-.15*gesture(68.89,69.24,69.48,69.78);
    const choppingHeight=1.171+.185*(1-strike);
    cleaver.visible=chop>0;
    cleaver.position.set(vendor.body.position.x+.229,choppingHeight,.34);
    cleaver.scale.setScalar(chop);
    cuts.forEach((cut,j)=>{
      const slice=progress(beat,j+.42,j+.67)*(1-wrap);
      cut.position.set((j-2)*.182,1.047,.51);
      cut.visible=slice>0;cut.scale.set(1,slice,slice);
    });
    buyer.body.visible=t>=55&&t<80.25;
    const enter=progress(t,55,57),exit=progress(t,76.95,80.25),collect=progress(t,65.6,66.9);
    const walk=Math.min(1,4*(arrive*(1-arrive)+leave*(1-leave)+enter*(1-enter)+exit*(1-exit)+
      .48*(approach*(1-approach)+collect*(1-collect))));
    buyer.pose(t,walk,.12);
    buyer.body.rotation.z*=1-progress(t,63.8,64);
    buyer.body.rotation.y=-Math.PI/2*(1+face+turn);
    buyer.body.position.set(2.08*(1-arrive+leave)-.709*(approach-collect),.423,
      1.54-.175*approach+.224*progress(t,68.48,69.2)+.117*gesture(69.6,70.38,72.4,73.52)-2.08*(1-enter+exit));
    buyer.body.rotation.y+=Math.PI/2*(1-progress(t,56.55,57.3)+progress(t,76.6,77.49));
    buyer.body.updateMatrix();
    inverse.copy(buyer.body.quaternion).invert();
    const place=progress(t,64.4,65.1);
    const tender=progress(t,63.9,64.39)-progress(t,65.1,65.6);
    // The stack rides the tray, then stays under the fingertips until
    // released over the open box. Hide only once below the rim.
    payment.set(mix(tray.position.x,till.position.x,deposit),
      1.091+.09*(1-place)+.194*lift-.204*drop*drop,
      mix(tray.position.z,till.position.z,deposit)+.24*(1-place));
    coins.position.copy(payment);
    coins.visible=t>=64&&t<70.07;
    coins.scale.setScalar(progress(t,64.25,64.4));
    parcel.visible=t>62&&t<80.25;
    parcel.scale.setScalar(wrap);
    packet.set(0,1.047+.097*wrap,.46+.477*push);
    target.set(0,.62-.084*reply,.335+.064*reply).applyMatrix4(buyer.body.matrix);
    parcel.position.copy(packet).lerp(target,take);
    parcel.position.y+=.128*Math.sin(take*Math.PI);
    parcel.rotation.y=(buyer.body.rotation.y+Math.PI)*take;
    for(let j=0;j<2;j++){
      const side=j?1:-1;
      const handle=progress(t,61.9,63.5)-progress(t,66.72,67.28);
      target.set(vendor.body.position.x+side*(.229-.115*thanks),1.132+.124*chop,.317+.082*thanks);
      if(j)target.lerp(cleaver.position,chop);
      target.lerp(grip.set(side*.222,packet.y,Math.min(.504,packet.z)),handle);
      if(!j){
        const draw=gesture(67.61,68.08,68.65,68.9)+gesture(69.43,69.75,70.12,70.46);
        target.lerp(grip.set(tray.position.x,1.142,tray.position.z-.277),draw);
        const pinch=gesture(68.48,68.65,69.32,69.72);
        target.lerp(grip.set(payment.x,payment.y+.204*drop*drop+.105,payment.z),pinch);
        target.y+=.058*4*draw*(1-draw)*(1-pinch)+.08*4*pinch*(1-pinch);
      }
      reach(vendor,j,target.sub(vendor.body.position),1);
      const hold=progress(t,67.95,68.5);
      if(hold){
        target.copy(parcel.position).sub(buyer.body.position).applyQuaternion(inverse);
        target.x+=side*.219;
        reach(buyer,j,target,hold);
      }else{
        target.copy(payment).sub(buyer.body.position).applyQuaternion(inverse);
        target.y+=.067;
        reach(buyer,j,target,j?tender:0);
      }
    }
    if(i===3&&orders.visit)buyCatch(orders.visit);
  };
}
function fishery(world,x,i,boats,orders){
  const big=trawler(i),permit=sailingPermit(i,big);
  const berth=route(82-trip(0,i).t,i);
  let held=false;
  const path=time=>held?berth:route(time,i);
  const {boat,wake}=hull(world,big?5.61:3.16,big?2.46:1.64,i%2?0x139a95:red,big?1.14:1);
  const spray=big?sprayRails(boat):null;
  boats[i]=boat;
  model(boat,b=>{
    b.box(0,.89,-.84,1.23,.79,.96,ivory);
    b.box(0,1.02,-.84,1.26,.35,.99,0xffc25c,true);
    b.box(0,1.34,-.84,1.5,.16,1.19,navy);
    b.tube(.51,1.53,-.39,.076,2.18,wood);
    b.box(.77,2.47,-.39,.54,.3,.05,i%2?red:ivory);
    lantern(b,-.53,1.57,-.82);
    b.hoop(big?1.24:.85,.49,-.68,.46,0xff712c).y=Math.PI/2;
  },0,0,big?-1.25:0);
  const crane=model(world,b=>{
    b.box(0,1.86,0,.18,3.46,.18,wood);
    b.box(-.78,3.46,0,1.81,.2,.18,wood);
    b.box(-.56,3.08,0,1.27,.13,.14,brass).z=-.63;
    b.box(-1.56,3.46,big?1.03:.21,.15,.16,big?5.28:3.58,navy);
    b.box(-1.56,3.55,big?1.03:.21,.1,.07,big?5.28:3.58,brass);
  },x+1.56,0,13.99);
  const lift=model(crane,b=>b.box(0,0,0,.32,.24,.32,brass),-1.56,3.38,1.3);
  const rope=model(crane,b=>b.tube(0,0,0,.038,1,ivory));
  const skipper=local(boat,i,'sailor');
  const school=shoal(boat,i,big);
  const deck=rig(boat,i,big);
  const mooring=group(world),tie=lineBetween(mooring,.042,0xf1c98f),slack=lineBetween(mooring,.042,0xf1c98f);
  const bend=new T.Vector3();
  const bollard=new T.Vector3(x-.78,.62,14.07),cleat=new T.Vector3();
  model(world,b=>b.tube(bollard.x,.54,14.07,.17,.29,navy));
  const net=castNet(boat,i,big);
  const cable=model(boat,b=>b.tube(0,0,0,.033,1,ivory));
  cable.name='Haul rope';
  const fishes=[seafood(world,false),seafood(world,true)],sell=market(world,x,i,orders);
  const pickup=new T.Vector3(),up=new T.Vector3(0,1,0),end=new T.Vector3();
  return (time,day,storm,bloom,mist)=>{
    const p=trip(time,i);
    held=!permit(p.voyage,storm,mist);
    boat.userData.held=held;
    if(held)Object.assign(p,{t:82,distance:0,depth:0,hoist:0,landing:1,sale:1});
    const t=p.t;
    const position=path(time);
    boat.position.set(position.x,.023*Math.sin(time*2+i),position.z);
    boat.rotation.set(.018*Math.sin(time*1.6+i),position.yaw,.028*Math.sin(time*2.3+i),'YXZ');
    wake(time,path,day,storm);
    const approach=progress(t,14,17)-progress(t,29.86,31.5);
    skipper.body.position.set(big?mix(.49,-.66,approach):mix(.31,-.42,approach),.54,big?mix(-1.16,.08,approach):.09);
    const strain=p.squid?(progress(t,23,24)-progress(t,27,29)):0;
    boat.rotation.z+=strain*(.085+.044*Math.sin(t*6));
    const {center,anchor,grasp}=net(p,skipper);
    deck(time,p,anchor);school(p,time);
    mooring.visible=t>46||t<.65;
    if(mooring.visible){
      boat.updateMatrix();
      cleat.set(big?1.13:.75,.68,big?2.19:1.23).applyMatrix4(boat.matrix);
      const taut=progress(t,46,48)-progress(t,82,84);
      bend.lerpVectors(cleat,bollard,.5);
      bend.y-=.28-.24*taut;
      tie(cleat,bend);slack(bend,bollard);
    }
    if(t<14||t>31.5)skipper.pose(time,0,1.13+.065*Math.sin(time*3));
    else if(t<15.8)skipper.pose(time,4*approach*(1-approach),.46);
    spray?.(time,p);
    cable.visible=t>=18&&t<31.5;
    end.copy(anchor);
    pickup.copy(grasp);
    cable.position.lerpVectors(pickup,end,.5);
    cable.scale.y=pickup.distanceTo(end);
    cable.quaternion.setFromUnitVectors(up,end.sub(pickup).normalize());
    boat.updateMatrix();
    pickup.copy(center);
    pickup.y+=p.squid?.11:-.045;
    pickup.applyMatrix4(boat.matrix);
    const load=progress(t,46,48)-progress(t,54,54.86);
    lift.position.z=mix(big?3.3:1.68,-1.28,p.landing-progress(t,57,64));
    const serve=progress(t,54,56),cut=progress(t,56,61);
    const boardY=p.squid?.265:.07;
    const height=mix(pickup.y,1.047+boardY,p.landing)+Math.sin(Math.PI*p.landing)*1.09;
    rope.scale.y=.23+load*(3.1-height);
    rope.position.set(-1.56,3.38-rope.scale.y/2,lift.position.z);
    for(const [j,{n,arms,swimmers}] of fishes.entries()){
      n.visible=Number(p.squid)===j&&t>=23&&t<63;
      if(!n.visible)continue;
      n.position.lerpVectors(pickup,end.set(x,1.047+boardY,12.71),p.landing);
      n.position.y+=Math.sin(Math.PI*p.landing)*1.09;
      n.position.z-=.05*serve;
      n.position.y-=boardY*progress(t,60.2,61);
      const onDeck=progress(t,30.05,31.5)*(1-p.landing);
      const size=p.squid?1+.47*onDeck:.78+.22*p.landing;
      n.scale.setScalar(size*progress(t,23,24.35));
      n.scale.z*=1-.25*serve;
      n.scale.x*=(1-cut)*(1-(p.squid?.36:.04)*p.landing);
      n.scale.y*=1-progress(t,60.2,61);
      n.position.x+=cut*.46;
      if(cut===1)n.visible=false;
      n.rotation.y=(position.yaw-(p.squid?Math.PI/2*progress(t,25,29.5):0))*(1-progress(p.landing,.08,.76));

      n.rotation.z=.09*Math.sin(t*4)*(1-p.landing)*(1-onDeck);
      const free=1-progress(t,24.2,27.3);
      swimmers.forEach((fish,k)=>{
        const kick=Math.max(0,Math.sin(t*(5+k*.51)+k*2))*(1-progress(t,31,34))*(1-.68*progress(t,26,28));
        const dir=p.voyage*2.37+i+k*2.094+t*(.85+.19*k);
        fish.position.set(.64*free*Math.sin(dir)+.085*Math.cos(dir*3),
          .06+kick*.32,(k-1)*(.32-.058*progress(t,27,29))+.58*free*Math.cos(dir));
        fish.rotation.z=kick*.57*Math.sin(t*13+k);
        fish.rotation.y=free*Math.sin(dir)*1.45+kick*.49*Math.cos(t*8+k);
      });
      arms.forEach((arm,k)=>arm.rotation.z=.21*Math.sin(t*5+k)*(1-p.landing));
    }
    sell(t,p);
  };
}
// Face the lens along local +Z. Keep binoculars open between the barrels.
function optics(parent,binoculars=false){
  const device=model(parent,b=>{
    if(binoculars){
      b.box(0,0,0,.19,.042,.059,wood);
      b.tube(0,.019,0,.041,.049,brass);
      for(const side of [-1,1]){
        const x=side*.097;
        b.tube(x,0,.012,.115,.196,navy).x=Math.PI/2;
        b.tube(x,0,.097,.147,.096,0x38545c).x=Math.PI/2;
        b.tube(x,0,.14,.155,.022,brass).x=Math.PI/2;
        b.tube(x,0,.155,.12,.013,0x173246).x=Math.PI/2;
        b.round(x-.018,.021,.164,.036,.018,.01,0x96c7cf);
      }
    }else{
      b.box(0,0,0,.344,.169,.124,0x352d35);
      b.box(0,.067,0,.349,.046,.131,0xbaa596);
      b.box(.004,.107,0,.113,.045,.083,navy);
      b.tube(-.117,.097,0,.041,.019,red);
      b.tube(0,-.005,.111,.157,.118,navy).x=Math.PI/2;
      b.tube(0,-.005,.163,.166,.024,0xae8961).x=Math.PI/2;
      b.tube(0,-.005,.18,.127,.012,0x192d42).x=Math.PI/2;
      b.round(-.018,.018,.187,.049,.021,.012,0x9ddce4);
      b.box(.118,.017,.066,.04,.021,.014,ivory);
    }
  });
  device.name=binoculars?'Binoculars':'Camera';
  return device;
}

function holdOptics(device,limbs,lift){
  const binoculars=device.name==='Binoculars';
  const y=.414+lift*(binoculars?.378:.271),z=.272+lift*(binoculars?.083:.048);
  device.position.set(0,y,z);
  for(let j=0;j<2;j++){
    const arm=limbs[j],rise=y-arm.position.y-.024;
    const reach=Math.hypot(z,rise);
    arm.rotation.set(-Math.atan2(rise,z)-Math.atan2(.278,.05),(j?-1:1)*.14,0,'YXZ');
    arm.scale.y=reach/Math.hypot(.278,.05);
  }
}
function ferry(world,side,guides,anglers){
  const {boat,wake}=hull(world,5.1,2.13,side>0?0x18748c:red,1.32);
  model(boat,b=>{
    for(const s of [-1,1]){
      for(let j=-6;j<=6;j++){
        if(Math.abs(j)<2)continue;
        b.tube(s*1.12,2.03,j*.39,.04,.55,brass);
      }
      for(const z of [-1.62,1.62]){
        b.box(s*1.12,2.29,z,.056,.055,1.67,brass);
        b.box(s*.76,2,z,.09,.48,1.47,wood);
      }
      b.box(s*.63,2.47,-1.62,.1,1.41,.1,red);
      b.box(s*.56,2.28,1.38,.26,.16,.83,cedar);
    }
    b.box(0,2.44,-1.62,1.31,1.25,1.22,ivory);
    b.box(0,2.61,-1.62,1.36,.53,1.25,0xffd176,true);
    for(let k=-1;k<=1;k++)b.box(.42*k,2.61,-1.62,.05,.58,1.28,navy);
    for(let k=0;k<5;k++)b.box(0,3.08+k*.116,-1.62,1.95-k*.3,.13,1.93-k*.29,side>0?0x175968:0x613148);
    b.box(0,2.14,2.19,1.91,.064,.06,brass);
    for(const s of [-1,1]){
      b.tube(s*.9,2.02,2.19,.052,.35,brass);
      b.box(s*.65,2.15,1.36,.36,.077,1.03,0xc36437);
      for(let k=-2;k<=2;k++)b.box(.952*s,1.26,k*.3+1.62,.044,.58,.052,wood);
    }
    for(const z of [-1.62,1.62]){
      b.box(0,1.07,z,1.87,1.12,1.53,ivory);
      b.box(0,1.25,z,1.91,.54,1.59,0xffce69,true);
      for(let j=-2;j<=2;j++)b.box(j*.39,1.25,z,.066,.59,1.62,wood);
      b.box(0,1.72,z,2.19,.17,1.83,navy);
      b.box(0,1.84,z,2.29,.082,1.87,cedar);
      for(const s of [-1,1]){
        b.hoop(s*1.08,.59,z,.47,0xf45b33).y=Math.PI/2;
        lantern(b,s*.98,1.39,z+.84);
      }
    }
    b.tube(0,3.76,-1.62,.16,.56,wood);
    b.tube(0,4.06,-1.62,.39,.13,brass);
    b.box(0,.59,0,1.94,.12,1.55,cedar);
  });
  const watcher=local(boat,side+4,'visitor');
  watcher.body.position.set(-.62,2.02,1.49);
  watcher.body.rotation.y=1.54;
  const photographer=local(boat,side+3,'visitor');
  photographer.body.position.set(.16,1.88,1.51);
  const camera=optics(photographer.body);
  const gangway=model(world,b=>{
    for(let j=-3;j<=3;j++)b.box(j*.132,0,0,.128,.105,.94,cedar);
  },side*7.41,.54,11.66);
  const travelers=Array.from({length:8},(_,slot)=>{
    const job=!slot?'guide':slot===3||slot===5||slot===7?'hiker':'kimono';
    const person=local(world,slot+(side>0?6:10),job);
    person.body.name=(slot===0?'Tour guide':slot===3?'Solo hiker':'Visitor')+' '+side+'/'+slot;
    person.body.scale.setScalar([1.04,.96,.91,1,.95,.93,.98,.91][slot]);
    const prop=slot?optics(person.body,slot===3):model(person.body,b=>{
      b.tube(.229,.99,.28,.027,1.08,wood);
      b.box(.427,1.42,.28,.38,.233,.025,side>0?red:0x19c6ac);
      b.round(.427,1.42,.28,.113,.113,.037,ivory);
      b.orb(.229,1.55,.28,.063,.068,.063,brass);
      b.tube(.229,.58,.28,.043,.175,0x613228);
    });
    return {...person,prop,route:excursion(slot,side),spring:excursion(slot,side,true)};
  });
  guides.set(side,travelers[0].body);
  const permit=sailingPermit(side+6,true),berth=ferryRoute(0,side);
  let held=false;
  const path=time=>held?berth:ferryRoute(time,side);
  let lastVoyage,extra=0,hikeDelay=0,lastClock=0;
  return (time,day,storm,bloom,mist)=>{
    const voyage=Math.floor((time+(side<0?sailing/2:0)+25)/sailing);
    if(voyage!==lastVoyage){
      lastVoyage=voyage;
      extra=Math.round(4*bloom);
      travelers[0].body.userData.groupSize=3+extra;
    }
    const t=ferryClock(time,side);
    held=t>=boarding&&!permit(Math.floor((time+(side<0?sailing/2:0))/sailing),storm,mist);
    const position=path(time);
    boat.position.set(position.x,.03*Math.sin(time*2),position.z);
    boat.rotation.set(.012*Math.cos(time*1.6),position.yaw,.017*Math.sin(time*2),'YXZ');
    watcher.pose(time,0,.51+.19*Math.cos(time*2));
    watcher.body.rotation.y=1.57+.39*Math.sin(time*.69);
    const photo=progress(t%9,2,3)-progress(t%9,5,6);
    photographer.body.rotation.y=.97*Math.sin(time*.65);
    photographer.pose(time,0,.65+photo*1.26);
    holdOptics(camera,photographer.limbs,photo);
    wake(time,path,day,storm);
    gangway.visible=t<boarding-1;
    boat.updateMatrix();
    travelers.forEach(({body,pose,prop,route,spring,limbs,wardrobe},slot)=>{
      if(slot>=4+extra){body.visible=false;return;}
      const sample=extra?spring:route;
      let p=sample(t);
      if(side>0&&slot===3){
        // Wait just before the lookout turn if a pole is coming down
        // the boardwalk. Absorb the delay while sightseeing or on deck.
        const dt=t-lastClock;
        lastClock=t;
        if(dt<0||dt>.5)hikeDelay=0;
        p=sample(t-hikeDelay);
        const dx=p.x-(trailX(7.5,1)+.39);
        const approaching=t<p.leave?dx<-.48&&dx>-.85:dx>.48&&dx<.85;
        if(approaching&&Math.abs(p.z-7.5)<.42&&anglers.some(a=>
          a.visible&&a.position.x<20.3&&Math.abs(a.position.z-7.5)<2.23)){
          hikeDelay+=Math.max(0,dt);
          p=sample(t-hikeDelay);
          p.walk=0;
        }else if(p.stop===1||t-hikeDelay>p.finish+.5)hikeDelay=0;
      }
      body.visible=slot<4||p.d> -1.84;
      if(!body.visible)return;
      wardrobe(voyage);
      const onBoard=t<p.start||t>p.finish;
      body.position.set(side*5.99-p.x,p.y,11.66-p.z).applyMatrix4(boat.matrix);
      body.position.x=mix(p.x,body.position.x,p.deck);
      body.position.y=mix(p.y,body.position.y,p.deck);
      body.position.z=mix(p.z,body.position.z,p.deck);
      const look=p.stop*.24*Math.sin(time*.94+slot);
      const rotate=progress(t,p.finish,p.finish+.62)-progress(t,boarding-1,boarding);
      const entering=progress(t,p.start-.43,p.start);
      const onDeckYaw=side*Math.PI*(.5+rotate);
      const turn=onDeckYaw+Math.atan2(Math.sin(p.facing-onDeckYaw),Math.cos(p.facing-onDeckYaw))*
        (t<p.start?entering:1-progress(t,p.finish,p.finish+.32));
      body.rotation.y=onBoard?position.yaw-Math.PI+turn:p.facing+look;
      const observe=p.stop*progress(Math.sin(time*1.49+slot),-.55,.36);
      const gait=(t>p.leave?-p.d:p.d)*.88+slot;
      pose(gait,p.walk,slot?observe*1.94:0);
      body.position.y+=.009*p.walk*Math.abs(Math.sin(gait*8));
      if(!p.walk)body.rotation.z=.019*Math.sin(time*1.6+slot);
      if(slot){
        prop.visible=observe>.02;
        if(prop.visible)holdOptics(prop,limbs,observe);
        else for(const arm of limbs){arm.rotation.y=0;arm.scale.y=1;}
      }else{
        limbs[1].rotation.x=-1.42;
        limbs[0].rotation.x-=observe*1.54;
        prop.rotation.z=.044*Math.sin(time*3.1);
        prop.position.x=.58*Math.sin(prop.rotation.z);
      }
    });
  };
}
function sampan(world,side){
  const {boat,wake}=hull(world,2.28,1.05,side>0?0x39726b:0xb25f31,.75);
  model(boat,b=>{
    b.box(0,.698,-.26,1.03,.13,.33,wood);
    b.tube(0,.68,.73,.46,.27,cedar);
    b.hoop(0,.82,.73,.46,ivory).x=Math.PI/2;
    lantern(b,0,.93,-1);
  });
  const rower=local(boat,side+2,'visitor');
  rower.body.position.set(0,.56,-.31);rower.body.rotation.y=Math.PI;
  // Seated thighs rest on the thwart, boots hang in front of it.
  const thighs=batch(rower.body);
  rower.feet.forEach((foot,i)=>{
    foot.position.z=.274;
    thighs.box(i?.103:-.103,.258,.135,.162,.111,.286,navy);
  });
  thighs.finish();
  const oars=[-1,1].map(s=>model(boat,b=>{
    b.box(s*.57,0,0,1.26,.061,.062,ivory);
    b.box(s*.022,0,0,.178,.072,.073,wood);
    b.box(s*1.29,0,0,.55,.069,.203,wood);
    b.box(s*1.46,0,0,.057,.072,.208,red);
  },s*.47,.75,-.47));
  // In rough weather scull only in the sheltered inner inlet.
  let shelter=0,previous;
  const path=t=>{
    const p=sampanRoute(t,side);
    const scale=1-shelter*.75;
    p.z=4+(p.z-4)*scale;
    p.yaw=Math.atan2(Math.sin(p.yaw),scale*Math.cos(p.yaw));
    return p;
  };
  return (time,day,storm,bloom,mist)=>{
    const risk=progress(storm+.37*mist,.63,1.03);
    shelter+=(risk-shelter)*(previous===undefined?1:1-Math.exp(-.13*(time-previous)));
    previous=time;
    const p=path(time),a=time*3.3+side;
    boat.position.set(p.x,.03*Math.sin(a),p.z);
    boat.rotation.set(.036*Math.sin(a),p.yaw,.024*Math.cos(a),'YXZ');
    wake(time,path,day,storm);
    rower.pose(time,0,.96+.35*Math.sin(a));
    rower.body.rotation.x=.085*Math.sin(a);
    rower.body.updateMatrix();
    oars.forEach((o,j)=>{
      const s=j?1:-1,arm=rower.limbs[1-j];
      o.position.set(0,-.278,.05).applyEuler(arm.rotation).add(arm.position).applyMatrix4(rower.body.matrix);
      o.rotation.set(0,s*.55*Math.sin(a),s*(-.57-.32*Math.cos(a)),'YXZ');
    });
  };
}
// Paper koi hang from the existing cords along the inner edge of the pier.
export function koiLights(world,side){
  const strand=group(world),fish=[];
  const colors=[0xff5839,0x38d4bf,0xffbd42,0x739cff,0xff7956,0xffc348,0x46c3db,0xe56584];
  for(let i=0;i<8;i++){
    const u=(i%4+.5)/4,x=side*(10.51+3.88*(Math.floor(i/4)+u));
    const color=colors[side===1?i:7-i];
    const knot=group(strand,x,2.72-.41*Math.sin(u*Math.PI),8.91);
    model(knot,b=>{
      b.tube(0,-.081,0,.016,.203,brass);
      b.tube(0,-.166,0,.074,.045,navy);
      b.orb(0,-.29,0,.46,.263,.243,new T.Color(color).lerp(new T.Color(0xffe4a4),.17),true);
      for(const sign of [-1,1]){
        // Forked tail and a small fan-shaped fin on each cheek.
        b.orb(-.256,-.29+sign*.055,0,.18,.092,.064,color,true).z=-sign*.55;
        b.orb(-.012,-.33,sign*.107,.137,.062,.04,color).z=.32;
        b.orb(.125,-.267,sign*.098,.064,.064,.018,ivory,true);
        b.orb(.132,-.267,sign*.109,.035,.04,.015,navy);
      }
      for(let j=-1;j<=1;j++){
        const size=j<0?.201:j===0?.246:.253;
        b.rim(-.042+j*.084,-.29,0,size,size*1.06,color).y=Math.PI/2;
      }
      b.tube(.211,-.302,0,.087,.032,brass).z=Math.PI/2;
    });
    lamp(knot,0,-.29,0,1.05);
    fish.push(knot);
  }
  return (t,day,storm)=>{
    for(let i=0;i<fish.length;i++){
      const phase=t*1.64+side*i*.67;
      fish[i].rotation.set((.095+.28*storm)*Math.sin(phase),
        (side<0?Math.PI:0)+.31*Math.cos(.73*phase),.1*Math.sin(phase*1.23));
    }
  };
}

export function waterfront(world,porchTrail){
  const orders={visit:null};
  const anglers=[];
  const updates=[seascape(world),beachLife(world,porchTrail,orders,anglers)],boats=[],guides=new Map();
  for(const s of [-1,1]){
    updates.push(koiLights(world,s));
    model(world,b=>{
      for(let j=0;j<27;j++){
        const x=s*(10.35+j*.36);
        b.box(x,.286,11.43,.35,.27,5.30,j%3?0xab6241:0xc47e4b);
        if(j%4===0){
          b.tube(x,.28,13.99,.21,.92,wood);
          b.hoop(x,.39,14.16,.25,brass);
        }
      }
      for(const z of [8.83,14.07])b.box(s*14.95,.23,z,9.7,.15,.16,navy);
      for(let j=0;j<3;j++){
        const x=s*(10.51+j*3.88);
        b.tube(x,1.53,8.91,.145,2.7,wood);
        lantern(b,x,2.98,8.91);
        if(j===2)continue;
        for(let k=0;k<9;k++){
          const u=k/8,y=2.72-.41*Math.sin(u*Math.PI);
          b.box(x+s*u*3.88,y,8.91,.5,.038,.045,navy).z=-s*.33*Math.cos(u*Math.PI);
        }
      }
    });
    for(let j=0;j<2;j++)updates.push(fishery(world,s*(12.05+j*4.26),j+(s>0?2:0),boats,orders));
    updates.push(ferry(world,s,guides,anglers),sampan(world,s));
  }
  return {
    animate(time,day=0,storm=0,bloom=0,mist=0){for(const tick of updates)tick(time,day,storm,bloom,mist);},
    guideSide(time){
      const right=ferryClock(time,1);
      return right>=5&&right<66?1:-1;
    },
    guideTrack(side,target){
      target.copy(guides.get(side).position);
      target.y+=.74;
    },
    // Follow a real skiff through its entire trip. Pick one nearing a haul.
    choose(time){
      return boats.map((_,i)=>i).sort((a,b)=>Number(boats[a].userData.held)-Number(boats[b].userData.held)||Math.abs(trip(time,a).t-21)-Math.abs(trip(time,b).t-21))[0];
    },
    track(i,target){
      const {x,z}=boats[i].position;
      target.set(x+1.42*progress(z,20,26),1.2,z-(trawler(i)?2.55:1.95)*(1-progress(z,17.4,22)));
    }
  };
}

// The market pier, saddle and upper beach are a single continuous route.
// Stamp alternating soles where each walker actually crossed the dry sand.
// The instanced trail fades in place, faster during a rain shower.
function footprints(world,curve,length,lane){
  const stamps=[];
  for(let d=length-.32;d>0;d-=.38){
    const u=d/length,pos=curve.getPointAt(u);
    if(pos.z>10||pos.x<36.42)break;
    const dir=curve.getTangentAt(u),sign=stamps.length%2?1:-1;
    pos.x+=sign*dir.z*.084;pos.z-=sign*dir.x*.084;
    stamps.push({pos,u,yaw:Math.atan2(dir.x,dir.z)+sign*.13,life:0});
  }
  const marks=new T.InstancedMesh(new T.CircleGeometry(1,9),
    new T.MeshBasicMaterial({color:0x683c26,transparent:true,opacity:.21,depthWrite:false}),stamps.length*2);
  marks.name='Fading footprints';marks.frustumCulled=false;
  world.add(marks);
  const sole=new T.Object3D();
  let previous=0;
  return (u,dt,storm)=>{
    let count=0;
    for(const step of stamps){
      step.life-=dt*(1+storm*5)/47;
      if((previous<step.u)!==(u<step.u)){
        step.life=1;
        step.back=u<previous;
      }
      if(step.life<=0)continue;
      const w=Math.sqrt(step.life),a=step.yaw+(step.back?Math.PI:0);
      for(const toe of [false,true]){
        const shift=toe?.045:-.047;
        sole.position.set(step.pos.x+shift*Math.sin(a),.363+lane*.0004,step.pos.z+shift*Math.cos(a));
        sole.rotation.set(-Math.PI/2,a,0,'YXZ');
        sole.scale.set((toe?.052:.041)*w,(toe?.062:.043)*w,1);
        sole.updateMatrix();marks.setMatrixAt(count++,sole.matrix);
      }
    }
    marks.count=count;marks.visible=count>0;
    if(count)marks.instanceMatrix.needsUpdate=true;
    previous=u;
  };
}

// The crossing joins the town boardwalk here. Reuse the actual paved
// farmhouse spur so changes in the terrace grade also move the walkers.
function shoreRoutes(origin,porchTrail){
  const home=[origin,new T.Vector3(19.56,.43,10.17)];
  for(let z=9.5;z>2.25;z-=.25)
    home.push(new T.Vector3(trailX(z,1)+.39,trailHeight(z),z));
  if(porchTrail){
    for(const point of porchTrail.points.slice().reverse()){
      if(point.z>=2.25)home.push(point.clone());
    }
  }
  const stall=[origin,...[[18.61,10.58],[18.35,11.1],[18.35,12.91],
    [18.04,13.46],[16.77,13.46],[16.31,13.42]].map(([x,z])=>new T.Vector3(x,.43,z))];
  return {home:new T.CatmullRomCurve3(home),stall:new T.CatmullRomCurve3(stall)};
}

function beachLife(world,porchTrail,orders,anglers){
  const sand=.36;
  const route=group(world);
  route.name='Beach crossing';
  const deck=batch(route);
  for(let i=0;i<56;i++){
    const x=19.92+(i+.5)*.3,y=passHeight(x);
    deck.box(x,y-.057,10.7,.297,.158,2.18,i%4?0xc68851:0xb77747);
    if(i%4===0)for(const s of [-1,1]){
      deck.tube(x,y*.5,10.7+s*1.01,.124,y+.13,wood);
      if(i%16===4&&s===1){
        deck.tube(x,y+.26,11.71,.086,.61,navy);
        lantern(deck,x,y+.82,11.71);
      }
    }
  }
  deck.finish();
  const walkers=[],guests=[],homeUntil=[0,0];
  for(let i=0;i<4;i++){
    const fishing=i<2,z=[-4.28,6.42,-1.45,1.72][i],x=fishing?39.9:38.6;
    const {body,pose,limbs}=local(world,i+2,fishing?'angler':'guest');
    body.name=fishing?'Shore angler':'Sunbather';
    // Two nested bends keep the inner and outer tracks apart all the
    // way onto the sand. Share a track only between staggered trips.
    const track=i%2,lane=track?.44:-.44,path=[];
    if(fishing)anglers.push(body);else guests.push(body);
    for(let j=0;j<=53;j++){
      const px=19.92+j*.3;
      path.push(new T.Vector3(px,passHeight(px),10.7+lane));
    }
    const radius=1.04+lane;
    for(let j=1;j<=9;j++){
      const a=j*Math.PI/18,px=35.82+radius*Math.sin(a);
      path.push(new T.Vector3(px,passHeight(px),9.66+radius*Math.cos(a)));
    }
    for(let pz=9.42;pz>z+.45;pz-=.45)path.push(new T.Vector3(36.86+lane,sand,pz));
    path.push(new T.Vector3(37.18+lane,sand,z),new T.Vector3(x,sand,z));
    const curve=new T.CatmullRomCurve3(path),length=curve.getLength(),duration=length/1.53;
    const imprint=footprints(world,curve,length,i);
    const gear=group(body,.21,.52,.26);
    let fishPole,glow,shade;
    if(fishing){
      fishPole=tackle(body,gear,limbs,i,18+edgeTile(1,Math.round(z/1.07))*1.04+2.55-x);
      glow=model(body,b=>{
        lantern(b,0,0,0);
        b.rim(0,.365,0,.146,.221,navy);
      });
      glow.scale.setScalar(.48);lamp(glow,0,0,0,1.55);
    }else{
      shade=model(world,b=>{
        const tint=i===2?0xea5341:0x168e94;
        b.box(0,.02,0,1.9,.038,.94,tint);
        for(const s of [-1,1])b.box(s*.73,.046,0,.12,.024,.94,ivory);
        b.tube(-.62,.78,-.78,.07,1.62,wood);
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6;
          b.box(-.62+.48*Math.sin(a),1.56,-.78+.48*Math.cos(a),.49,.097,.97,j%2?tint:ivory).set(.31,a,0,'YXZ');
        }
        b.peak(-.62,1.78,-.78,.92,.31,tint);
        b.orb(-.62,1.94,-.78,.14,.15,.14,brass);
      },x,sand,z);
      shade.name='Beach parasol';
    }
    const pos=new T.Vector3(),dir=new T.Vector3();
    const routes=fishing&&shoreRoutes(path[0],porchTrail);
    const homeTime=fishing?routes.home.getLength()/1.46:0;
    const marketTime=fishing?routes.stall.getLength()/1.53:0;
    let journey,arrival,trade=false,skip=false;
    walkers.push((t,day,storm)=>{
      const period=179,clock=t+[48,117,68,88][i],phase=clock%period;
      // On the long track guests return before the angler packs up.
      // On the short track they leave after the angler has passed.
      const finish=fishing?128:track?132:112;
      const permitted=storm<.59&&(fishing||day>.55);
      if(journey&&phase<journey.phase){arrival=undefined;trade=false;}
      // Reserve the single-file porch spur before starting a new shift.
      // A shower can put the other angler on that path outside the timetable.
      if(fishing&&phase>period-homeTime&&(!journey||journey.phase<=period-homeTime))
        skip=homeUntil[1-i]>t||!permitted;
      const partner=anglers[track];
      const occupied=partner.visible&&partner.position.x>19&&partner.position.x<37.95;
      // Dawn can release a guest just as a fisher comes around the
      // corner. Reserve the approach too, before the fisher reaches it.
      const approaching=!track&&phase>=16&&phase<=20;
      const wait=!fishing&&journey?.u===0&&(occupied||approaching||phase>finish-2*duration);
      let goal=permitted&&!wait&&!skip&&arrival===undefined?Math.min(1,phase/duration,(finish-phase)/duration):0;
      // Wait by the towel during a mass recall, away from the shared bend.
      if(!fishing&&journey?.u===1&&occupied&&partner.position.x>35.5&&goal<1)goal=1;
      const dt=journey?Math.max(0,t-journey.time):0;
      // Let the first returning fisher clear the single-file merge.
      const returning=fishing&&journey?.u>0&&goal<journey.u;
      const guest=guests[track];
      // A guest caught by a squall may already be on the main sand
      // track. Wait on the short fishing spur until they pass its mouth.
      const yieldOnSand=returning&&track&&guest.visible&&guest.position.z>3.1&&
        guest.position.z<7.84&&body.position.x>38.2;
      const hold=returning&&homeUntil[1-i]-t>homeTime-.93;
      const stop=yieldOnSand?1-1.38/length:hold?1.13/length:0;
      if(stop)goal=Math.max(goal,Math.min(journey.u,stop));
      const u=journey&&dt>0?T.MathUtils.clamp(Math.max(0,goal),journey.u-dt/duration,journey.u+dt/duration):Math.max(0,goal);
      let back=journey&&(u<journey.u||(u===journey.u&&journey.back));
      imprint(u,dt,storm);
      if(fishing&&!u&&journey?.u&&arrival===undefined){
        arrival=t;
        // Leave the counter free for the trawler's unloading and regular buyer.
        const stallClock=trip(t,3).t;
        trade=permitted&&fishPole.load()>0&&stallClock>1&&stallClock<29;
      }
      journey={time:t,u,back,phase};
      const elapsed=arrival===undefined?Infinity:t-arrival,visit=elapsed-marketTime,service=9;
      const homeward=elapsed-(trade?2*marketTime+service:0);
      if(trade&&visit>=service&&fishPole.load())fishPole.unload();
      if(fishing&&arrival!==undefined)homeUntil[i]=arrival+homeTime+(trade?2*marketTime+service:0);
      const outbound=fishing&&!skip&&permitted&&phase>period-homeTime;
      const inland=fishing&&!u&&(outbound||homeward<homeTime);
      body.visible=u>0||inland;
      if(shade)shade.visible=body.visible;
      if(!body.visible&&fishPole)fishPole(t,0,0,0,false,0);
      if(!body.visible)return;
      let walk=stop&&u<=stop?0:1,face=0,scale=fishing?1:progress(u,0,.025);
      if(inland){
        const market=!outbound&&homeward<0;
        const lane=market?routes.stall:routes.home;
        const v=market?Math.min(1,elapsed/marketTime,-homeward/marketTime):
          (outbound?period-phase:homeward)/homeTime;
        lane.getPointAt(v,pos);lane.getTangentAt(v,dir);
        if(outbound||(market&&visit>service))dir.negate();
        back=!outbound;
        scale=market?1:1-progress(v,.972,1);
        if(market){
          face=progress(visit,-.46,0)-progress(visit,service,service+.46);
          walk=1-face;
        }
      }else{
        curve.getPointAt(u,pos);curve.getTangentAt(u,dir);
      }
      const rest=progress(u,.984,1);
      body.position.copy(pos);
      body.rotation.order='YXZ';
      const yaw=Math.atan2(dir.x,dir.z)+(back&&!inland?Math.PI:0);
      body.rotation.y=yaw+face*Math.atan2(Math.sin(Math.PI-yaw),Math.cos(Math.PI-yaw));
      body.scale.setScalar(scale);
      pose(t*1.42,walk*(1-rest),fishing?rest*1.19:0);
      if(!fishing){
        body.rotation.x=-rest*Math.PI/2;
        body.position.x+=rest*.55;
        body.position.y+=rest*.296;
        return;
      }
      glow.visible=day<.45;
      // Keep the lantern upright and the rod in the other hand throughout the walk.
      if(glow.visible)limbs[0].rotation.x=-1.09+.12*Math.sin(t*5)*(1-rest);
      limbs[0].rotation.z=glow.visible?-.42:0;
      glow.position.set(0,-.278,.05).applyEuler(limbs[0].rotation).add(limbs[0].position);
      glow.position.y-=.21;
      if(glow.visible&&(rest===1||face))glow.position.set(-.16,.385,-.341);
      limbs[1].rotation.z=.23;
      // On the way home, seat the shaft on the outer shoulder. Pivot around
      // that contact as the hand bobs, keeping the tip behind the hat.
      const stride=Math.sin(t*1.42*8+i+2);
      const shoulder=back?1-progress(u,.93,.984):0;
      limbs[1].rotation.x=T.MathUtils.lerp(-.68-.11*stride,-1.35,rest)+shoulder*(.07*stride-.12);
      gear.position.set(0,-.278,.05).applyEuler(limbs[1].rotation).add(limbs[1].position);
      gear.rotation.x=T.MathUtils.lerp(.59+.045*stride,.36,rest);
      // Carry the rod fore and aft inside the walking lane.
      gear.rotation.z=-.065*(1-rest);
      if(shoulder>0){
        const grip=gear.position;
        const tilt=Math.atan2(grip.z,.625-grip.y);
        gear.rotation.x=T.MathUtils.lerp(gear.rotation.x,-tilt,shoulder);
        gear.rotation.z=T.MathUtils.lerp(gear.rotation.z,-.04,shoulder);
      }
      fishPole(t,phase,finish-phase-duration,rest,back,stride*walk,Math.floor(clock/period));
      if(inland&&trade&&!outbound&&visit>=0&&visit<service){
        body.rotation.z=0;
        orders.visit={age:visit,fishPole,arm:limbs[0]};
      }
    });
  }
  return (time,day,storm)=>{
    orders.visit=null;
    for(const update of walkers)update(time,day,storm);
  };
}
