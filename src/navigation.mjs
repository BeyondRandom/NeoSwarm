import {leavePier,passage,turnAtSea,progress,travel} from './tides.mjs';
import {ferryClock,boarding,sailing} from './trails.mjs';

export function ferryRoute(time,side){
  const t=ferryClock(time,side)-boarding,x=side*5.99,z=11.66;
  if(t<=0)return {x,z,yaw:Math.PI};
  if(t<14)return leavePier(x,z,-side,13.34,1.67,t,10.6,14);
  const voyage=Math.floor((time+(side<0?sailing/2:0))/sailing);
  const phase=voyage*2.4+side;
  const reach=37+4*Math.sin(phase);
  const lane=x-.42*side*(1+Math.cos(phase));
  const r=1.68+.14*Math.sin(phase*2);
  if(t<23)return passage(travel(t,14,23,reach-28.34,1.05,.72),x,28.34,lane,reach,-side*.38);
  if(t<30)return turnAtSea(travel(t,23,30,Math.PI*r,.72,.72),lane,reach,-side,r);
  if(t<41)return passage(travel(t,30,41,reach-25,.72,1.5),lane-side*r*2,reach,x,25,side*.22);
  return {x,z:25-13.34*travel(t,41,51,13.34,1.5,0),yaw:Math.PI};
}

// A long loop for the scullers. Slowly varying the reach and beam
// changes where they turn without a discontinuity at the end of a lap.
export function sampanRoute(time,side){
  const rate=side===1?.091:.077;
  const theta=time*rate+side*1.82,slow=.032*time+side;
  const a=theta-.29*Math.sin(2*theta),speed=rate*(1-.58*Math.cos(2*theta));
  const width=.85+.12*Math.cos(slow),reach=9.1+1.2*Math.sin(slow);
  const dx=width*Math.cos(a)*speed-.00384*Math.sin(slow)*Math.sin(a);
  const dz=reach*Math.sin(a)*speed-.0384*Math.cos(slow)*Math.cos(a);
  return {x:side*2.43+width*Math.sin(a),z:12.2-reach*Math.cos(a),yaw:Math.atan2(dx,dz)};
}

// Average the heading change across a short interval. Wrapped angles
// keep a crossing through north from producing a spurious roll.
export function seamanship(path,time,height,storm){
  const a=path(time),before=path(time-.21),after=path(time+.21);
  const dx=after.x-before.x,dz=after.z-before.z;
  const speed=Math.min(1,Math.hypot(dx,dz)/.58);
  const sign=dx*Math.sin(a.yaw)+dz*Math.cos(a.yaw)<0?-1:1;
  const delta=after.yaw-before.yaw;
  const turn=Math.atan2(Math.sin(delta),Math.cos(delta))/.42;
  const exposure=.18+.82*progress(a.z,15,24);
  const phase=time*2.19+a.x*.48+a.z*.23;
  const chop=(.017+storm*storm*.088)*exposure;
  const roll=height*(chop*(Math.sin(phase*.84)+.27*Math.sin(phase*1.42))+
    .105*speed*sign*Math.tanh(turn*1.8));
  const pitch=chop*.55*Math.cos(phase)-speed*.032*sign;
  return {speed,sign,roll,pitch,heave:chop*Math.sin(phase+.3)};
}
