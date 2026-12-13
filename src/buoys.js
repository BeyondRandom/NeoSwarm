import {T,group,batch,lamp} from './geometry.js';

const yellow=0xffb519,iron=0x223144,white=0xfff5d9;
const surface=new T.PlaneGeometry(2.2,2.2);
function marker(world,x,z){
  const root=group(world,x,0,z),float=group(root),b=batch(float);
  root.name='Quay buoy';
  // Ballasted drum. The keel stays submerged at maximum heave.
  b.tube(0,-.14,0,.64,.48,iron);
  b.tube(0,.085,0,.74,.21,yellow);
  b.tube(0,.015,0,.78,.074,iron);
  b.tube(0,.202,0,.65,.045,white);
  b.tube(0,.244,0,.55,.044,yellow);
  b.tube(0,.31,0,.29,.09,iron);
  b.tube(0,.54,0,.145,.38,yellow);
  b.tube(0,.58,0,.151,.095,white);
  for(const side of [-1,1]){
    b.box(side*.139,.421,0,.038,.352,.044,yellow).z=side*.4;
    b.rim(0,.281,side*.19,.112,.105,iron);
  }
  b.tube(0,.741,0,.295,.05,iron);
  b.tube(0,.866,0,.175,.2,0xffce45,true);
  for(const i of [-1,1])for(const j of [-1,1])
    b.tube(i*.082,.866,j*.082,.021,.2,iron);
  b.tube(0,.987,0,.261,.046,iron);
  b.tube(0,1.024,0,.19,.03,yellow);
  b.finish();
  const lens=group(float,0,.866,0);
  lamp(lens,0,0,0,1);
  const halo=lens.children[0];
  halo.material=halo.material.clone();
  halo.material.color.setHex(0xffbe36);
  // The waterline stays horizontal while the mast rolls above it.
  const ripple=new T.Mesh(surface,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{phase:{value:0},strength:{value:0}},
    vertexShader:`varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;uniform float phase,strength;
      void main(){
        float r=length(p)+.023*sin(13.*p.x+phase)*cos(9.*p.y-phase);
        float u=fract((r-.36)*1.6-phase*.15);
        float edge=clamp(fwidth(r),.022,.11);
        float crest=1.-smoothstep(0.,edge,abs(u-.5)*.625);
        float broken=.56+.44*sin(7.*p.x+phase)*cos(8.*p.y-phase);
        float fade=smoothstep(.32,.43,r)*(1.-smoothstep(.43,1.,r));
        gl_FragColor=vec4(.78,.94,1.,strength*broken*fade*crest);
      }`
  }));
  ripple.rotation.x=-Math.PI/2;ripple.position.y=.009;root.add(ripple);
  return {root,float,halo,ripple,x,z};
}

export function quayMarkers(world){
  const columns=new Map();
  return {
    fit(plots){
      for(const [x,pair] of columns){
        const back=Math.min(...plots.filter(p=>p.position.x===x).map(p=>p.position.z));
        for(const m of pair)m.z=back-6.35;
      }
    },
    extend(x,z){
      // Each quay is 9.8 wide and 8 deep. Leave the gaps between piers clear.
      if(!columns.has(x))columns.set(x,[-1,1].map(s=>marker(world,x+s*3.65,z-6.35)));
      for(const m of columns.get(x))m.z=Math.min(m.z,z-6.35);
    },
    animate(t,day,storm){
      for(const [column,pair] of columns){
        const pulse=Math.pow(.5+.5*Math.cos(1.7*t+column*.15),12);
        for(const {root,float,halo,ripple,x,z} of pair){
          const a=z*5.2+Math.sin(x*1.2+t*.48)*1.2+t*.84;
          const b=t*2.12+x*.67+z*.39,c=t*3.57-x*.84+z*.58;
          const chop=storm*storm;
          root.position.set(x+(.045+.14*storm)*Math.sin(b),0,z+(.06+.16*storm)*Math.cos(a));
          float.position.y=(.024+.045*storm)*Math.sin(a)+(.013+.043*storm)*Math.sin(b)+.032*chop*Math.sin(c);
          float.rotation.x=(.052+.15*storm)*Math.cos(a)+.084*chop*Math.cos(c);
          float.rotation.z=(.039+.17*storm)*Math.cos(b)-.062*chop*Math.cos(c);
          halo.scale.setScalar(1.25+1.15*pulse);
          halo.material.opacity=(.19+.8*pulse)*(1-.82*day*(1-storm));
          ripple.material.uniforms.phase.value=b;
          ripple.material.uniforms.strength.value=(.26+.42*storm)*(.48+.52*day);
        }
      }
    }
  };
}

