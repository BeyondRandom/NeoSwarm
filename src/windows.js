import * as T from '../node_modules/three/build/three.module.js';

// All workshops share the clock and three materials. A paper screen has one
// coordinate system across its panes, so a shadow passes behind the mullions.
const clock={value:0},daylight={value:1};
export function windowTime(time,day){
  clock.value=time;
  daylight.value=day;
}
export function windowMaterial(activity){
  return materials[activity];
}
const materials=[0,.36,1].map(activity=>{
  const mat=new T.MeshBasicMaterial();
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{windowClock:clock,daylight,activity:{value:activity}});
    shader.vertexShader=`
      attribute vec4 screenBay;
      varying vec2 paperUV;
      varying vec3 roomLight;
      uniform float windowClock, daylight, activity;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      paperUV=vec2(screenBay.y+uv.x*screenBay.z,screenBay.w+uv.y);
      float seed=screenBay.x;
      // Each room has a long independent dwell and a soft switch at dusk.
      float phase=6.2831853*seed;
      float wave=sin(windowClock*(.068+.057*fract(seed*17.))+phase);
      float demand=.047+activity*.385+(.155-.07*activity)*(1.-daylight);
      float on=smoothstep(.465,.535,demand+wave*.28+.39*fract(seed*37.));
      float lit=mix(.085+.12*activity,.68+.32*activity,on);
      float cycle=fract(windowClock*(.027+.064*activity)*(.76+.47*fract(seed*13.))+seed);
      float walk=cycle/(.053+.22*activity);
      float center=mix(-.32,1.32,walk);
      if(fract(seed*47.)>.5)center=1.-center;
      roomLight=vec3(lit,center,activity*on);
    `);
    shader.fragmentShader=`
      varying vec2 paperUV;
      varying vec3 roomLight;
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float lightLevel=roomLight.x;
      vec2 p=paperUV-vec2(roomLight.y,.62+.028*sin(roomLight.y*15.));
      float head=length(p*vec2(1.24,1.));
      float coat=length((p+vec2(.0,.51))*vec2(.62,.38));
      float silhouette=1.-smoothstep(.117,.202,min(head,coat));
      vec3 paper=mix(vec3(.024,.056,.082),diffuseColor.rgb,lightLevel*lightLevel);
      diffuseColor.rgb=paper*(1.-.81*silhouette*roomLight.z);
    `);
  };
  return mat;
});

// Kept separate from the shared primitives so pane attributes cannot leak
// into the next building or its reflection.
export function glazeWindows(mesh,parts){
  const panes=new Float32Array(parts.length*4);
  parts.forEach(({x,y,z,light},i)=>{
    const seed=light.seed??Math.sin(x*51.13+y*98.76+z*17.34)*43758.5453;
    panes.set([seed-Math.floor(seed),light.start??0,light.width??1,light.upper?1:0],4*i);
  });
  mesh.geometry=mesh.geometry.clone();
  mesh.geometry.setAttribute('screenBay',new T.InstancedBufferAttribute(panes,4));
  mesh.addEventListener('dispose',()=>mesh.geometry.dispose());
  mesh.userData.shoji=true;
  mesh.material=materials[2];
}
