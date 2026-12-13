import test from 'node:test';
import assert from 'node:assert/strict';
import {route,trawler} from '../src/tides.mjs';
import {ferryRoute,sampanRoute,seamanship} from '../src/navigation.mjs';

// Conservatively include the bow, stern and side fenders. Project onto
// each hull's local axes so a stern swinging wide also counts as a hit.
function box(p,l,w){
 const s=Math.sin(p.yaw),c=Math.cos(p.yaw),off=.5*(w*.4-.33);
 return {x:p.x+s*off,z:p.z+c*off,s,c,l:l/2+w*.2+.165,w:w*.55};
}
function gap(a,b){
 const x=a.x-b.x,z=a.z-b.z;
 const cos=Math.abs(a.s*b.s+a.c*b.c),sin=Math.abs(a.s*b.c-a.c*b.s);
 return Math.max(Math.abs(x*a.s+z*a.c)-a.l-b.l*cos-b.w*sin,Math.abs(x*a.c-z*a.s)-a.w-b.w*cos-b.l*sin,
 Math.abs(x*b.s+z*b.c)-b.l-a.l*cos-a.w*sin,Math.abs(x*b.c-z*b.s)-b.w-a.w*cos-a.l*sin);
}
const fleet=t=>[...[0,1,2,3].map(i=>box(route(t,i),trawler(i)?5.61:3.16,trawler(i)?2.46:1.64)),...[-1,1].map(s=>box(ferryRoute(t,s),5.1,2.13)),...[-1,1].map(s=>box(sampanRoute(t,s),2.28,1.05))];

test('eight boats clear each other and the lighthouse for ten hours at 10 Hz',()=>{
  let clearance=Infinity,rocks=Infinity;
  for(let n=0;n<360000;n++){
    const boats=fleet(n/10);
    for(let i=0;i<boats.length;i++){
      const a=boats[i];
      const x=-21-a.x,z=24.7-a.z;
      if(Math.abs(x)<7&&Math.abs(z)<7){
        const along=Math.max(0,Math.abs(x*a.s+z*a.c)-a.l);
        const across=Math.max(0,Math.abs(x*a.c-z*a.s)-a.w);
        rocks=Math.min(rocks,Math.hypot(along,across)-2.1);
      }
      for(let j=0;j<i;j++){
        const b=boats[j];
        if(Math.abs(a.x-b.x)>10||Math.abs(a.z-b.z)>10)continue;
        clearance=Math.min(clearance,gap(a,b));
      }
    }
  }
  assert.ok(clearance>.4, String(clearance));
  assert.ok(rocks>.6, String(rocks));
});

test('bows follow the course in both gears and taller vessels heel more',()=>{
  const paths=[...[0,1,2,3].map(i=>t=>route(t,i)),...[-1,1].flatMap(s=>[t=>ferryRoute(t,s),t=>sampanRoute(t,s)])];
  for(const path of paths){
    for(let i=0;i<7200;i++){
      const t=i/30,a=path(t),b=path(t+.001);
      const dx=b.x-a.x,dz=b.z-a.z;
      assert.ok(Math.abs(Math.sin(b.yaw-a.yaw))<.005);
      const cross=dx*Math.cos(a.yaw)-dz*Math.sin(a.yaw);
      assert.ok(Math.abs(cross)<.00001);
      const low=seamanship(path,t,.75,1),high=seamanship(path,t,1.32,1);
      assert.ok(Math.abs(high.roll)>=Math.abs(low.roll)&&Math.abs(high.roll)<.32);
    }
  }
});
