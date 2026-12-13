import {route,progress} from './tides.mjs';
import {ferryRoute,sampanRoute} from './navigation.mjs';

export function whalePose(p,u){
  const v=2*u-1,along=p.run*v,offset=p.bend*v*v;
  const s=Math.sin(p.heading),c=Math.cos(p.heading);
  const yaw=p.heading+Math.atan2(2*p.bend*v,p.run);
  const x=p.x+s*along+c*offset,z=p.z+c*along-s*offset;
  let y,pitch,roll;
  if(p.jump){
    y=p.height-(p.height+4)*v*v;
    const tangent=Math.atan2(-2*(p.height+4)*v,Math.hypot(p.run,2*p.bend*v));
    // A side breach lands shoulder first. A clean leap dives nose first.
    pitch=tangent*(p.kind==='flop'?1-.88*progress(u,.46,.78):.91);
    roll=p.twist*progress(u,.24,.84);
  }else{
    const rise=progress(u,0,.38),dive=progress(u,.58,1);
    y=-4+(4+p.height)*(rise-dive)+.09*Math.sin(u*11);
    pitch=p.kind==='spy' ? 1.38*(rise-dive) : .58*(1-rise)-1.13*progress(u,.54,.8);
    roll=p.twist*Math.sin(u*6.28);
  }
  return {x,y,z,yaw,pitch,roll};
}

export function traffic(t){
  return [route(t,0),route(t,1),route(t,2),route(t,3),
    ferryRoute(t,-1),ferryRoute(t,1),sampanRoute(t,-1),sampanRoute(t,1)];
}

function companion(mother,r,calf,delay){
  const scale=mother.scale*(calf?.54+.1*r():.81+.18*r());
  const kind=mother.jump?(calf?(mother.kind==='leap'?'flop':'leap'):mother.kind):'cruise';
  const height=mother.jump?(calf?1.25+1.02*r():2.55+1.75*r()):-.23*scale;
  const duration=mother.jump?Math.sqrt(8*(height+4)/9.81):mother.duration*(.93+.12*r());
  return {...mother,kind,scale,height,duration,start:mother.start+delay,calf,
    run:mother.run*(calf?.73+.13*r():.92+.16*r()),bend:mother.bend*.7+.6*r()-.3,
    twist:-Math.sign(mother.twist)*(kind==='flop'?1.36+.58*r():mother.jump?.3+.57*r():.12),
    beat:calf?3.1+r():1.65+r()};
}

function safeCourse(plan){
  const n=Math.ceil(plan.duration/.22);
  const lanes=Array.from({length:n+1},(_,i)=>traffic(plan.start+plan.duration*i/n));
  return ()=>lanes.every((boats,i)=>{
    const {x,z}=whalePose(plan,i/n);
    return z>18 && (Math.abs(x)<12||z>30) && Math.hypot(x+21,z-24.7)>7 &&
      boats.every(b=>(b.x-x)**2+(b.z-z)**2>49);
  });
}

export function encounter(start,r,previous){
  const kinds=['leap','flop','cruise','spy'].filter(k=>k!==previous?.kind);
  const kind=previous? kinds[Math.floor(r()*kinds.length)] : 'leap';
  const jump=kind==='leap'||kind==='flop',spy=kind==='spy';
  const height=jump?2.8+2.5*r():spy?.31:-.28;
  const duration=jump?Math.sqrt(8*(height+4)/9.81):spy?5+r()*3:8+r()*4;
  const plan={start,kind,jump,height,duration,scale:.88+.23*r(),beat:1.6+r()*1.3,
    twist:(r()<.5?-1:1)*(kind==='flop'?1.42+r()*.48:jump?.22+r()*.69:.13),
    run:spy?.55:jump?4.3+2.6*r():5+3*r(),bend:(r()-.5)*(spy?.45:3.4)};
  // Forecast once per sighting, outside the frame-by-frame swimming loop.
  const clear=safeCourse(plan);
  const family=[];
  if(!spy&&r()<.46){
    const delay=jump?.69+.57*r():.19+.54*r();
    family.push(companion(plan,r,true,delay));
    if(r()<.36)family.push(companion(plan,r,false,delay+(jump?.65+.49*r():.44)));
  }
  const checks=family.map(safeCourse);
  let fallback;
  for(let attempt=0;attempt<36;attempt++){
    const inner=r()<.55;
    plan.x=(r()-.5)*(inner?18:52);
    plan.z=inner?22+10*r():30+11*r();
    plan.heading=r()*Math.PI*2;
    if(previous&&Math.hypot(plan.x-previous.x,plan.z-previous.z)<9)continue;
    if(!clear())continue;
    if(!family.length)return plan;
    fallback??={...plan};
    // Parallel tracks, calf just astern, second adult on the far flank.
    const side=r()<.5?-1:1,s=Math.sin(plan.heading),c=Math.cos(plan.heading);
    for(const [i,member] of family.entries()){
      const offset=side*(i?-4.2:3.35),behind=.3+.7*r();
      member.heading=plan.heading;
      member.x=plan.x+c*offset-s*behind;
      member.z=plan.z-s*offset-c*behind;
    }
    if(checks.every(check=>check()))return {...plan,family};
  }
  return fallback??null;
}
