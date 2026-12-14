import {drawBundles} from './bundles.js';
import {windowMaterial,windowTime} from './windows.js';
import {assemble,sharedCourses} from './construction.js';
import {harborTide,oceanFields,oceanSurface,waveTexture} from './ocean.js';
import {gulls} from './gulls.js';
import {quayMarkers} from './buoys.js';
import {cherrySeason,flowering,springDay} from './sakura.js';
import {washGLSL,shallowsGLSL} from './beach.js';
import {harborView,centerOrbit,orbitKeys,tilt,dragAxis,wheelScale,zoomPivot} from './view.js';
import {terrace} from './temple.js';
import {beacon,aim,seaLight} from './beacon.js';
import {marineWeather} from './marineWeather.mjs';
import {weather,thunder} from './maritime.js';
import {waterfront} from './waterfront.js';
import {T,group,batch,island,bridge,building,workerModel,scenery} from './geometry.js';
import {hash,crewCounts} from './village.mjs';

export const workerColor=id=>['#96cef4','#a8d69e','#edc096','#8edddf','#bed3f4','#d5d7a4'][hash(id)%6];
const clamp=T.MathUtils.clamp;
function remove(node){
  node.removeFromParent();
  node.traverse(child=>{if(child.isInstancedMesh)child.dispose();});
}
export function ocean(scene){
  const material=new T.ShaderMaterial({
    uniforms:{air:{value:new T.Color()},mistRange:{value:new T.Vector3()},cloud:{value:0},current:{value:0},tide:{value:0},windClock:{value:0},waves:{value:waveTexture()},coasts:{value:new Float32Array(200)},backRow:{value:-5},beachEdge:{value:new Float32Array(51)},sunX:{value:.52},moonX:{value:.52},glow:{value:0},storm:{value:0},flash:{value:0},moon:{value:0},source:{value:beacon},axis:{value:new T.Vector3()},clock:{value:0},day:{value:0},reflection:{value:null},texel:{value:new T.Vector2()}},
    vertexShader:`varying vec3 pos; varying vec4 clip;
      void main(){pos=(modelMatrix*vec4(position,1.)).xyz; clip=projectionMatrix*viewMatrix*vec4(pos,1.);gl_Position=clip;}`,
    fragmentShader:`uniform vec3 air,mistRange;uniform float cloud,clock,day,storm,flash,moon,glow,sunX,moonX;uniform sampler2D reflection;uniform vec2 texel; varying vec3 pos; varying vec4 clip;
      uniform float beachEdge[51];
      ${washGLSL}
      ${seaLight}
      ${oceanFields}
      void main(){
        vec2 p=pos.xz;
        ${oceanSurface}
        ${shallowsGLSL}
        col+=vec3(.18,.27,.32)*rain*(.28+.72*day);
        col+=lighthouseWater(pos,a,b,c);
        if(mistRange.x>.001){
          float depth=-(viewMatrix*vec4(pos,1.)).z;
          float veil=smoothstep(0.,1.,(depth-mistRange.y)*mistRange.z);
          float banks=.5+.27*sin(p.x*.21+p.y*.08-clock*.16)+.23*sin(p.y*.38-clock*.11+.9*sin(p.x*.16));
          col=mix(col,air,min(1.,veil+(.03+.19*banks)*mistRange.x));
        }
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(3600,3600),material);
  plane.onBeforeRender=()=>aim(material.uniforms.clock.value,material.uniforms.axis.value);
  plane.rotation.x=-Math.PI/2;scene.add(plane);return plane;
}
// The reflection is exactly a world-space flip about y=0. Undo it by
// negating the Y row of each world matrix, even for nested animated rigs.
function reflectY(node){
  const e=node.matrixWorld.elements;
  e[1]=-e[1];e[5]=-e[5];e[9]=-e[9];e[13]=-e[13];
}
export function restoreHarbor(world){
  world.scale.y=1;
  world.updateMatrix();
  world.traverse(reflectY);
}
export function harbor(canvas,onSelect){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),world=group(scene),view=harborView();
  scene.matrixWorldAutoUpdate=false;
  const bundles=drawBundles(world);
  const particle=new T.Object3D(),relative=new T.Vector3();
  let camera,lens,orbit=null;
  const ambient=new T.HemisphereLight(0xffe5ef,0x9e91c4,1.25);
  const sun=new T.DirectionalLight(0xffe0b0,2.1);
  sun.position.set(-15,30,14);world.add(sun,ambient);
  const water=ocean(scene),mirror=new T.WebGLRenderTarget(700,420);
  water.material.uniforms.reflection.value=mirror.texture;
  const birds=gulls(world);
  const climate=weather(scene),lightning=thunder(world);
  let storm=0,cloud=0,mist=0;
  const air=new T.Color(),seaMist=new T.Color(0xbcd0d4),nightMist=new T.Color(0x344965);
  const night=new T.Color(0xc2c7fc),noon=new T.Color(0xffefd4),gold=new T.Color(0xff944e),overcast=new T.Color(0x8099c9);
  const cherries=cherrySeason(world);
  const banks=scenery(world),town=waterfront(world,banks.porchTrail),plots=[],houses=new Map(),ray=new T.Raycaster();
  const card=document.getElementById('worker-card'),tour=document.getElementById('tour');
  const fishing=document.getElementById('fish-trip');
  const hike=document.getElementById('trail-trip');
  const shore=document.getElementById('shore-trip');
  let following=-1,guide=0,coastView=0;
  function releaseBoat(){
    following=-1;guide=0;coastView=0;
    shore.setAttribute('aria-pressed','false');
    hike.setAttribute('aria-pressed','false');
    fishing.setAttribute('aria-pressed','false');
  }
  const target=new T.Vector3(0,4.05,0),center=target.clone();
  let angle=.21,pitch=.72,zoom=1,desiredZoom=1,aspect=1,span=40,drag,mouse,auto=false,tourTime=0;
  let focus='',frame=0,last=0,elapsed=0,skipClick=false;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    aspect=w/h;renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.setSize(w,h,false);
    mirror.setSize(Math.ceil(w*.8),Math.ceil(h*.8));
    water.material.uniforms.texel.value.set(1/mirror.width,1/mirror.height);
  }
  new ResizeObserver(resize).observe(canvas);
  const markers=quayMarkers(world);
  function addPlot(){
    const i=plots.length;
    const x=[-12,0,12,-12,12][i]??((i-5)%3-1)*12;
    const z=i<3?-5:i<5?5:-15-Math.floor((i-5)/3)*10;
    const pier=group(world);
    const plot=island(pier,i,x,z,z===5?1.04:1.84);
    for(const other of plots){
      const dx=x-other.position.x,dz=z-other.position.z;
      if(dx===12&&!dz)bridge(pier,other,plot);
      if(!dx&&Math.abs(dz)===10)bridge(pier,...(dz>0?[other,plot]:[plot,other]));
    }
    plots.push(plot);
    markers.extend(x,z);
  }
  for(let i=0;i<5;i++)addPlot();
  function trimPiers(){
    const size=Math.max(5,latest.length);
    if(size>=plots.length||[...houses.values()].some(h=>h.leaving))return;
    const occupied=new Set([...houses.values()].map(h=>h.plot));
    const vacancies=plots.slice(0,size).filter(plot=>!occupied.has(plot));
    for(const [key,h] of houses){
      if(plots.indexOf(h.plot)<size)continue;
      h.plot=vacancies.shift();
      h.plot.add(h.node);
      h.progress=0;
      if(focus===key)visit(key,true);
      try{localStorage.setItem('berth:'+key,String(plots.indexOf(h.plot)));}catch{}
    }
    while(plots.length>size)remove(plots.pop().parent);
    markers.fit(plots);
    if(!focus&&target.z<plots.at(-1).position.z-5)home();
  }
  const spin=dragAxis(),riseDrag=dragAxis(),panX=dragAxis(),panZ=dragAxis();
  let pivot=null;
  function cancelMotion(){
    spin.reset();riseDrag.reset();panX.reset();panZ.reset();pivot=null;
  }
  function setTour(value,keepDrag=false){
    if(!keepDrag)cancelMotion();
    releaseBoat();
    if(value)orbit=null;
    auto=value;tourTime=0;tour.setAttribute('aria-pressed',String(auto));
  }
  function home(){
    cancelMotion();steer.clear();
    orbit=null;focus='';angle=.21;pitch=.72;desiredZoom=1;
    target.set(0,4.05,(plots.at(-1).position.z+1)/2);
  }
  function visit(key,keepAngle=false){
    const house=houses.get(key);
    if(!house||house.leaving)return;
    cancelMotion();steer.clear();
    releaseBoat();
    orbit=null;focus=key;target.copy(house.plot.position);target.y+=1.29;
    if(!keepAngle){angle=.08;pitch=.55;}
    desiredZoom=Math.min(span/9.2,span/aspect/5.8);return true;
  }
  let latest=[];
  // Live worker status updates immediately. Coalesce structural revisions
  // by house and install only one new facade per animation frame.
  const revisions=new Set();
  function refreshBuilding(reduced){
    const h=revisions.values().next().value;
    if(!h)return;
    revisions.delete(h);
    const fixed=sharedCourses(h.rendered,h.p);
    // A renewed lookout needs to come apart before its successor goes up.
    // Rebatch just once at the start of each direction, never per frame.
    h.lowering=!reduced&&!h.replacing&&fixed<h.courses&&!h.retracted;
    const plan=h.lowering?h.rendered:h.p;
    const next=building(h.plot,plan,reduced||h.replacing?undefined:fixed);
    for(const person of h.people)next.room.add(person.node);
    remove(h.node);
    Object.assign(h,next);
    h.rendered=plan;
    h.replacing=h.retracted=false;
    h.raised=h.lowering?1:0;
    lightRoof(h,h.p);
  }
  function lightRoof(h,p){
    const {working,resting}=crewCounts([p],Date.now());
    const activity=working?2:resting?1:0;
    if(h.windowRoot!==h.node||h.activity!==activity){
      h.windowRoot=h.node;h.activity=activity;
      h.node.traverse(o=>{if(o.userData.shoji)o.material=windowMaterial(activity);});
    }
    if(h.litRoof!==h.roof||h.litLive!==p.live){
      h.litRoof=h.roof;h.litLive=p.live;
      h.roof.traverse(o=>{
        if(!o.instanceColor || !o.material.isMeshBasicMaterial || o.userData.shoji)return;
        o.userData.bright ??= o.instanceColor.array.slice();
        const colors=o.instanceColor.array;
        const intensity=p.live?1:.25;
        for(let i=0;i<colors.length;i++)colors[i]=o.userData.bright[i]*intensity;
        o.instanceColor.needsUpdate=true;
      });
    }
  }
  // Only create one new workshop per frame, even when opening the entire archive.
  let queue=[],occupied=new Set(),waitingForSpace=false;
  function updateHouse(h,p){
    h.p=p;
    h.replacing=(h.rendered.foundation??h.rendered.signature)!==(p.foundation??p.signature);
    revisions.delete(h);
    h.shutters.visible=!p.live;
    lightRoof(h,p);
    const signature=JSON.stringify(p.workers.map(w=>[w.id,w.station]));
    if(h.signature!==signature){
      h.signature=signature;
      for(const person of h.people)remove(person.node);
      h.people=p.workers.map((w,i)=>{
        const person=workerModel(h.room,w,i);
        const rows=Math.ceil(p.workers.length/2),scale=Math.min(1,2/rows);
        person.node.position.set((i%2?1:-1)*1.53,.28,rows===1?.1:1.21-(Math.floor(i/2)+.5)*3.65/rows);
        person.node.scale.setScalar(scale);
        return person;
      });
    }
    h.people.forEach((person,i)=>person.w=p.workers[i]);
  }
  function buildNext(){
    const p=queue.pop();
    if(!p)return;
    const preferred=plots[Number(localStorage.getItem('berth:'+p.key))];
    let plot=preferred&&!occupied.has(preferred)?preferred:plots.find(item=>!occupied.has(item));
    if(!plot){
      if(waitingForSpace){queue.push(p);return;}
      addPlot();plot=plots.at(-1);
    }
    occupied.add(plot);
    try{localStorage.setItem('berth:'+p.key,String(plots.indexOf(plot)));}catch{/* Session only. */}
    const h={...building(plot,p),plot,progress:0,cut:0,people:[],p,rendered:p};
    houses.set(p.key,h);
    updateHouse(h,p);
  }
  function sync(list){
    latest=list;
    banks.update(list);
    const keys=new Set(list.map(p=>p.key));
    waitingForSpace=false;
    for(const [key,h] of houses){
      h.leaving=!keys.has(key);
      if(h.leaving){
        revisions.delete(h);
        waitingForSpace=true;
        if(focus===key)home();
      }
    }
    trimPiers();
    occupied=new Set([...houses.values()].map(h=>h.plot));
    queue=[];
    for(const p of list){
      const h=houses.get(p.key);
      if(h)updateHouse(h,p);
      else queue.push(p);
    }
    queue.reverse();
  }
  function hit(e){
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
    const objects=[];
    for(const h of houses.values()){
      if(h.leaving||!h.node.visible)continue;
      h.node.traverseVisible(o=>{if(o.isInstancedMesh)objects.push(o);});
    }
    let obj=ray.intersectObjects(objects,false)[0]?.object;
    let worker;
    while(obj){
      for(const h of houses.values()){
        const person=h.people.find(person=>person.node===obj);
        if(person)worker=person.w;
        if(obj===h.node)return {p:h.p,worker};
      }
      obj=obj.parent;
    }
  }
  function tooltip(){
    const item=mouse&&!drag&&hit(mouse);
    card.hidden=!item;
    canvas.style.cursor=drag?'grabbing':item?'pointer':'grab';
    if(!item)return;
    const {p,worker:w}=item;
    showCard(card,p,w,mouse,canvas.getBoundingClientRect());
  }
  function magnify(factor,e){
    setTour(false,Boolean(e));
    if(factor>1&&!e&&!orbit&&!focus&&desiredZoom===1){
      const nearest=[...houses.values()].find(h=>!h.leaving&&h.plot.position.x===0);
      if(nearest){focus=nearest.p.key;target.copy(nearest.plot.position);target.y+=1.3;}
    }
    desiredZoom=clamp(desiredZoom*factor,.32,span/1.5);
    if(e&&camera){
      const r=canvas.getBoundingClientRect();
      const cursor={x:2*(e.clientX-r.left)/r.width-1,y:1-2*(e.clientY-r.top)/r.height};
      pivot=zoomPivot(camera,cursor,center,span/zoom/2);
      target.copy(center);
      focus='';
    }else if(!orbit&&desiredZoom<=1.08){
      focus='';target.set(0,4.05,(plots.at(-1).position.z+1)/2);
    }
  }
  canvas.onwheel=e=>{
    e.preventDefault();
    if(e.deltaY)magnify(wheelScale(e.deltaY,e.deltaMode),e);
  };
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(drag||![0,2].includes(e.button))return;
    e.preventDefault();
    steer.clear();canvas.focus({preventScroll:true});setTour(false);canvas.setPointerCapture(e.pointerId);skipClick=false;
    // Take over the pose currently on screen, even midway through a tour.
    target.copy(center);desiredZoom=zoom;
    // Rebase the close-up orbit along the sightline. In parallel projection
    // this keeps the image still and puts the pivot on the visible surface.
    if(e.button===2&&camera?.isOrthographicCamera&&span/zoom<18){
      ray.setFromCamera({x:0,y:0},camera);
      const visible=[water];
      world.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)visible.push(o);});
      const surface=ray.intersectObjects(visible,false)[0];
      if(surface&&surface.point.distanceTo(center)<16){
        target.sub(center).add(surface.point);
        center.copy(surface.point);
      }
    }
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,
      scale:span/zoom/canvas.clientWidth,orbit:e.button===2};
  };
  canvas.onpointermove=e=>{
    mouse=e;
    if(!drag||e.pointerId!==drag.id)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!dx&&!dy)return;
    skipClick ||= Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>=3;
    drag.x=e.clientX;drag.y=e.clientY;
    if(drag.orbit){spin.add(-dx*.0027);riseDrag.add(dy*.0021);}
    else{
      const k=drag.scale;
      panX.add(-k*(dx*Math.cos(angle)+dy*Math.sin(angle)/Math.max(.24,Math.sin(pitch))));
      panZ.add(k*(dx*Math.sin(angle)-dy*Math.cos(angle)/Math.max(.24,Math.sin(pitch))));
      focus='';
    }
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
    if(drag?.id===e.pointerId)drag=null;
  };
  canvas.onpointerleave=()=>{mouse=null;card.hidden=true;};
  canvas.onclick=e=>{
    if(skipClick)return;
    const item=hit(e);
    if(item){visit(item.p.key,true);onSelect(item.p,item.worker);}
  };
  document.getElementById('plus').onclick=()=>magnify(1.36);
  document.getElementById('minus').onclick=()=>magnify(1/1.36);
  fishing.onclick=()=>{
    const stop=following>=0;
    setTour(false);
    if(stop){home();return;}
    following=town.choose(elapsed);
    fishing.setAttribute('aria-pressed','true');
    orbit=null;focus='';angle=-.22;pitch=.61;
    desiredZoom=Math.min(span/12,span/aspect/8.5);
  };
  hike.onclick=()=>{
    const stop=guide!==0;
    setTour(false);
    if(stop){home();return;}
    guide=town.guideSide(elapsed);
    hike.setAttribute('aria-pressed','true');
    orbit=null;focus='';angle=-guide*1.05;pitch=.65;
    desiredZoom=Math.min(span/12,span/aspect/7.8);
  };
  shore.onclick=()=>{
    const next=(coastView+1)%3;
    setTour(false);
    if(!next){home();return;}
    coastView=next;
    shore.setAttribute('aria-pressed','true');
    const side=next===1?1:-1;
    orbit=null;focus='';angle=side*1.34;pitch=.61;
    target.set(side*(next===1?38:36),.95,1.5);
    desiredZoom=Math.min(span/22,span/aspect/13);
  };
  function visitTemple(){
    orbit=null;focus='';angle=.88;pitch=.86;
    target.set(terrace.x+1.45,terrace.y+3.08,terrace.z);
    desiredZoom=Math.min(span/16,span/aspect/13.2);
  }
  document.getElementById('temple').onclick=()=>{setTour(false);visitTemple();};
  tour.onclick=()=>{setTour(!auto);home();};
  const steer=orbitKeys(canvas,rotate=>{
    setTour(false);
    if(!rotate||!lens)return;
    const surfaces=[water];
    world.traverseVisible(o=>{if(o.isMesh&&!o.material.transparent)surfaces.push(o);});
    orbit=centerOrbit(lens,surfaces);
    center.copy(orbit.point);
    target.copy(center);
    desiredZoom=zoom;
  },(yaw,rise)=>{
    angle+=yaw*.94;
    const next=pitch+rise*.65;
    pitch=tilt(next);
    return pitch!==next;
  },home,magnify);
  function paint(time,mode,reduced,brightness,forecast,moon=0,twilight=0,bodies,seasonDate=new Date()){
    const dt=Math.min(.07,(time-last)/1000);last=time;
    if(!reduced)elapsed+=dt;
    const t=elapsed;
    if(queue.length&&!waitingForSpace)buildNext();
    else refreshBuilding(reduced);
    span=Math.max(44,aspect*(32.5+Math.ceil((plots.length-5)/3)*6));
    const day=brightness??(mode==='emerald'?1:mode==='cobalt'?.32:0);
    windowTime(t,day);
    const sky=marineWeather(t,forecast,seasonDate);
    const fade=reduced||!t||dt===t?1:1-Math.exp(-dt*1.35);
    storm+=(sky.rain-storm)*fade;
    cloud+=(sky.cloud-cloud)*fade;
    mist+=(sky.fog-mist)*fade;
    air.copy(nightMist).lerp(seaMist,day).multiplyScalar(1-.41*storm);
    markers.animate(t,day,storm);
    town.animate(t,day,storm,flowering(springDay(seasonDate)),mist);
    if(following>=0)town.track(following,target);
    if(guide)town.guideTrack(guide,target);
    if(auto){
      const old=Math.floor(tourTime/11);tourTime+=dt;
      const stops=[...houses.keys()];
      if(old!==Math.floor(tourTime/11)){
        const stop=old%(stops.length+2);
        if(stop===stops.length)visitTemple();
        else if(stops[stop])visit(stops[stop]);else home();
      }
      angle=(Math.floor(tourTime/11)%(stops.length+2)===stops.length+1?1.08:0)+.34*Math.sin(tourTime*.3);
    }
    const blend=reduced?1:1-Math.exp(-dt*5);
    angle+=spin.advance();
    const nextPitch=pitch+riseDrag.advance();
    pitch=tilt(nextPitch);
    if(nextPitch!==pitch)riseDrag.reset();
    // Keep manual pan out of the slow tour/visit interpolation.
    const dx=panX.advance(),dz=panZ.advance();
    center.x+=dx;target.x+=dx;center.z+=dz;target.z+=dz;
    if(pivot){
      const oldZoom=zoom;
      const gap=Math.log(desiredZoom/zoom);
      zoom=reduced||Math.abs(gap)<.0001?desiredZoom:zoom*Math.exp(gap*(1-Math.exp(-dt*12)));
      center.lerp(pivot,1-oldZoom/zoom);
      target.copy(center);
      if(zoom===desiredZoom)pivot=null;
    }else{
      center.lerp(target,blend);zoom+=(desiredZoom-zoom)*blend;
    }
    const w=span/zoom/2;
    const turning=steer.update(dt,reduced);
    lens=view(center,angle,pitch,w,aspect,orbit);
    camera=lens.camera;
    const flash=lightning(t,storm,reduced,center,w);
    ambient.color.copy(noon).lerp(night,1-day).lerp(gold,1.1*day*(1-day));
    ambient.intensity=(1.04+day*1.37+.25*moon*(1-day))*(1-.39*storm-.12*(cloud-storm))+flash*1.64;
    sun.intensity=(1.3+day*1.66+.42*moon*(1-day))*(1-.74*cloud)+flash*2.8;
    sun.color.copy(night).lerp(noon,day).lerp(gold,3.4*day*(1-day)).lerp(overcast,cloud);
    const skyAngle=angle-.21;
    const bearing=x=>{
      const a=skyAngle+Math.atan((x-.5)*1.18);
      const projected=.5+Math.atan2(Math.sin(a),Math.max(.001,Math.cos(a)))/1.18;
      return Math.cos(a)<0?Math.sign(Math.sin(a))*2:projected;
    };
    const sx=bearing(bodies?.sun.x??.52),mx=bearing(bodies?.moon.x??.52);
    sun.position.set(56*((1-day)*(mx-.5)+day*(sx-.5)),10+20*day,14);
    const visibilityMist=mist*(1-.39*T.MathUtils.smoothstep(pitch,.3,1.12));
    const uniforms=water.material.uniforms;
    uniforms.sunX.value=sx;uniforms.moonX.value=mx;
    uniforms.glow.value=twilight;
    uniforms.air.value.copy(air);
    uniforms.cloud.value=cloud;
    uniforms.mistRange.value.set(visibilityMist,lens.distance-9-14*visibilityMist,1.37*visibilityMist/38);
    uniforms.flash.value=flash;uniforms.storm.value=storm;uniforms.moon.value=moon;
    water.material.uniforms.day.value=day;water.material.uniforms.clock.value=t;
    let released=false;
    for(const [key,h] of houses){
      const retreat=h.leaving||h.replacing;
      h.progress=reduced?Number(!retreat):clamp(h.progress+dt*(h.leaving?-.58:h.replacing?-.85:.72),0,1);
      if(h.leaving&&!h.progress){remove(h.node);houses.delete(key);released=true;continue;}
      const distance=Math.hypot(h.plot.position.x-center.x,h.plot.position.z-center.z);
      const open=lens.optical<.5&&(w<8||focus===key&&zoom>1.9)&&distance<Math.max(w,4.6);
      // A foreground tower can otherwise occlude a rear workshop when zoomed in.
      relative.subVectors(h.plot.position,center);
      const forward=relative.x*Math.sin(angle)+relative.z*Math.cos(angle);
      const across=relative.x*Math.cos(angle)-relative.z*Math.sin(angle);
      h.node.visible=!(lens.optical<.5 && w<7 && forward>6 && Math.abs(across)<7);
      h.cut+=((open?1:0)-h.cut)*blend;
      h.roof.visible=h.cut<.99;
      h.ceiling.visible=h.cut<.5;
      h.roof.scale.setScalar(Math.max(.001,1-h.cut));h.roof.scale.z*=.82;h.roof.position.y=2.85+h.cut*2;
      // Lift separate roof courses into position as the workshop rematerializes.
      const growth=T.MathUtils.smoothstep(h.progress,0,1);
      h.node.scale.y=Math.max(.001,growth);
      h.roof.scale.multiplyScalar(Math.max(.001,T.MathUtils.smoothstep(h.progress,.42,1)));
      if(h.lifts.length){
        h.raised=reduced?Number(!h.lowering):clamp(h.raised+dt*(h.lowering?-.85:1/2.65),0,1);
        assemble(h.lifts,h.raised);
        if(h.raised===(h.lowering?0:1)){
          h.retracted=h.lowering;
          h.lifts.length=0;
        }
      }
      // Polls may arrive mid-lift. Finish it before taking the latest plan.
      if(!h.leaving&&!h.lifts.length&&(h.retracted||h.rendered.signature!==h.p.signature)
         &&h.progress===(h.replacing?0:1)){
        revisions.add(h);
      }
      h.shutters.visible=!h.p.live && !open;
      h.sparks.visible=h.progress<1||h.p.live;
      if(h.sparks.visible){
        const assembling=h.progress<1;
        const point=particle;
        for(let j=0;j<h.sparks.count;j++){
          const phase=(t*.62+j*.618)%1;
          const radius=assembling?3.45:.47;
          point.position.set(Math.cos(j*9+phase)*radius,assembling?Math.sin(j)*.7+4.4:phase*1.6+.5,Math.sin(j*9+phase)*radius*.72+(assembling?0:1.66));
          point.scale.setScalar((assembling?.105:.063)*Math.sin(phase*Math.PI));
          point.updateMatrix();h.sparks.setMatrixAt(j,point.matrix);
        }
        h.sparks.instanceMatrix.needsUpdate=true;
      }
      h.steam.visible=h.p.live;
      if(h.p.live){
        const puff=particle;
        for(let i=0;i<7;i++){
          const life=(t*.28+i/7)%1;
          puff.position.set(life*life*1.42,1+life*2.4,.15*Math.sin(life*8));
          puff.scale.setScalar(.49*Math.sin(life*Math.PI));
          puff.updateMatrix();h.steam.setMatrixAt(i,puff.matrix);
        }
        h.steam.instanceMatrix.needsUpdate=true;
      }
      if(h.p.live)for(const c of h.crowns)c.rotation[c.userData.axis||'y']=t*(c.userData.speed??.55);
      for(const person of h.people)person.work(t,person.w.waitUntil>Date.now());
    }
    if(released)sync(latest);
    birds(t,dt,day,storm,reduced);
    const tide=harborTide(seasonDate);
    uniforms.tide.value=tide.height;
    uniforms.current.value=tide.flow;
    if(!reduced)uniforms.windClock.value+=dt*(1+.56*storm);
    banks.animate(dt,reduced,t,day,storm,tide.height);
    uniforms.beachEdge.value=banks.edges;
    uniforms.coasts.value=banks.coasts;
    uniforms.backRow.value=Math.min(-5,plots.at(-1).position.z);
    cherries(seasonDate,t,storm,reduced);

    // Screen-space reflections must use this frame's camera, including inertia.
    climate(t,center,w,day,true,storm,lens.distance,visibilityMist,air);
    water.visible=false;world.scale.y=-1;scene.updateMatrixWorld();
    try{
      bundles.collect(camera);
      renderer.setRenderTarget(mirror);
      renderer.render(scene,camera);
      climate(t,center,w,day,false,storm,lens.distance,visibilityMist,air);
      restoreHarbor(world);renderer.setRenderTarget(null);water.visible=true;
      renderer.render(scene,camera);
    }finally{
      bundles.release();
      if(world.scale.y<0){
        restoreHarbor(world);renderer.setRenderTarget(null);water.visible=true;
      }
    }
    if(turning||drag){
      card.hidden=true;
      canvas.style.cursor=drag?'grabbing':'grab';
    }else if(frame++%5===0)tooltip();
    return {t,storm,cloud,mist,air:"#"+air.getHexString(),flash,sx,mx,skyAngle,horizon:lens.horizon};
  }
  return {sync,visit,home,paint,stopTour:()=>setTour(false)};
}

const checkTime=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
const compact=new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1});
export function showCard(card,p,w,mouse,rect){
  const {working,resting}=crewCounts([p],Date.now());
  card.classList.toggle('is-active',!!working);
  card.querySelector('small').textContent=w?w.role||'Worker':working?'Active':resting?'Resting':'Idle';
  card.querySelector('strong').textContent=w?w.name:p.name;
  const chats=p.chats.map(c=>c.name).filter(name=>name&&name!==p.name);
  const waiting=w?.waitUntil>Date.now();
  card.querySelector('p').textContent=waiting?'Timed wait until '+checkTime.format(w.waitUntil):w?.task?.summary||chats.join(' · ');
  const next=card.querySelector('.next-check');
  next.hidden=!!w||!(p.nextCheck?.at>Date.now());
  if(!next.hidden){
    next.querySelector('time').textContent=checkTime.format(p.nextCheck.at);
    next.querySelector('span').textContent=p.nextCheck.name;
  }
  card.querySelector('.worker-specs').hidden=!w?.model&&!w?.reasoningEffort;
  card.querySelector('.totals').hidden=!!w;
  card.querySelector('.assignment').hidden=!w;
  const build=card.querySelector('.workshop-growth');
  build.hidden=!!w||!p.growth;
  if(!build.hidden){
    const {done,needed,lookout}=p.growth;
    build.querySelector('span').textContent=lookout?'Roof renewal':'Next layer';
    build.querySelector('b').textContent=done+' / '+needed;
    const meter=build.querySelector('progress');
    meter.max=needed;
    meter.value=done;
  }
  if(w){
    for(const [key,value] of [['model',w.model],['effort',w.reasoningEffort]]){
      const field=card.querySelector('.worker-'+key);
      field.parentElement.hidden=!value;
      field.textContent=value||'';
    }
    card.querySelector('.assignment b').textContent=p.name;
    card.querySelector('.assignment span').textContent=waiting?'Resting':w.status==='inProgress'?'In progress':w.status;
  }else{
    card.querySelector('.totals span').textContent=working&&resting?'Crew':resting?'Resting':'Working';
    const counts=[working+resting,p.actions,p.messages];
    card.querySelectorAll('.totals b').forEach((field,i)=>{
      const n=counts[i]??0;
      field.textContent=n>=100000?compact.format(n):n.toLocaleString('en-US');
    });
  }
  const position=(v,size,limit)=>clamp(v+size+24<=limit?v+16:v-size-16,8,limit-size-8);
  card.style.left=position(mouse.clientX-rect.left,card.offsetWidth,rect.width)+'px';
  card.style.top=position(mouse.clientY-rect.top,card.offsetHeight,rect.height)+'px';
}
