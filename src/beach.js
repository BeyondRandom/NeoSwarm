import * as T from '../node_modules/three/build/three.module.js';
import {edgeTile,firstSand} from './shores.js';


const inland=j=>18+(firstSand(j)-.5)*1.04;

// Samples sit on row boundaries. Both the dry mesh and ocean evaluate
// this same broken line, including while a project changes its shape.
export function strandEdges(out,offset,surf){
  const row=i=>{
    const k=Math.max(0,Math.min(49,i));
    return 18+(edgeTile(1,k-28)+.5)*1.04+offset[50+k]+surf[50+k];
  };
  for(let i=0;i<=50;i++){
    const smooth=(row(i-2)+3*row(i-1)+3*row(i)+row(i+1))/8;
    const left=Math.max(0,i-1),right=Math.min(49,i);
    const start=Math.max(inland(left-28)+offset[50+left],inland(right-28)+offset[50+right]);
    out[i]=Math.max(start+1.68,smooth+.18*Math.sin(i*1.37),i>=20&&i<=41?41.65:0);
  }
}

export const washGLSL=`
uniform float tide;
float fleck(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}
float dune(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(fleck(i),fleck(i+vec2(1,0)),f.x),mix(fleck(i+vec2(0,1)),fleck(i+1.),f.x),f.y);
}
vec3 swash(vec3 base,float d,vec2 p){
  float z=p.y;
  float beat=clock*1.23+.43*z+.84*sin(z*1.05+clock*.37);
  float surge=.5+.5*sin(beat);
  float reach=.03+.54*tide+(.72+.31*storm)*surge*surge+.11*sin(2.85*z-clock);
  float chop=dune(p*vec2(5.,3.)+clock*.4);
  float front=d-reach+.24*(chop-.5)+.06*sin(8.*z+clock);
  float aa=clamp(fwidth(d),.012,.18);
  float flood=1.-smoothstep(-aa,.03+aa,front);
  float depth=smoothstep(-4.7,0.,d);
  vec3 shallows=mix(vec3(.023,.083,.119),vec3(.058,.49,.465),day);
  vec3 under=mix(vec3(.11,.081,.067),vec3(.63,.445,.248),day);
  vec3 wash=mix(shallows,under,.57*smoothstep(-1.6,.63,d));
  // Expose wet sand seaward of the mesh at low tide, including
  // under the transparent edge of the retreating wash.
  float exposed=smoothstep(-.11,.015,d-min(0.,.54*tide)+.05*(chop-.5));
  if(d<=0.)base=mix(base,under*(.61+.09*chop)*(1.-.37*storm),exposed);
  float ripple=sin(17.*d+z*2.4-clock*2.3+chop*6.);
  wash*=1.+.049*ripple;
  base=mix(base,wash*(1.-.35*storm),flood*depth*(.56+.44*smoothstep(-1.23,-.63,d)));
  float froth=dune(p*vec2(14.,9.)+vec2(beat,-clock*.7));
  float crest=1.-smoothstep(.014,.086+aa,abs(front));
  float lace=(1.-smoothstep(.0,.46,-front))*flood*smoothstep(.49,.81,froth+.22*chop);
  float breaker=abs(d-.54*tide+1.3-.65*sin(beat-.75)+.35*(chop-.5));
  float offshore=(1.-smoothstep(.02,.18+aa,breaker))*smoothstep(.49,.87,chop+.24*froth);
  float foam=max(crest*(.34+.66*froth),max(lace,offshore))*(.47+.5*surge);
  return mix(base,mix(vec3(.15,.18,.2),vec3(.93,.96,.88),day),foam);
}`;

export const shallowsGLSL=`
if(p.x>29. && p.x<53. && p.y> -30.495 && p.y<23.005){
  float i=clamp(p.y/1.07+28.5,0.,49.999);
  int k=int(i);
  float d=mix(beachEdge[k],beachEdge[k+1],fract(i))-p.x;
  if(d<=.001 && d> -4.7){
    float taper=smoothstep(0.,1.3,min(i,50.-i));
    col=mix(col,swash(col,d,p),taper);
  }
}`;

export function beach(parent){
  const edges=new Float32Array(51);
  const uniforms={tide:{value:0},clock:{value:0},day:{value:1},storm:{value:0}};
  const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`attribute float setback;varying float d;varying vec2 shore;
      void main(){d=setback;shore=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float clock,day,storm;
      varying float d;varying vec2 shore;
      ${washGLSL}
      void main(){
        vec2 p=shore;
        float blotch=dune(p*.82);
        float wind=p.x*14.+sin(p.y*2.1+p.x*1.2)*1.7+blotch*6.;
        float ridges=sin(wind)*.5+.5;
        float pixel=max(fwidth(p.x),fwidth(p.y));
        float grain=(fleck(floor(p*57.))-.5)*(1.-smoothstep(.012,.052,pixel));
        float grit=(dune(p*13.)-.5)*(1.-smoothstep(.05,.15,pixel));
        float wet=1.-smoothstep(.84,1.78,d-.45*tide+blotch*.48+.13*sin(p.y*3.4));
        vec3 sand=mix(vec3(.98,.735,.423),vec3(.81,.482,.233),blotch*.78);
        sand*=1.+.18*grain+.15*grit+.084*(ridges-.5)*smoothstep(.38,.79,blotch)*(1.-smoothstep(.08,.22,pixel));
        sand=mix(sand,sand*vec3(.57,.54,.53),wet);
        sand*=mix(vec3(.205,.19,.24),vec3(1.08,1.05,1.),day)*(1.-.37*storm);
        sand+=wet*.018*(1.+sin(wind+clock*.44));
        gl_FragColor=vec4(swash(sand,d,p),1.);
        #include <colorspace_fragment>
      }`});
  const geo=new T.BufferGeometry(),indices=[];
  const profile=[1.56,1.25,.92,.5,0,-.42],height=[.36,.314,.211,.092,0,-.19];
  const stride=profile.length+2;
  const xyz=new T.BufferAttribute(new Float32Array(100*stride*3),3);
  const setback=new T.BufferAttribute(new Float32Array(100*stride),1);
  for(let i=0;i<50;i++)for(let n=0;n<stride-1;n++){
    const a=i*2*stride+n,b=a+stride;
    indices.push(a,b,a+1,b,b+1,a+1);
  }
  geo.setAttribute('position',xyz);geo.setAttribute('setback',setback);geo.setIndex(indices);
  const mesh=new T.Mesh(geo,material);mesh.name='Tidal sand';parent.add(mesh);
  function reshape(offset,surf){
    strandEdges(edges,offset,surf);
    for(let i=0;i<50;i++)for(let j=0;j<2;j++){
      const edge=edges[i+j],z=(i+j-28.5)*1.07,start=inland(i-28)+offset[i+50];
      const a=(2*i+j)*stride;
      const end=i+j===0||i+j===50;
      xyz.setXYZ(a,start,-.24,z);setback.setX(a,edge-start);
      xyz.setXYZ(a+1,start,end?-.016:.36,z);setback.setX(a+1,edge-start);
      for(let n=0;n<profile.length;n++){
        xyz.setXYZ(a+n+2,edge-profile[n],end?-.016:height[n],z);setback.setX(a+n+2,profile[n]);
      }
    }
    xyz.needsUpdate=setback.needsUpdate=true;geo.boundingSphere=null;
  }
  reshape(new Float32Array(100),new Float32Array(100));
  return {edges,reshape,light(t,day,storm,tide){
    uniforms.tide.value=tide;
    uniforms.clock.value=t;uniforms.day.value=day;uniforms.storm.value=storm;
  }};
}
