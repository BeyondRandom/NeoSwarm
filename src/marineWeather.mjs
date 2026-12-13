import {progress} from './tides.mjs';
import {intensity} from './sky.js';

function sample(n){
  const v=Math.sin(n*127.1+311.7)*43758.5453;
  return v-Math.floor(v);
}

// Blend neighboring marine layers around midnight. Each simulated day
// has a persistent air mass, independent of the shorter passing showers.
function layer(n,h){
  const type=sample(n),humid=sample(n+917);
  const dry=type<.31;
  const low=type<.18;
  const morning=1-progress(h,6+humid*2,10+humid*3);
  const evening=progress(h,18,23);
  const mist=progress(humid,.28,.84)*(.55+.45*progress(h,2,5))*morning;
  return {
    rain:dry?0:1,
    cloud:low?.93:dry?.04:type<.48?.58:.09,
    fog:Math.max(low?.31+.44*humid:0,mist,evening*.74*progress(sample(n+211),.35,.82))
  };
}

export function marineWeather(time,setting,date){
  if(setting && setting!=='auto'){
    const rain=intensity(time,setting);
    const fog=setting==='fog'?.94:setting==='squall'?.85:0;
    return {rain,fog,cloud:Math.max(rain,setting==='overcast'?1:fog*.68)};
  }
  const days=+date/86400000+9/24;
  const n=Math.floor(days),h=(days-n)*24;
  const a=layer(n,h);
  if(h<1||h>23){
    const offset=h<1?-1:1,b=layer(n+offset,h-offset*24);
    const blend=.5*(1-progress(Math.min(h,24-h),0,1));
    for(const key of ['rain','fog','cloud'])a[key]+=(b[key]-a[key])*blend;
  }
  const rain=a.rain*intensity(time,'auto');
  const bank=.81+.13*Math.sin(time*.071+n)+.06*Math.cos(time*.17);
  const wetMist=progress(sample(Math.floor(time/226)+77),.42,.83)*progress(rain,.18,.76);
  const fog=bank*Math.max(a.fog,wetMist);
  return {rain,fog,cloud:Math.max(a.cloud*bank,rain,progress(rain,0,.42)*.73,fog*.66)};
}

// Decide once per sailing slot. Cancel the entire slot so surviving
// vessels keep their separated lanes and normal return times.
export function sailingPermit(id,large){
  let last,allowed=true;
  return (slot,rain,fog)=>{
    if(last!==slot){
      last=slot;
      const risk=progress(rain+.37*fog,.63,1.03);
      allowed=sample(slot*31+id+137)>=risk*(large?.65:.96);
    }
    return allowed;
  };
}
