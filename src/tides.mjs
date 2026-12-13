import {hash} from './village.mjs';

// Each coast is a continuous profile sampled at the existing terrain rows.
// Preserve the expansion channel, and lock the rows under the market piers.
export function shoreline(projects){
  const list=projects.slice().sort((a,b)=>String(a.key).localeCompare(String(b.key)));
  const offsets=new Float32Array(100);
  for(const side of [-1,1]){
    const waves=list.map(p=>{
      const seed=hash([side,p.key,p.plan,p.kind,p.tiers,p.bays,Math.floor(Math.log2(1+p.actions))].join('/'));
      return {phase:(seed%360)*Math.PI/180,frequency:.14+((seed>>>9)%17)/100,
        strength:p.live?1:.58};
    });
    for(let j=-28;j<=21;j++){
      const z=j*1.07;
      let delta=0;
      for(const w of waves)delta+=w.strength*Math.sin(w.phase+z*w.frequency);
      const free=Math.min(1,Math.max(0,Math.abs(z-12)-2)/5);
      offsets[(side>0?50:0)+j+28]=side*free*(.93+1.84*Math.tanh(delta/Math.sqrt(1+list.length)));
    }
  }
  return offsets;
}

export const ease=(v)=>{const x=Math.max(0,Math.min(1,v));return x*x*(3-2*x);};
export const progress=(t,a,b)=>ease((t-a)/(b-a));
export const season=84;
export const trawler=i=>i===0||i===3;
export function trip(time,i){
  const clock=time+[48,6,69,27][i],t=((clock%season)+season)%season;
  const voyage=Math.floor(clock/season);
  const outward=progress(t,0,18),inward=progress(t,32,47);
  const distance=outward-inward;
  return {t,distance,voyage,squid:trawler(i)&&(voyage+i)%3!==1,
    depth:progress(t,18,21)-progress(t,25,30),
    hoist:progress(t,25,30)-progress(t,31,34),
    landing:progress(t,48,54),sale:progress(t,66,70)};
}

// Back down a straight fairway, then turn through two quarter circles.
// The boat changes gear at their shared tangent, at zero forward speed.
const {sin,cos,PI,atan2}=Math;
// Cubic progress with specified entry and exit speeds (world units/s).
// Keep momentum through course changes. Stop only to reverse or work.
export function travel(t,start,end,length,entry,exit){
  const u=(t-start)/(end-start);
  return ease(u)+u*(1-u)*((1-u)*entry-u*exit)*(end-start)/length;
}
export function leavePier(x,z,side,run,r,t,reverse,forward){
  if(t<reverse){
    const length=run+r*PI/2;
    const s=length*progress(t,0,reverse);
    const a=Math.max(0,s-run)/r;
    return {x:x+side*r*(1-cos(a)),z:z+Math.min(run,s)+r*sin(a),yaw:PI+side*a};
  }
  const a=PI/2*travel(t,reverse,forward,PI*r/2,0,1.05);
  return {x:x+side*r*(1-sin(a)),z:z+run+r*(2-cos(a)),yaw:PI+side*(PI/2+a)};
}

// Follow the tangent through an S bend. Taper the displacement and
// slope at both ends to meet a straight dock or the next turning arc.
export function passage(u,x0,z0,x1,z1,bend){
  const wave=sin(PI*u),dz=z1-z0,dx=x1-x0;
  const x=x0+dx*ease(u)+bend*wave*wave;
  const slope=6*dx*u*(1-u)+bend*PI*sin(2*PI*u);
  return {x,z:z0+dz*u,yaw:atan2(slope,dz)};
}
export function turnAtSea(u,x,z,side,r){
  const a=PI*u;
  return {x:x+side*r*(1-cos(a)),z:z+r*sin(a),yaw:side*a};
}
export function route(time,i){
  const {voyage,t}=trip(time,i);
  const side=i<2?-1:1,outer=i%2;
  const dock=trawler(i)?18.08:16.59,x=side*(outer?16.31:12.05);
  const run=21.65-dock,r=trawler(i)?1.85:1.52;
  if(t>=47)return {x,z:dock,yaw:PI};
  if(t<7)return leavePier(x,dock,outer?-side:side,run,r,t,4.45,7);
  const phase=voyage*2.39996+i*1.73;
  const z=34.8+outer*3.2+4.25*cos(phase);
  const outward=x+side*((outer?.65:.28)+.68*sin(phase+.7));
  const radius=(outer?1.86:1.31)+.25*sin(phase*1.42);
  const back=outward+side*2*radius;
  if(t<13)return passage(travel(t,7,13,z-21.65-2*r,1.05,.83),x,21.65+2*r,outward,z,.65*sin(phase));
  if(t<18)return turnAtSea(travel(t,13,18,PI*radius,.83,0),outward,z,side,radius);
  if(t<=32)return {x:back,z,yaw:PI};
  // The western outer return bends inshore of the lighthouse rocks.
  const bend=i===1?1.13+.21*sin(phase):.52*sin(phase*1.7);
  if(t<43)return passage(travel(t,32,43,z-21.65,0,1.05),back,z,x,21.65,bend);
  return {x,z:21.65-run*travel(t,43,47,run,1.05,0),yaw:PI};
}
