import * as T from '../node_modules/three/build/three.module.js';
import {random} from './village.mjs';

// Two highs per lunar day. The smaller solar constituent reinforces
// the lunar one at new/full moon. Phase is local to this fictional inlet.
export function harborTide(date){
  const days=(+date-Date.UTC(2000,0,6,18,14))/86400000;
  const solar=4*Math.PI*days,lunar=solar-4*Math.PI*days/29.53059;
  return {height:.76*Math.sin(lunar)+.24*Math.sin(solar),
    flow:.76*Math.cos(lunar)+.24*Math.cos(solar)};
}

// One seamless directional spectrum. Integer wave vectors close exactly at
// the tile edges. Store both derivatives and elevation, plus a separate
// short-wave field for breaking crests. Mipmaps filter distant chop.
export function waveTexture(){
  const size=256,mask=size-1,r=random(79381);
  const field=new Float32Array(size*size*4);
  const sine=Float32Array.from({length:size},(_,i)=>Math.sin(2*Math.PI*i/size));
  for(let k=0;k<64;k++){
    const spray=k>=44;
    const length=spray?19+55*r():4+17*r()**2;
    const direction=(r()+r()-1)*(spray?3.14:1.04);
    const dx=Math.round(length*Math.sin(direction)),dz=Math.round(length*Math.cos(direction));
    const start=Math.floor(r()*size),gain=(.5+r())/Math.sqrt(length);
    for(let z=0,n=0;z<size;z++){
      for(let x=0,j=start+z*dz;x<size;x++,n+=4,j+=dx){
        const h=sine[j&mask];
        if(spray){field[n+3]+=h;continue;}
        const slope=sine[(j+size/4)&mask]*gain/length;
        field[n]+=dx*slope;
        field[n+1]+=dz*slope;
        field[n+2]+=h*gain;
      }
    }
  }
  const variance=[0,0,0,0];
  for(let i=0;i<field.length;i++)variance[i%4]+=field[i]**2;
  const scales=variance.map(sum=>size*42/Math.sqrt(sum));
  const bytes=new Uint8ClampedArray(field.length);
  for(let i=0;i<field.length;i++)bytes[i]=128+scales[i%4]*field[i];
  const texture=new T.DataTexture(new Uint8Array(bytes.buffer),size,size);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

export const oceanFields=`
uniform sampler2D waves;
uniform vec4 coasts[50];
uniform float backRow;
uniform float current,windClock;

float bankDistance(vec2 p){
  float row=clamp(p.y/1.07+28.,0.,48.999);
  int i=int(row);
  vec4 edges=mix(coasts[i],coasts[i+1],fract(row));
  vec2 bank=p.x<0.?edges.xy:edges.zw;
  float offset=max(bank.x-abs(p.x),abs(p.x)-bank.y);
  float end=max(-30.495-p.y,p.y-23.005);
  return length(max(vec2(offset,end),0.));
}
float quayDistance(vec2 p){
  float row=clamp(floor(p.y*.1)*10.+5.,backRow,5.);
  vec2 halfPier=vec2(4.95,3.91);
  float flank=length(max(abs(vec2(abs(p.x)-12.,p.y-row))-halfPier,0.));
  float middle=length(max(abs(p-vec2(0.,min(-5.,row)))-halfPier,0.));
  return min(flank,middle);
}
vec4 seaSample(vec2 p){return (texture2D(waves,p)-.502)*3.04;}

// One impact per jittered cell. Its entire expanding ring fits in
// that cell so no neighbour search, particles or framebuffer is needed.
float impacts(vec2 p,float pixel){
  if(storm<.025||pixel>.105)return 0.;
  vec2 cell=mat2(.8,.6,-.6,.8)*p*1.82;
  vec2 id=floor(cell);
  float seed=fleck(id);
  float tick=clock*(1.21+.61*seed)+fleck(id+52.);
  float age=fract(tick);
  id+=floor(tick);
  vec2 center=.28+.44*vec2(fleck(id+6.),fleck(id-17.));
  float r=length(fract(cell)-center);
  float w=.021+pixel*1.45;
  float ring=1.-smoothstep(.0,w,abs(r-.25*age));
  return ring*(1.-age)*smoothstep(0.,.12,age)*(1.-smoothstep(.022,.105,pixel))
    *smoothstep(0.,.2,storm-fleck(id+13.)*1.48);
}
`;

export const oceanSurface=`
  float shore=min(bankDistance(p),max(0.,length(p-source.xz)-1.86));
  float quay=quayDistance(p);
  float sheltered=1.-smoothstep(1.,10.,min(quay,shore));
  float sea=smoothstep(11.,29.,p.y)+smoothstep(41.,56.,abs(p.x))+smoothstep(26.,44.,-p.y);
  float openSea=clamp(sea,0.,1.)*(1.-.82*sheltered);
  float light=day*(1.-.42*storm);
  vec3 eye=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(cameraPosition-pos);
  float grazing=pow(1.-clamp(eye.y,0.,1.),3.);
  float footprint=max(length(dFdx(p)),length(dFdy(p)));
  float detail=1.-smoothstep(.12,1.25,footprint);
  float haze=smoothstep(65.,320.,length(cameraPosition-pos))*(isOrthographic?0.:smoothstep(.12,1.,footprint));
  // The long drift bends the shorter wave fronts in independent directions.
  float breeze=dune(p*.074+vec2(.031,-.012)*clock);
  vec4 drift=seaSample(p*.0047+vec2(.001,.002)*clock);
  // Wrap long swell around both points of land. At slack water the
  // lee eddies fade before reappearing at the opposite end of the bank.
  float side=sign(p.x);
  float shelf=(1.-smoothstep(2.,17.,shore))*smoothstep(14.,24.,abs(p.x));
  vec2 bend=vec2(abs(p.x)-31.,p.y-(current>0.?-33.:25.));
  float wake=abs(current)*max(0.,1.-dot(bend,bend)*.005);
  float curl=wake*wake*(1.6+.4*sin(clock*.54+side));
  vec2 eddy=vec2(-side*bend.y,bend.x)*curl;
  vec2 warped=p+.69*drift.xy+eddy;
  warped.y+=shelf*(2.8*tide+.9*drift.z);
  float run=shore+.51*drift.x+.32*drift.z;
  float front=run*1.32+windClock*1.48+.21*p.y;
  float roller=sin(front);
  float sets=shelf*(.55+.45*sin(.49*front+.28*p.y+drift.y));
  vec4 swell=seaSample(warped*.016+vec2(.003,.022)*windClock);
  vec4 crossSea=seaSample(mat2(.79,.61,-.61,.79)*warped*.038+vec2(-.005,.033)*windClock);
  vec4 chop=seaSample((p+.127*swell.xy+.17*eddy)*.087+vec2(.008,.054)*windClock);
  vec4 silk=seaSample(mat2(.92,-.39,.39,.92)*(p+.06*crossSea.xy)*.219+vec2(.014,.084)*windClock);
  float wind=max(.18,.5+.71*breeze+.23*drift.z)*(.53+.54*openSea)*(1.+.73*storm);
  vec2 slope=(swell.xy*.57+crossSea.xy*.59+chop.xy*.43+silk.xy*.24)*wind;
  float rain=impacts(p,footprint);
  slope+=vec2(side,.25)*roller*sets*(.38+.39*storm)+rain*chop.xy;
  // Keep small wavelets visible between broad swells. At grazing angles
  // blend toward a sky-facing glint on the facets that tilt away.
  vec2 facets=(chop.xy*.65+silk.xy*.55)*(.4+.6*min(1.,wind));
  float skyFacing=dot(facets,eye.xz);
  float a=slope.y,b=chop.y*.65+silk.y*.35,c=slope.x;
  float level=.52*swell.z+.29*crossSea.z+.13*chop.z+.06*silk.z;
  float silt=.57*dune(p*.16+.33*drift.xy)+.43*dune(p*.043);
  float shallow=1.-smoothstep(.15,6.9,shore+1.55*(silt-.5));
  float channel=1.-smoothstep(0.,3.8,quay);
  float depth=smoothstep(3.,23.,min(shore,quay)+5.*(silt-.5));
  vec3 deep=mix(vec3(.002,.014,.056),vec3(.008,.086,.173),day);
  vec3 harbor=mix(vec3(.004,.036,.091),vec3(.013,.232,.302),day);
  vec3 lagoon=mix(vec3(.008,.065,.105),vec3(.052,.427,.39),day);
  vec3 col=mix(harbor,deep,depth);
  col=mix(col,lagoon,max(shallow,channel*.46)*(.75+.39*silt));
  // Long ribbons of suspended sand and aerated water trace the flow.
  float seam=abs(sin(.95*run+.31*eddy.y+.62*swell.z+.26*crossSea.x+.14*p.y+3.*tide));
  float ribbon=(1.-smoothstep(.02,.42,seam))*shelf*abs(current);
  col*=1.+sets*roller*.22+.24*wake*drift.y;
  col+=vec3(.022,.124,.11)*(ribbon+.42*wake)*(.14+.86*day);
  col*=max(.38,1.+.36*(silt-.5)+.136*level+.18*dot(slope,vec2(-.46,.88)));
  float relief=(skyFacing*.86+.52*silk.z)*detail*(.27+.73*day)*(.42+.58*wind);
  col+=max(-col*.53,vec3(.015,.052,.072)*relief);
  // Sunlit caustic threads only reach the seabed on the shallow shelves.
  float focus=1.-smoothstep(.015,.16+footprint,abs(crossSea.z+.39*chop.z));
  col+=vec3(.069,.145,.11)*focus*shallow*shallow*detail*light*(1.-cloud);
  col*=1.-.48*storm;
  col*=1.-.28*(cloud-storm);
  vec3 sky=mix(vec3(.024,.044,.113),vec3(.21,.46,.65),light);
  col=mix(col,sky,clamp((.34-.21*skyFacing*detail)*grazing+.2*haze,0.,.81));
  vec2 uv=clip.xy/clip.w*.5+.5;
  vec2 right=vec2(viewMatrix[0].x,viewMatrix[2].x);
  vec2 displacement=vec2(dot(right,slope),dot(vec2(-right.y,right.x),slope));
  // Fine capillary waves break up mirror images near the waterline.
  vec2 fine=seaSample(p*1.08+vec2(.027,.106)*clock).xy;
  displacement+=fine*grazing*detail*.53;
  // Reflect through the same moving wave field as the crests and glints.
  // Project after combining world-space slopes so ripples stay put in a pan.
  vec2 across=vec2(-right.y,right.x);
  float rough=clamp(.21+.57*wind+.27*storm+.18*openSea,0.,1.);
  vec2 normalXZ=slope+facets*(.42+.48*rough)+fine*.09*detail;
  vec2 tilt=vec2(dot(right,normalXZ),dot(across,normalXZ));
  float pixels=clamp(.87/max(.001,length(dFdx(p))),7.,64.);
  vec2 offset=tilt*inversesqrt(1.+dot(tilt,tilt));
  vec2 q=uv+texel*pixels*offset*vec2(.55,1.19+.72*grazing)*detail*(.43+.57*rough);
  // Spread the same five taps along the disturbed reflection. Rougher
  // water stretches the lanterns into streaks and scatters more light.
  vec2 d=texel*vec2(1.1+rough,1.2+rough*3.7+grazing);
  vec2 skew=vec2(d.x,.54*d.y);
  vec2 streak=vec2(-d.x*.44,d.y*1.48);
  vec3 reflected=texture2D(reflection,q).rgb*.28;
  reflected+=.21*(texture2D(reflection,q+skew).rgb+texture2D(reflection,q-skew).rgb)
    +.15*(texture2D(reflection,q+streak).rgb+texture2D(reflection,q-streak).rgb);
  float glimmer=clamp(.9+.48*skyFacing*detail-.24*rough-.22*rain,.21,1.21);
  col+=reflected*(.41+.19*grazing)*glimmer;
  col=max(col,vec3(.002,.008,.018));
  // Broken windward crests, with a little aerated wash around the rocks.
  float froth=.46*crossSea.w+.32*chop.w+.22*silk.w;
  float steep=smoothstep(.24,1.31,level+.21*wind+.21*storm);
  float crest=chop.z+.48*silk.z+.42*froth;
  float breaker=steep*smoothstep(.51,1.36,crest+.42*storm);
  breaker*=.38+.62*smoothstep(-.25,.68,froth+.63*silk.z);
  float lace=(1.-smoothstep(.02,.73,shore))*smoothstep(.32,1.26,level+.64*froth+.29*storm);
  float foam=detail*max(lace*.62,breaker*(.04+.23*openSea+.61*storm));
  float spilling=smoothstep(.69,1.18,roller+.17*froth+.1*chop.z)*sets;
  foam=max(foam,detail*spilling*(.22+.5*storm)*(1.-smoothstep(1.,8.,shore)));

  col=mix(col,mix(vec3(.12,.22,.31),vec3(.78,.92,.94),light),foam*.82);
  col+=vec3(.41,.56,.96)*flash*(.25+.38*foam+.09*a);
  float silver=smoothstep(.56,1.45,displacement.y+.23*b+.14*silk.w)*detail;
  float sunBand=exp(-pow(abs(uv.x-sunX+.022*c)*6.4,2.));
  float glitter=smoothstep(1.13,1.58,displacement.y*.61+.69*skyFacing+.38*b+.54*silk.y+.23*silk.w);
  float spark=smoothstep(.43,1.34,silk.z+.49*froth);
  col+=vec3(.92,.94,.82)*glitter*(.035+.71*sunBand)*(.16+.84*spark)*detail*light*(1.-cloud);
  col+=vec3(.19,.35,.41)*detail*smoothstep(.76,1.52,skyFacing+.66*silk.z)*(.12+.31*wind)*(.19+.81*day);
  col+=vec3(.15,.28,.49)*silver*moon*(.14+1.58*exp(-pow(abs(uv.x-moonX+.018*a)*9.,2.)))*(1.-day)*(1.-cloud);
  float dusk=glow*(1.-cloud);
  float band=exp(-pow(abs(uv.x-sunX+.019*a+.013*b)*11.,2.));
  col=mix(col,col*vec3(1.5,.61,.82)+vec3(.122,.026,.045),dusk);
  col+=dusk*band*vec3(1.,.44,.11)*(.16+silver*1.78)*(.22+uv.y*uv.y);
`;

