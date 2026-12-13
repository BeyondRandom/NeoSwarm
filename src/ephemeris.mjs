import {progress} from './tides.mjs';

const lat=35,lon=135,rad=Math.PI/180;
export const daySeconds=1200;
export function harborDate(now,anchor){
  return new Date(anchor.simulated+(now-anchor.wall)*86400/(anchor.seconds===600?600:daySeconds));
}

// Rebase at the current simulated instant so speed changes never skip a sunrise.
export function setDayLength(now,anchor,mode){
  const seconds=mode==='cycle10'?600:daySeconds;
  if((anchor.seconds??daySeconds)===seconds)return anchor;
  return {wall:now,simulated:+harborDate(now,anchor),seconds,
    sunsetBase:anchor.sunsetBase??anchor.simulated};
}
export function calendar(now,astro){
  const sunset=astro.getTimes(new Date(now),lat,lon).sunset;
  return {wall:now,simulated:+sunset-32*60000};
}

// Compress an east-to-west panorama into the shallow sky over the isometric harbor.
function project(body){
  const {altitude:a,azimuth:b}=body;
  const x=.5+.41*(b/2.51)*Math.cos(Math.max(0,a)*.84);
  return {...body,x,alt:a/rad,visible:progress(a/rad,-2.5,-.3)};
}
export function heavens(date,astro,latitude=lat,longitude=lon){
  const sun=project(astro.getPosition(date,latitude,longitude));
  const moon=project(astro.getMoonPosition(date,latitude,longitude));
  const illumination=astro.getMoonIllumination(date);
  const day=progress(sun.alt,-9,11);
  const twilight=progress(sun.alt,-9,.3)*(1-progress(sun.alt,.3,14));
  return {sun,moon,day,twilight,phase:illumination.phase,fraction:illumination.fraction,
    tilt:illumination.angle-moon.parallacticAngle};
}
