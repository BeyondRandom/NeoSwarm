import {random} from './village.mjs';
import {progress} from './tides.mjs';

const size=208;
const next=random(33297);
const noise=Float32Array.from({length:65536},()=>next());
function sample(x,y){
  const i=Math.floor(x),j=Math.floor(y);
  const a=progress(x-i,0,1),b=progress(y-j,0,1);
  const k=i+256*j;
  return (1-b)*(noise[k&65535]*(1-a)+noise[(k+1)&65535]*a)+b*(noise[(k+256)&65535]*(1-a)+noise[(k+257)&65535]*a);
}
function fbm(x,y){
  return sample(x,y)*.49+sample(2*x,2*y)*.26+sample(4*x,4*y)*.15+sample(8*x,8*y)*.1;
}
function surface(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}

// Near-side basalt plains, highlands and impact ejecta. Build once, then
// relight the relief along the terminator as the moon waxes and wanes.
export function lunarSurface(){
  const c=surface(size,size),ctx=c.getContext('2d'),pixels=ctx.createImageData(size,size);
  const plains=[[-.28,-.36,.32,.29],[-.62,-.06,.27,.47],[-.35,.24,.23,.14],
    [.24,-.29,.18,.19],[.43,-.06,.23,.15],[.61,.17,.12,.13],[.73,-.29,.11,.093],
    [.03,-.02,.125,.13],[-.53,.4,.14,.12]];
  const albedo=new Float32Array(size*size),height=albedo.slice();
  for(let i=0;i<albedo.length;i++){
    const x=(i%size+.5)/size*2-1,y=(Math.floor(i/size)+.5)/size*2-1;
    const rough=fbm(x*11,y*11),grain=fbm(x*49,y*49);
    let dark=0;
    for(const [u,v,a,b] of plains){
      const d=((x-u)/a)**2+((y-v)/b)**2;
      dark=Math.max(dark,1-progress(d+1.9*(rough-.5)+.55*(grain-.5),.65,1.23));
    }
    height[i]=rough*.51+grain*.25-.15*dark;
    albedo[i]=.96-.34*dark+.32*(rough-.5)+.38*(grain-.5)+.09*(next()-.5);
  }
  for(let j=0;j<860;j++){
    const [cx,cy,r]=[ [89,168,6],[77,85,5],[150,135,4] ][j]||[next()*size,next()*size,.55+next()**4*3.7];
    const extent=j<3?r*12:r*1.6;
    for(let y=Math.max(0,Math.floor(cy-extent));y<Math.min(size,cy+extent);y++)
      for(let x=Math.max(0,Math.floor(cx-extent));x<Math.min(size,cx+extent);x++){
        const i=y*size+x,d=Math.hypot(x-cx,y-cy)/r;
        const rim=Math.exp(-((d-1)**2)*19);
        height[i]+=(.25*rim-.33*(1-progress(d,.5,1)))*Math.min(1,r/3);
        albedo[i]+=.21*rim-.11*(1-progress(d,.5,1));
        if(j<3){
          const angle=Math.atan2(y-cy,x-cx);
          albedo[i]+=.44*Math.pow(Math.abs(Math.sin(11*angle+Math.sin(angle*7))),18)*Math.exp(-d*.26);
        }
      }
  }
  let last='';
  return (fraction,tilt)=>{
    const key=Math.round(fraction*1000)+'/'+Math.round(tilt*180);
    if(key===last)return c;
    last=key;
    const sz=2*fraction-1,side=Math.sqrt(Math.max(0,1-sz*sz));
    const sx=-Math.sin(tilt)*side,sy=-Math.cos(tilt)*side;
    for(let i=0;i<height.length;i++){
      const x=(i%size+.5)/size*2-1,y=(Math.floor(i/size)+.5)/size*2-1;
      const z2=1-x*x-y*y;
      if(z2<=0)continue;
      const z=Math.sqrt(z2),dot=x*sx+y*sy+z*sz;
      const dx=height[i-1]-height[i+1]||0,dy=height[i-size]-height[i+size]||0;
      const incidence=dot+.52*(sx*dx+sy*dy);
      const value=albedo[i]*(.075+progress(incidence,-.06,.12)*(.54+.57*Math.sqrt(Math.max(0,incidence))));
      const k=i*4;
      pixels.data[k]=6+208*value;pixels.data[k+1]=10+204*value;pixels.data[k+2]=14+189*value;
      pixels.data[k+3]=255;
    }
    ctx.putImageData(pixels,0,0);return c;
  };
}

export function cirrus(){
  const c=surface(1536,192),ctx=c.getContext('2d'),im=ctx.createImageData(c.width,c.height);
  for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
    const u=x/157,v=y/12+.57*Math.sin(x/150);
    const density=fbm(u,v*.76)+.26*fbm(u*4,v*3);
    const edge=progress(density,.62,.88),k=(y*c.width+x)*4;
    im.data[k]=255-158*edge;im.data[k+1]=160-112*edge;im.data[k+2]=95+12*edge;
    im.data[k+3]=190*progress(density,.58,.85)*progress(x,0,96)*(1-progress(x,1440,1536));
  }
  ctx.putImageData(im,0,0);return c;
}
