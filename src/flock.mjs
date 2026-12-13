// Harbor coordinates. The first four caps sit on the inner edges of the
// two piers, the fifth on the market side of the west pier.
export const perches=[[-7.88,10.72],[7.88,12.44],[-10.12,12.44],[7.88,10.72],[-7.88,12.44]];
export const capHeight=i=>2.28+.14*(i%3);
const {sin,cos,abs}=Math;
const ease=(x,a,b)=>{
  const u=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return u*u*(3-2*u);
};
export function flightWanted(i,day,storm){
  return day>[.15,.22,.29,.37,.46][i] && storm<[.88,.68,.49,.38,.21][i];
}

// A moving chevron opens into separate, drifting circuits. Delay each
// follower along the curve so the V banks with the leader through turns.
export function circuit(i,t){
  const side=[0,-1,1,-1,1][i],rank=Math.ceil(i/2);
  const spread=ease(sin(.097*t+i*.13),-.54,.72);
  const lag=rank*.235+side*.044+.035*sin(t*.31+i);
  const a=t*.166-lag-spread*(rank*.4+side*.22+.15*sin(t*.18+i))+.06*sin(t*.09);
  const lateral=side*rank*1.65+.35*sin(.24*t+i*2)+spread*1.45*cos(.32*t+i);
  const x=(10.8+lateral)*sin(a);
  const raw=16.8+(6.4+.5*lateral)*cos(a)+spread*.75*sin(t*.23+i);
  // Keep the low part of the circuit over the inlet. The two nearest
  // project islands start at |x|=7 and end at z=9.1, including their quays.
  const z=raw-3.6*Math.exp(-x*x/18)*(1-ease(raw,11,18));
  const y=5.95+.42*sin(2*a+.4)+.23*sin(.83*t+i)+.19*rank
    +spread*.77*sin(.51*t+2*i)-ease(z,17,24)*1.52;
  return {x,y,z};
}

// Choose from the airborne flock at the moment the fish breaks the surface.
// Vary the encounter by voyage but keep it identical across frame rates.
function noticeCatch(states,trip,owner,location,day,storm){
  const roll=(trip*.618034+.035)%1;
  if(!states[owner].fishing||trip%3===1||storm>=.18||roll>.59)return [];
  return states.map((s,i)=>({i,d:Math.hypot(s.x,s.z-location)}))
    .filter(({i,d})=>i!==owner&&states[i].u===1&&flightWanted(i,day,storm)&&d<15)
    .sort((a,b)=>a.d-b.d).slice(0,roll<.2?2:1)
    .map(({i},k)=>({i,at:11.65+1.62*k,side:(k?-1:1)*(trip%2?-1:1)}));
}

export function flock(){
  let watched=-1,passes=[];
  const states=perches.map(()=>({}));
  return (i,t,dt,day,storm,reduced=false)=>{
    const s=states[i],goal=Number(flightWanted(i,day,storm));
    const [px,pz]=perches[i],cap=capHeight(i);
    if(s.u===undefined||reduced){
      s.u=s.goal=goal;s.delay=0;s.bank=0;s.pitch=0;
    }
    if(s.goal!==goal){
      s.goal=goal;s.delay=.26+(goal?i:4-i)*.81;
    }
    s.delay-=dt;
    const trip=Math.floor(t/24),age=t-trip*24,owner=(trip*3+1)%5;
    const location=10.2+3.2*sin(trip*2.4+.6);
    if(watched!==trip&&age>=8){
      watched=trip;
      passes=age<8.5&&!reduced?noticeCatch(states,trip,owner,location,day,storm):[];
    }
    const encounter=watched===trip&&!reduced?passes:[];
    const raid=encounter.find(pass=>pass.i===i);
    const diving=raid&&age<raid.at+5;
    if(s.delay<=0&&!s.fishing&&!diving)s.u+=Math.sign(goal-s.u)*Math.min(abs(goal-s.u),dt/(7.8+i*.39));
    const u=s.u,route=circuit(i,t),join=ease(u,.22,1);
    let x=px+(route.x-px)*join;
    let z=pz+(route.z-pz)*join+(pz>12?.54:-.35)*sin(Math.PI*ease(u,0,.68));
    const perchY=cap+.173*(1.05+.07*(i%3));
    let y=perchY+(5.7-perchY)*ease(u,0,.34)+(route.y-5.7)*join;
    // Only one bird fishes at a time. The middle of the channel
    // stays free of the ferries, fishing nets and sculling routes.

    if(s.trip!==trip){
      s.trip=trip;
      s.fishing=age<.5 && i===owner && goal && storm<.18 && u===1 && !reduced;
    }
    let dive=0,fold=0,catchSize=0,swallow=0,surface=0,splash=-1,bubbles=-1;
    let guard=0,snatch=0,flutter=0,scatter=-1;
    if(diving){
      const d=age-raid.at;
      const close=ease(d,-3.6,-.48)-ease(d,.72,5);
      // Cross the bow of the swimmer, tuck the wings for the grab and
      // flare up the channel before turning back out over the boats.
      const skim=Math.max(-1.65,Math.min(1.4,d));
      const lane=raid.side*(.2-.44*skim);
      x+=(lane-x)*close;
      z+=(location+.51*(age-7)+.89-2.15*skim-z)*close;
      const dip=ease(d,-1.95,0)-ease(d,0,1.35);
      y+=(4.8-4.29*dip-y)*close;
      snatch=ease(d,-.4,-.04)-ease(d,.05,.34);
      flutter=ease(d,.03,.31)-ease(d,.91,1.8);
      fold=.32*snatch;
    }
    if(s.fishing){
      const delay=encounter.length?encounter.at(-1).at-8.23:0;
      const meal=age-Math.min(delay,Math.max(0,age-8.55));
      for(const pass of encounter){
        const d=age-pass.at;
        const duck=ease(d,-.54,.08)-ease(d,.1,.87);
        guard+=pass.side*duck;
        flutter+=ease(d,-.22,.1)-ease(d,.25,.72);
        if(d>=-.12&&d<1.14)scatter=d+.12;
      }
      const hunt=trip%3!==1;
      const approach=ease(age,0,6)-ease(age,13+delay,22.9);

      x+=(.18*sin(age*.93)-x)*approach;
      z+=(location+.51*(age-7)-z)*approach;
      const down=ease(age,3,6.8),up=ease(meal,11.7,14.6);
      const afloat=down-up;
      const bob=.066+.026*sin(4*age+i);
      y+=(bob-y)*afloat;
      if(hunt){
        const plunge=ease(age,5.65,6.9),rise=ease(age,7.32,8.15);
        y+=1.45*(ease(age,3,5.65)-plunge)-.76*(plunge-rise);
        dive=1.14*(ease(age,5.38,6.68)-ease(age,6.85,7.48))-.53*(ease(age,7.3,7.73)-ease(age,7.85,8.39));
        swallow=ease(meal,9.16,9.68)-ease(meal,9.89,10.31);
        catchSize=ease(age,7.42,7.78)-ease(meal,9.45,9.92);
        bubbles=age-6.39;
      }
      fold=ease(age,hunt?5.96:6.1,6.72)-ease(meal,11.38,11.95);
      fold*=1-.62*flutter;
      surface=afloat;
      splash=age-(hunt?6.32:6.6);
      if(delay&&age>11.45)splash=meal>=11.45?meal-6.32:-1;
      if(age>=22.9)s.fishing=false;
    }
    // Apply the same clearance during landing and fishing transitions.
    const edge=11.05-5*Math.exp(-x*x/12);
    z+=(Math.hypot(z-edge,.9)-(z-edge))*.5*ease(u,0,.34);
    // Yield vertically to earlier birds crossing the same patch of air.
    // The wider approach radius eases the climb ahead of the wing tips.
    const altitude=y;
    for(let j=0;j<i;j++){
      const other=states[j];
      if(other.y===undefined)continue;
      const distance=Math.hypot(x-other.x,z-other.z);
      const overlap=1-ease(distance,1.45,3.8);
      const climb=Math.max(0,other.y+.94-altitude);
      y=Math.max(y,altitude+climb*overlap*ease(altitude,3.2,4.8)*ease(other.y,3.2,4.8));
    }
    const lift=y-altitude;
    s.lift=s.lift===undefined?lift:s.lift+Math.min(1,dt*5)*(lift-s.lift);
    y=altitude+s.lift*ease(altitude,2.9,4.25);
    const dx=x-s.x,dz=z-s.z,dist=Math.hypot(dx,dz);
    const heading=dist>.00001?Math.atan2(dx,dz):u===0?Math.sign(-px)*.76+.13*sin(t*.8+i):s.yaw??0;
    const yaw=s.yaw??heading,turn=Math.atan2(sin(heading-yaw),cos(heading-yaw));
    const blend=1-Math.exp(-dt*5);
    s.yaw=yaw+turn*blend;
    s.bank+=(-.42*Math.tanh(turn*2)*join-s.bank)*blend;
    s.pitch+=((dist>.00001?-.35*Math.atan2(y-s.y,dist):0)-s.pitch)*blend;
    s.x=x;s.y=y;s.z=z;
    return {x,y,z,guard,snatch,flutter,scatter,yaw:s.yaw-.59*guard,bank:s.bank+.18*guard,pitch:s.pitch*(1-surface)+dive+.34*snatch,open:ease(u,0,.083)*(1-fold),cruise:join*(1-surface),surface,splash,bubbles,swallow,catchSize,cap};
  };
}
