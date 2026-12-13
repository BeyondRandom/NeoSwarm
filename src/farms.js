import {random,hash} from './village.mjs';
import {trailHeight,trailX} from './trails.mjs';

export const rows=[-20,-10,3];

// Reserve the porch terraces and leave the lower beach free to slide underneath.
export function farmGrade(j,k){
  if(k<=3&&j>=-23&&j<=-6)return 1.73;
  if(k<=7&&rows.some(row=>Math.abs(j-row)<=2))return j>0?1.18:1.92;
  return Infinity;
}

export function farmPaths(node,s,{T,group,batch,lantern}){
  const root=group(node),b=batch(root),r=random(hash('farm/'+s));
  root.name='Farm trails';
  const point=(x,y,z)=>new T.Vector3(s*x,y,z);
  const phase=r()*6.28;
  function lane(z){
    const u=Math.min(1,Math.max(0,(-z-6.5)/3));
    const x=trailX(-6.5,s)*(1-u)+u*(19.93+.39*Math.sin(z*.72+phase)+.14*Math.sin(z*1.43));
    return point(x,trailHeight(-6.5)+u*(.24+.16*Math.sin(z*.53+phase)),z);
  }
  function path(points){
    const curve=new T.CatmullRomCurve3(points);
    return curve.getSpacedPoints(Math.ceil(curve.getLength()/.305));
  }
  function pave(points,branch){
    for(let i=1;i<points.length;i++){
      const a=points[i-1],p=points[i],{x,y,z}=a.clone().lerp(p,.5);
      const angle=Math.atan2(p.x-a.x,p.z-a.z);
      const w=.81+r()*.12,d=a.distanceTo(p);
      const edge=.83+.22*r();
      b.box(x,(y-.32)/2,z,edge*2,y+.08,d+.23,0x58515a).y=angle;
      // Shingle the grass above the overlapping foundation slabs. Adjacent
      // sections along level bends used to share exactly the same top face.
      const lip=.012*(i%3);
      b.box(x,y-.17+lip*.5,z,edge*2,.18+lip,d+.18,r()<.5?0x668449:0x557442).y=angle;
      const turn=i<points.length-1?Math.abs(Math.sin(angle-Math.atan2(points[i+1].x-p.x,points[i+1].z-p.z))):0;
      b.box(x,y-.06,z,w,.111,d+.018+turn*.33,[0xc89d70,0xe0be8b,0xc49b7f,0xd5ac7e][Math.floor(r()*4)]).y=angle;
      if(!branch&&i%2===0){
        const rocks=random(hash('foreshore/'+s+'/'+i));
        const height=.45+rocks()*.79;
        b.orb(x-s*edge,height*.37,z,.76+rocks()*.62,height*1.38,1.22,rocks()<.5?0x747181:0x615f71);
        if(rocks()<.55)b.orb(x-s*edge,height,z,.71,.43,.69,0x547947);
      }
      if((branch&&s>0&&z>1)||i<3||i>=points.length-1||(!branch&&rows.some(j=>Math.abs(z-j*1.07-.4)<1.09)))continue;
      const side=(i%2?1:-1)*(.55+.12*r()),xx=x+Math.cos(angle)*side,zz=z-Math.sin(angle)*side;
      if(i%3===0)b.orb(xx,y-.035,zz,.27,.22,.24,0x888174);
      else{
        for(let k=-1;k<=1;k++)b.box(xx+k*.062,y+.008,zz+.022*k,.065,.13+r()*.23,.062,k?0x8daf47:0xc3cc58).z=-k*.48;
        if(r()<.29)b.orb(xx,y+.18,zz,.13,.12,.13,0xffcb79);
      }
    }
  }
  const main=path(Array.from({length:17},(_,i)=>lane(-6.5-i)));
  pave(main,false);
  for(const i of [7,26,45]){
    const {x,y,z}=main[i];
    b.box(x-s*.69,y+.18,z,.13,.55,.13,0x624237);
    lantern(b,x-s*.69,y+.54,z);
  }
  const plans=rows.map((j,index)=>{
    const z=j*1.07,south=j===3;
    const join=south?point(trailX(2.25,s)+.39,trailHeight(2.25),2.25):lane(z+.44);
    const y=join.y+.22+r()*.19;
    const porch=point(23.2-1.21*Math.sin(1.24),y,z+1.21*Math.cos(1.24));
    const step=point(23.2-1.62*Math.sin(1.24),y-.035,z+1.62*Math.cos(1.24));
    const bend=point((Math.abs(step.x)+Math.abs(join.x))*.5,(y+join.y)*.5,
      south?2.67:(join.z+.29-r()*.4));
    const spur=path([step,bend,join]);
    // Stop the paving at the timber edge. The route continues onto the boards.
    pave(spur.slice(0,-1),true);
    const pad=group(root,s*23.2,y-.33,z);
    pad.rotation.y=-s*1.24;
    const base=batch(pad);
    base.box(0,-y/2,0,4.04,y,3.62,0x635865);
    base.box(0,-.03,0,4.13,.15,3.73,0x668348);
    base.finish();
    const route=[porch,...spur.slice(0,-1)];
    // Round the two right-angle turns inside the width of the stones.
    route.push(spur.at(-2).clone().lerp(join,.63));
    if(!south){
      for(let t=join.z+.14;t<join.z+3.8;t+=.28)route.push(lane(t));
    }else{
      for(let t=2;t>=0;t-=.25)route.push(point(trailX(t,s)+.39,trailHeight(t),t));
    }
    const curve=new T.CatmullRomCurve3(route);
    if(south&&s>0){
      // The fishers arrive from the south, the grower from the north.
      // Give the grower a separate produce landing at the far end of
      // the veranda, leaving the original steps free all the way up.
      const landing=porch.clone().add(new T.Vector3(-Math.cos(1.24),0,-Math.sin(1.24)));
      const gate=point(trailX(1,s)+.39,trailHeight(1),1);
      const steps=path([landing,point(21.21,y-.09,2.22),point(20.4,y-.19,1.45),gate]);
      for(let n=1;n<steps.length;n++){
        const a=steps[n-1],p=steps[n];
        if(n===1)continue;
        const cx=(a.x+p.x)/2,cz=(a.z+p.z)/2,top=(a.y+p.y)/2;
        const yaw=Math.atan2(p.x-a.x,p.z-a.z);
        b.box(cx,top-.071,cz,.91,.14,a.distanceTo(p)+.048,n%2?0xaa643c:0xc77f4a).y=yaw;
        if(n%2===0)for(const edge of [-.36,.36])
          b.box(cx+edge*Math.cos(yaw),top/2-.1,cz-edge*Math.sin(yaw),.105,top,.105,0x604130);
      }
      steps.push(point(trailX(.5,s)+.39,trailHeight(.5),.5),point(trailX(0,s)+.39,trailHeight(0),0));
      return {z,y:y-.095,curve:new T.CatmullRomCurve3(steps),porch:curve};
    }
    return {z,y:y-.095,curve};
  });
  b.finish();
  return plans;
}
