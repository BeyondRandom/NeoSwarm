import {progress} from './tides.mjs';

export const sailing=122,boarding=71;
export function ferryClock(time,side){
  const u=(time+(side<0?sailing/2:0))%sailing;
  return u<0?u+sailing:u;
}
export function trailHeight(z){
  return .43+1.02*progress(9.2-z,0,4.7)+.76*progress(1-z,0,4.5);
}
export function trailX(z,side){
  return 19.23+.31*Math.sin((9.5-z)*.59)*side;
}

// Coordinates use distance from the center of the inlet. The left bank mirrors X.
export function excursion(slot,side,festival=false){
  const solo=slot===3;
  const points=[];
  function add(x,y,z){
    const last=points.at(-1);
    const d=last?last.d+Math.hypot(x-last.x,y-last.y,z-last.z):0;
    points.push({x,y,z,d});
  }
  add(7.06,.65,11.66);add(7.85,.44,11.66);
  add(8.58,.43,11.66);add(8.88,.43,11.52);add(9,.43,11.2);
  add(9,.43,10.19);add(9.14,.43,9.9);add(9.49,.43,9.73);
  add(18.54,.43,9.73);add(side>0?18.84:18.97,.43,9.64);
  const end=solo?7.5:-5.5;
  for(let k=0;k<=Math.round((9.5-end)*4);k++){
    const z=9.5-k*.25;
    // Pass farmers on the water side, easing back to center before the gate.
    const passing=.39*progress(3.8-z,0,1.1)*progress(z+1.5,0,1);
    add(trailX(z,side)-Math.max(passing,side>0?.39*progress(z,1,2.25):0),trailHeight(z),z);
  }
  if(solo){
    add(19.88,trailHeight(7.5),7.5);add(21.78,trailHeight(7.5),7.5);
  }
  // The western guide leads the group across the stone causeway to the temple.
  if(!solo&&side<0)add(21.86,trailHeight(end),end);
  // Overflow passengers queue inside the forward cabin. They emerge through
  // its door onto the cleared deck and re-enter in reverse order.
  const cabin=slot>=4;
  const seat=cabin?1.95:slot<2?.65:1.48;
  const lag=solo?0:(cabin?slot-1:slot)*1.39;
  const limit=points.at(-1).d-lag;
  const speed=solo?1.04:1.19;
  const start=solo?(festival?12.4:8.5):2.3+(lag+.65-seat)/speed;
  const arrive=start+(limit+seat)/speed;
  const leave=solo?34:39.8;
  const finish=leave+(limit+seat)/speed;
  function sample(d){
    if(d<=0){
      if(cabin)return {x:7.06+Math.max(-.65,d),y:.65,z:11.66+Math.min(0,d+.65)};
      const u=Math.min(1,-d/seat);
      return {x:7.06-seat*u,y:.65,z:11.66+(slot%2?1:-1)*.42*Math.min(1,u*seat/.55)};
    }
    let k=1;
    while(k<points.length-1&&points[k].d<d)k++;
    const a=points[k-1],b=points[k],u=(d-a.d)/(b.d-a.d);
    return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z:a.z+(b.z-a.z)*u};
  }
  return t=>{
    const d=Math.max(-seat,Math.min(limit,(t-start)*speed-seat,limit-(t-leave)*speed));
    const pos=sample(d),a=sample(Math.max(-seat,d-.25)),b=sample(Math.min(limit,d+.25));
    const yaw=Math.atan2(side*(b.x-a.x),b.z-a.z);
    const stop=progress(t,arrive-.32,arrive+.55)-progress(t,leave-.55,leave+.32);
    const walk=(progress(t,start,start+.29)-progress(t,arrive-.28,arrive))+
      (progress(t,leave,leave+.29)-progress(t,finish-.29,finish));
    // Turn to the scenery while stopped, then face the return path.
    // Face the temple garden or the east bank cherries for spring photos.
    const cherryZ=side<0?-5.5:pos.z<-.7?-5.7:5.97;
    const hanami=Math.atan2(side*((side<0?25.25:22)-pos.x),cherryZ-pos.z);
    const look=solo?side*1.14:festival&&slot?hanami:side<0?(slot===0?1.37:-1.57):slot===0?-.31:-1.52;
    const turn=(from,to,u)=>from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*u;
    let facing=turn(yaw,look,progress(t,arrive-.3,arrive+.49));
    facing=turn(facing,yaw+Math.PI,progress(t,leave-.54,leave+.22));
    const deck=1-progress(d,-.08,.68);
    return {...pos,x:side*pos.x,deck,walk,stop,facing,d,finish,arrive,leave,start};
  };
}
