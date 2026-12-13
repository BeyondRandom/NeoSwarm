import {T} from './geometry.js';

// A ribbon sampled backwards along the vessel track. Each section retains
// its launch position while the pressure fronts widen and the foam disperses.
export function wakeTrail(world,length,width){
  const rows=56,step=.145;
  const geometry=new T.PlaneGeometry(1,1,1,rows);
  const positions=geometry.attributes.position;
  const field=new T.BufferAttribute(new Float32Array(positions.count*3),3);
  geometry.setAttribute('wake',field);
  const material=new T.ShaderMaterial({
    uniforms:{night:{value:0},clock:{value:0},beam:{value:width}},
    depthWrite:false,transparent:true,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`attribute vec3 wake; varying vec3 flow;varying vec2 p;
      void main(){p=position.xz;flow=wake;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 flow;varying vec2 p;uniform float clock,beam,night;
    float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float age=flow.y,energy=flow.z;
      vec2 q=p+vec2(.05*clock,-.08*clock);
      float n=noise(q*3.2)*.53+noise(q*8.8+clock*.14)*.31+noise(q*20.)*.16;
      float x=abs(flow.x+.32*(n-.5));
      float edge=beam*.44+age*.33;
      float arc=edge-x+.14*sin(3.2*age+4.*n);
      float wave=pow(.5+.5*cos(12.*arc-3.6*age+3.*n),4.);
      float crest=wave*smoothstep(-.23,.18,arc)*(1.-smoothstep(.25,1.2,arc));
      float flank=exp(-pow(abs(x-edge)/(.14+.025*age),2.));
      float roll=.5+.5*cos(13.*(edge-x)+n*4.-age*1.9);
      float churn=exp(-x*x/(.17+age*.12))*exp(-age*.32);
      float spray=flank*.71+crest*.94+churn*1.18+roll*.48*(1.-smoothstep(edge-.35,edge+.17,x));
      float foam=smoothstep(.29,.94,n*spray+.17*n);
      float fade=energy*(1.-smoothstep(.25,8.,age));
      float alpha=fade*(foam*.94+.21*flank+.27*crest+.2*(1.-smoothstep(.1,edge,x)));
      float plankton=night*smoothstep(.45,.77,n)*(.55+.45*sin(n*29.+clock*2.));
      vec3 tint=mix(vec3(.06,.4,.5),vec3(.91,.99,1.),foam);
      gl_FragColor=vec4(mix(tint,vec3(.04,1.,1.),plankton),min(.94,alpha*(1.+plankton*2.)));
      #include <colorspace_fragment>
    }`
  });
  const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;world.add(mesh);
  return (time,path,day=0)=>{
    material.uniforms.night.value=1-day;
    material.uniforms.clock.value=time;
    let prev=path(time),moving=false;
    for(let j=0;j<=rows;j++){
      const age=j*step,next=path(time-age-step);
      const dx=prev.x-next.x,dz=prev.z-next.z;
      const speed=Math.hypot(dx,dz)/step;
      const power=T.MathUtils.smoothstep(speed,.08,1.06);
      moving ||= power>0;
      const yaw=speed>.01?Math.atan2(dx,dz):prev.yaw;
      const sin=Math.sin(yaw),cos=Math.cos(yaw);
      const stern=length*.5+.28,spread=width*.57+age*.34+.43;
      for(let k=0;k<2;k++){
        const offset=(k?1:-1)*spread;
        positions.setXYZ(j*2+k,prev.x-sin*stern+cos*offset,.021,prev.z-cos*stern-sin*offset);
        field.setXYZ(j*2+k,offset,age,power);
      }
      prev=next;
    }
    mesh.visible=moving;positions.needsUpdate=field.needsUpdate=true;
  };
}
