import {T,group} from './geometry.js';

export const beacon=new T.Vector3(-21,5,24.7);
export const period=36;
export function aim(time,vector){
  const angle=time*2*Math.PI/period-.62;
  return vector.set(Math.cos(angle),-.245,-Math.sin(angle)).normalize();
}

const reach=34, aperture=.158, slope=Math.tan(aperture);
// Build the shaft along lens-local +Z, with its apex at the Fresnel lens.
// The scene's Y reflection carries the complete optical assembly with it.
export function lighthouse(island){
  const lens=group(island,0,beacon.y,0);
  const light=new T.SpotLight(0xffe3ae,0,reach,aperture,.76,2);
  light.position.set(0,0,0);
  lens.add(light,light.target);light.target.position.z=1;
  // A small moving aperture on the lantern glass marks the emitting side.
  const glass=new T.Mesh(new T.CircleGeometry(.19,24),new T.MeshBasicMaterial({color:0xfffbe5}));
  glass.position.z=.531;
  lens.add(glass);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{power:{value:0},height:{value:beacon.y},slope:{value:slope},reach:{value:reach}},
    vertexShader:`
      varying vec3 entry,viewRay,vertical;
      varying float mirrored;
      void main(){
        entry=position;
        vec4 eyePos=modelViewMatrix*vec4(position,1.);
        // Transform the actual camera ray back to the rotating lens frame.
        vec3 dir=isOrthographic?vec3(0.,0.,-1.):eyePos.xyz;
        viewRay=dir*mat3(modelViewMatrix);
        mirrored=step(modelMatrix[1].y,0.);
        vertical=vec3(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y)*sign(modelMatrix[1].y);
        gl_Position=projectionMatrix*eyePos;
      }`,
    fragmentShader:`
      varying vec3 entry,viewRay,vertical;
      varying float mirrored;
      uniform float power,height,slope,reach;
      void main(){
        vec3 d=normalize(viewRay);
        // The front face supplies entry. Solve r^2 = (slope*z)^2 for
        // exit, including rays entering through the wide end of the cone.
        vec3 metric=vec3(1.,1.,-slope*slope);
        float a=dot(d*metric,d), b=dot(entry*metric,d);
        float c=min(0.,dot(entry*metric,entry));
        float disc=b*b-a*c;
        float end=d.z>0. ? (reach-entry.z)/d.z : entry.z/max(.00001,-d.z);
        if(disc>=0.){
          float root=sqrt(disc);
          if(b>0.) end=min(end,-c/(b+root));
          else if(a>.000001) end=min(end,(root-b)/a);
        }
        // Clip both views against the physical water plane before sampling.
        float h=height+dot(vertical,entry),dy=dot(vertical,d);
        float begin=0.;
        if(dy<-.00001) end=min(end,-h/dy);
        else if(dy>.00001) begin=max(0.,-h/dy);
        else if(h<0.) discard;
        if(end<=begin) discard;
        float ds=(end-begin)/16.;
        float scattering=0.;
        for(int i=0;i<16;i++){
          vec3 p=entry+d*(begin+(float(i)+.5)*ds);
          float r=max(.001,slope*p.z);
          float radial=dot(p.xy,p.xy)/(r*r);
          float profile=exp(-2.6*radial)*(1.-smoothstep(.48,1.,radial));
          float fade=smoothstep(.32,.68,p.z)*(1.-smoothstep(20.,reach,p.z));
          scattering+=profile*fade/(.33+r*(1.+.07*p.z));
        }
        float forward=1.+.42*pow(max(0.,-d.z),6.);
        float shine=.54*(1.-exp(-scattering*ds*power*forward/.54));
        gl_FragColor=vec4(1.,.84,.55,shine*mix(1.,.39,mirrored));
      }`
  });
  const cone=new T.ConeGeometry(reach*slope,reach,64)
    .rotateX(-Math.PI/2).translate(0,0,reach/2);
  const shaft=new T.Mesh(cone,material);
  shaft.name='Beacon mist';lens.add(shaft);
  const axis=new T.Vector3();
  return (time,day)=>{
    aim(time,axis);
    lens.rotation.set(-Math.asin(axis.y),Math.atan2(axis.x,axis.z),0,"YXZ");
    glass.visible=shaft.visible=day<.99;
    material.uniforms.power.value=.46*(1-day);
    light.intensity=230*(1-day);
  };
}
// Both the diffuse footprint and the broken specular path use world-space
// waves. Camera motion changes the glints without dragging the wave pattern.
export const seaLight=`
  uniform vec3 source,axis;
  vec3 lighthouseWater(vec3 pos,float a,float b,float c){
    vec3 offset=pos-source;
    float along=dot(offset,axis);
    float radius=max(.001,${slope}*along);
    vec3 lateral=offset-axis*along;
    float radial=dot(lateral,lateral)/(radius*radius);
    float distanceToLamp=length(offset);
    float pool=exp(-2.6*radial)*(1.-smoothstep(.48,1.,radial))*(1.-smoothstep(20.,${reach}.,along));
    vec3 eye=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(cameraPosition-pos);
    vec3 halfDir=normalize(eye-offset/distanceToLamp);
    float ripple=sin(pos.z*9.2+pos.x*2.1+clock*1.28+c);
    vec3 normal=normalize(vec3(.105*c+.065*ripple,1.,.14*a+.09*b));
    float alignment=max(0.,dot(halfDir,normal));
    float glint=pow(alignment,96.)+.22*pow(alignment,24.);
    float facets=smoothstep(-.34,1.24,a+.6*b+.65*ripple);
    float direct=pool*(.058+.19*facets+glint*1.9)*min(1.6,420./(distanceToLamp*distanceToLamp));
    float lantern=glint*(.18+.75*facets)*exp(-.105*distanceToLamp);
    return vec3(1.,.72,.34)*(direct+lantern)*(1.-day);
  }
`;

