import * as T from '../node_modules/three/build/three.module.js';

export const tilt=value=>T.MathUtils.clamp(value,0,1.33);

const opticalBlend=pitch=>1-T.MathUtils.smoothstep(pitch,.08,.42);

export function harborView(){
  const map=new T.OrthographicCamera(-1,1,1,-1,.1,350);
  const eye=new T.PerspectiveCamera();
  const aim=new T.Vector3();
  return (center,angle,pitch,w,aspect,orbit=null)=>{
    // At the map end the perspective lens tends to parallel projection.
    // Keep the same width at the point of interest throughout the transition.
    const mix=1-T.MathUtils.smoothstep(pitch,.07,.54);
    const perspective=.59*mix>.002;
    // At the waterline stay offshore and zoom with the lens. A smooth
    // maximum blends into the normal dolly for very wide views.
    const dolly=perspective?w/(.59*mix):160;
    const optical=opticalBlend(pitch);
    const blend=Math.max(0,1-Math.abs(dolly-56)/16);
    const offshore=Math.max(56,dolly)+4*blend*blend;
    const base=T.MathUtils.lerp(dolly,offshore,optical);
    const slope=w/base;
    // Rebase along the center ray without changing the lens or the initial eye.
    // Taper the depth correction as the lens approaches parallel projection.
    const offset=orbit?orbit.offset*Math.min(1,base/orbit.base)*Math.min(1,mix/orbit.mix):0;
    const distance=base+offset;
    const camera=perspective?eye:map;
    if(perspective){
      eye.aspect=aspect;
      eye.fov=T.MathUtils.radToDeg(2*Math.atan(slope/aspect));
      eye.near=Math.max(.07,Math.min(1,distance*.035),distance-105);
      eye.far=distance+1600;
    }else{
      map.left=-w;map.right=w;map.top=w/aspect;map.bottom=-map.top;
    }
    aim.copy(center);
    if(!orbit)aim.y=T.MathUtils.lerp(center.y,Math.min(center.y,1.45),mix);
    if(orbit&&perspective)pitch=Math.max(pitch,Math.asin(Math.min(1,Math.max(0,.065-aim.y)/distance)));
    camera.position.set(Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),Math.cos(angle)*Math.cos(pitch)).multiplyScalar(distance).add(aim);
    // At water level the lowest visible ray can hit the sea before the
    // usual near plane. Keep that water in frame without shifting the eye.
    if(perspective&&camera.position.y>0){
      const bottomDepth=camera.position.y/(Math.sin(pitch)+slope/aspect*Math.cos(pitch));
      eye.near=Math.min(eye.near,Math.max(.015,bottomDepth*.88));
    }
    camera.lookAt(aim);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    // Project the intersection of the water plane and the far clip plane.
    const elevation=Math.asin((camera.position.y-aim.y)/camera.position.distanceTo(aim));
    const horizon=perspective ? .5+(camera.position.y/eye.far-Math.sin(elevation))*aspect/(2*slope*Math.cos(elevation)) : -1;
    return {camera,distance,horizon,optical,base,mix};
  };
}

// Sample only at the start of a gesture. Sky and remote horizon hits
// keep the current focal depth rather than pivoting miles out at sea.
export function centerOrbit(lens,objects){
  const ray=new T.Raycaster(),{camera,distance,base,mix}=lens;
  ray.setFromCamera({x:0,y:0},camera);
  ray.near=camera.near;
  ray.far=distance+70;
  const hit=ray.intersectObjects(objects,false)[0];
  const depth=hit?.distance??distance;
  return {point:ray.ray.at(depth,new T.Vector3()),base,mix:Math.max(.001,mix),
    offset:camera.isPerspectiveCamera?depth-base:0};
}

// Respond immediately with part of the requested speed, then integrate
// the rest of the ramp exactly, independent of display refresh rate.
export function orbitAxis(){
  let speed=0;
  function reset(){speed=0;}
  function advance(target,dt){
    if(!target&&Math.abs(speed)<.0001){reset();return 0;}
    if(target*speed<0)speed=0;
    const tau=.029, eased=.58;
    const change=(target-speed)*-Math.expm1(-dt/tau);
    speed+=change;
    return target*dt-eased*tau*change;
  }
  return {advance,reset};
}

export function orbitKeys(canvas,stop,move,home,magnify){
  const held=new Set(),taps=new Map();
  const horizontal=orbitAxis(),vertical=orbitAxis();
  const opposite=new Map([['ArrowDown','ArrowUp'],['ArrowUp','ArrowDown'],
    ['ArrowLeft','ArrowRight'],['ArrowRight','ArrowLeft']]);
  function clear(){
    held.clear();taps.clear();horizontal.reset();vertical.reset();
  }
  window.addEventListener('blur',clear);
  window.addEventListener('keyup',e=>held.delete(e.key));
  document.addEventListener('focusin',clear);
  document.addEventListener('visibilitychange',clear);
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||!canvas.getClientRects().length)return;
    if(e.target!==canvas&&e.target!==document.body&&!e.target.closest('button'))return;
    if(e.target.isContentEditable||e.target.closest('input,select,textarea,[role=slider],[role=tablist],dialog'))return;
    if(opposite.has(e.key)){
      e.preventDefault();
      if(!e.repeat&&!held.has(e.key)){
        if(!held.size)stop(true);
        // The newest direction wins even when key presses overlap.
        taps.delete(opposite.get(e.key));
        held.add(e.key);taps.set(e.key,.025);
      }
    }else if(e.key==='Home'||['+','=','-'].includes(e.key)){
      e.preventDefault();clear();stop();
      if(e.key==='Home')home();else magnify(e.key==='-'?.75:1.33);
    }
  });
  // Give even a sub-frame tap 25 ms of input, spread over render frames.
  function input(key,dt){
    const remaining=taps.get(key)||0;
    if(remaining>dt)taps.set(key,remaining-dt);
    else if(remaining)taps.delete(key);
    if(held.has(key)&&held.has(opposite.get(key))){
      for(const pressed of held){
        if(pressed===key)return 0;
        if(pressed===opposite.get(key))return 1;
      }
    }
    return held.has(key)?1:Math.min(1,remaining/dt);
  }
  function update(seconds,reduced){
    if(seconds<=0)return;
    const dt=Math.min(seconds,.04);
    const x=input('ArrowRight',dt)-input('ArrowLeft',dt);
    const y=input('ArrowUp',dt)-input('ArrowDown',dt);
    const scale=1/Math.max(1,Math.hypot(x,y));
    const dx=x*scale,dy=y*scale;
    if(reduced){
      horizontal.reset();vertical.reset();
      if(x||y)move(dx*dt,dy*dt);
      return Boolean(x||y);
    }
    const yaw=horizontal.advance(dx,dt),pitch=vertical.advance(dy,dt);
    if((yaw||pitch)&&move(yaw,pitch))vertical.reset();
    return Boolean(yaw||pitch);
  }
  return {update,clear};
}


// Consume every pointer sample exactly once, on the next paint. No
// residual velocity can fight a reversal or move a stationary grab.
export function dragAxis(){
  let pending=0;
  function reset(){pending=0;}
  function advance(){
    const delta=pending;
    reset();
    return delta;
  }
  return {add(delta){pending+=delta;},advance,reset};
}

export function wheelScale(delta,mode){
  const pixels=delta*(mode===1?32:mode===2?160:1);
  return Math.exp(-T.MathUtils.clamp(pixels,-240,240)*.00165);
}

// For the parallel lens every depth under the pointer maps to the same
// screen pixel. Intersect the horizontal orbit plane to keep altitude steady.
// At shallow angles limit travel toward sky rays and the distant horizon.
export function zoomPivot(camera,cursor,center,width){
  const ray=new T.Raycaster();
  ray.setFromCamera(cursor,camera);
  const {origin,direction}=ray.ray;
  const forward=camera.getWorldDirection(new T.Vector3());
  const projected=center.clone().sub(origin).dot(forward)/direction.dot(forward);
  const planeY=camera.isPerspectiveCamera ? .65 : center.y;
  const distance=direction.y<-.001?(planeY-origin.y)/direction.y:Infinity;
  const point=ray.ray.at(T.MathUtils.clamp(distance,Math.max(.1,projected-width*2),projected+width*2),new T.Vector3());
  if(camera.isPerspectiveCamera){
    // A ray just above the horizon has no water intersection. In optical
    // mode follow the pointer across the focal plane, never toward infinity.
    const optical=opticalBlend(Math.asin(-forward.y));
    const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
    const across=center.clone().addScaledVector(right,cursor.x*width);
    point.lerp(across,optical);
    point.y=center.y;
  }
  return point;
}
