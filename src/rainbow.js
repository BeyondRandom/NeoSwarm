import {progress} from './tides.mjs';

// One sunbreak per shower. Update even when the camera is looking down.
export function sunbreak(){
  let wetSince,peak=0,start=-Infinity,duration=0;
  return (time,storm,day,sun)=>{
    if(storm>=.2){
      wetSince??=time;
      peak=Math.max(peak,storm);
      if(time-wetSince>=2)start=-Infinity;
    }else if(storm<.16&&wetSince!==undefined){
      if(time-wetSince>=2){
        start=time;
        duration=21+26*peak;
      }
      peak=0;wetSince=undefined;
    }
    const age=time-start;
    if(age<0||age>=duration)return 0;
    const mist=progress(age,0,3.5)*(1-progress(age,duration*.32,duration));
    const light=sun.visible*progress(day,.44,.84)*progress(sun.alt,0,4);
    return mist*light*(1-progress(sun.alt,34,42))*(1-progress(storm,.09,.32));
  };
}

// Match the harbor's compressed sky projection. The center of the bow
// lies below the opposite horizon by the elevation of the sun.
export function bowCenter(angle,sun){
  const a=angle+Math.atan((sun.x-.5)*1.18)-Math.PI;
  return .5+Math.atan2(Math.sin(a),Math.cos(a))/1.18;
}

// Paint once at high resolution. Both bows, the darker space between
// them and the diffuse light inside the main arc share a single falloff.
export function rainVeil(){
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=1024;
  const ctx=sheet.getContext('2d');
  const band=ctx.createRadialGradient(1024,1024,0,1024,1024,1024);
  for(const [radius,color] of [
    [0,'#fffbdf00'],[31,'#fffbdf14'],[37,'#fffae82c'],[38.8,'#e4cbff49'],
    [39.35,'#aa7bee61'],[39.84,'#6b9aff74'],[40.23,'#64efeb72'],
    [40.59,'#89f48c77'],[41.04,'#fff68391'],[41.51,'#ffb35986'],
    [42,'#ff785a72'],[42.56,'#ef77602a'],[43.3,'#27375727'],
    [49.5,'#27375712'],[50.6,'#f7735219'],[51.3,'#ffbe5425'],
    [52,'#fff48c23'],[52.7,'#79e9be1e'],[53.4,'#7f98ff1a'],[54.5,'#ba92ff00']
  ])band.addColorStop(radius/56,color);
  ctx.fillStyle=band;ctx.fillRect(0,0,2048,1024);
  // Patches of dry air leave uneven legs, especially toward the horizon.
  ctx.globalCompositeOperation='destination-in';
  const patch=ctx.createLinearGradient(0,0,2048,0);
  for(const [at,a] of [[0,.22],[.13,.76],[.24,.59],[.42,1],[.54,.91],[.67,.68],[.78,.97],[.89,.42],[1,.16]])
    patch.addColorStop(at,'rgba(0,0,0,'+a+')');
  ctx.fillStyle=patch;ctx.fillRect(0,0,2048,1024);
  return sheet;
}
