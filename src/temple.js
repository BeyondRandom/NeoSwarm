import {random,hash} from './village.mjs';
import {trailHeight,trailX} from './trails.mjs';

export const terrace={x:-25.25,z:-5.5,y:trailHeight(-5.5)};
export function templePlan(seed){
  const r=random(hash('sanctuary/'+seed));
  const radius=2.72+r()*.29;
  const taper=.79+r()*.056;
  const tiles=[[0x162643,0x355976],[0x123339,0x30716e],[0x22243c,0x4d5470]][Math.floor(r()*3)];
  const levels=Array.from({length:3},(_,i)=>{
    const span=radius*taper**i;
    return {span,height:(i?1.03:1.84)+r()*.19,rise:span*(.32+.09*r()),lift:span*(.114+.05*r()),bays:i?3:5};
  });
  return {levels,tiles};
}

// One course is a ring of tiles. Sample the same curved surface for the
// hip ridges, gold fascia, rafters and corner lanterns.
export function temple(parent,kit,seed){
  const {group,batch,lantern,lamp,woodland}=kit;
  const {x,y,z}=terrace;
  const root=group(parent,x,y,z),b=batch(root),r=random(hash('garden/'+seed));
  root.name='Pine Lantern Temple';
  root.rotation.y=Math.PI/2;
  const {levels,tiles}=templePlan(seed);
  const red=0xb62c1e,paint=0xe64925,black=0x251c29,gold=0xfdb647,wood=0x68322a;
  const stone=[0x646375,0x737384,0x888598],paper=0xffc975;
  // Join the boardwalk on its centerline. Build retaining walls down to ground.
  const end=-trailX(z,-1)-x;
  b.box(0,-1.28,0,7.62,2.39,7.84,stone[0]);
  for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
    const moss=Math.abs(i)>4||Math.abs(j)>4;
    b.box(i*.69,-.09,j*.71,.685,.18,.705,moss?0x587148:stone[Math.floor(r()*3)]);
  }
  for(let i=0;i<8;i++){
    const d=(end-3.54)/8;
    b.box(0,-.12,3.54+(i+.5)*d,1.59,.23,d-.006,stone[i%3]);
  }
  for(const s of [-1,1]){
    b.box(s*.73,-1.28,(end+3.5)/2,.22,2.36,end-3.5,stone[0]);
    for(const v of [3.23,4.82]){
      const a=s*(v>4?.72:1.59);
      b.box(a,.12,v,.41,.24,.41,stone[0]);
      b.tube(a,.5,v,.19,.74,stone[2]);
      b.box(a,.91,v,.41,.15,.41,stone[0]);
      b.box(a,1.12,v,.26,.31,.26,paper,true);
      b.peak(a,1.38,v,.68,.25,tiles[0]);
      b.orb(a,1.55,v,.13,.18,.13,gold);
      lamp(root,a,1.12,v,1.64);
    }
    for(let i=0;i<3;i++){
      const px=s*(3.24+r()*.15),pz=-3.25+i*3.05;
      woodland(b,px,0,pz,r,i===2?3:4,.78+r()*.29);
    }
    for(let i=0;i<15;i++){
      const px=s*(2.28+r()*1.4),pz=2.28+r()*1.43;
      b.orb(px,.16,pz,.29+r()*.39,.23+r()*.27,.46,i%4?0x48733e:stone[0]);
    }
  }
  for(let i=0;i<4;i++)b.box(0,.07+i*.14,3.06-i*.29,2.1,.14,.3,stone[i%3]);
  let base=.56;
  for(const [tier,{span,height,rise,lift,bays}] of levels.entries()){
    const wall=span*.58,deck=span*.79,top=base+height;
    b.box(0,base-.19,0,deck*2,.38,deck*2,tier?wood:stone[0]);
    b.box(0,base-.04,0,deck*2+.12,.095,deck*2+.12,black);
    b.box(0,base+height/2,0,2*wall,height,2*wall,wood);
    for(let side=0;side<4;side++){
      const angle=side*Math.PI/2,cos=Math.cos(angle),sin=Math.sin(angle);
      function panel(u,h,v,w,t,d,color,lit=false,tilt=0){
        b.box(u*cos+v*sin,h,v*cos-u*sin,w,t,d,color,lit).set(0,angle,tilt,'YXZ');
      }
      const bay=2*wall/bays;
      for(let j=0;j<=bays;j++){
        const u=-wall+bay*j;
        if(j<bays){
          const door=!tier&&!side&&j===2;
          panel(u+bay/2,base+height*.51,wall+.019,bay*.92,height*.73,.04,door?black:paper,!door);
          for(let k=1;k<4;k++)panel(u+bay*k/4,base+height*.51,wall+.05,.026,height*.75,.035,wood);
          for(let k=1;k<=3;k++)panel(u+bay/2,base+height*(.12+k*.19),wall+.07,bay,.031,.04,wood);
        }
        panel(u,base+height/2,wall+.092,.117,height,.15,paint);
        panel(u,top-.13,wall+.15,.25,.14,.27,red);
        panel(u,top-.056,wall+.22,.32,.076,.42,gold);
        if(tier||side||Math.abs(u)>1)panel(u*deck/wall,base+.22,deck,.073,.46,.074,red);
      }
      if(tier||side)panel(0,base+.4,deck,deck*2,.071,.076,paint);
      else for(const s of [-1,1])panel(s*deck*.76,base+.4,deck,deck*.5,.071,.076,paint);
      if(!side)b.box(0,top,0,span*1.48,.13,span*1.48,red);
      if(!side&&!tier){
        panel(0,top-.24,wall+.25,.77,.37,.1,black);
        panel(0,top-.24,wall+.316,.12,.12,.06,gold,false,Math.PI/4);
        for(const s of [-1,1])panel(s*.21,top-.24,wall+.316,.067,.067,.06,gold,false,Math.PI/4);
      }
      const corner=span*.984,ex=corner*(cos+sin),ez=corner*(cos-sin);
      b.orb(ex,top+lift+.32,ez,.16,.18,.16,gold);
      b.tube(ex,top+lift-.15,ez,.029,.42,wood);
      b.peak(ex,top+lift-.37,ez,.16,.17,gold);
      b.orb(ex,top+lift-.48,ez,.062,.075,.062,red);
      for(let j=-11;j<=11;j++){
        const u=j/11,curve=lift*u**4,tilt=Math.atan(4*lift*u**3/span);
        panel(u*span,top+.13+curve,span-.055,span*.106,.196,.16,tiles[0],false,tilt);
        panel(u*span,top+.086+curve,span-.025,span*.103,.042,.16,gold,false,tilt);
        panel(u*span*.83,top-.042+curve*.72,span*.81,.064,.095,span*.32,red,false,tilt);
      }
      // Brick-like stepped courses with rising tips at all four hips.
      for(let k=0;k<9;k++){
        const f=k/9,half=span*(1-.78*f),d=span*.78/9;
        const h=top+.21+rise*f**1.65;
        const n=11-k;
        for(let j=-n;j<=n;j++){
          const u=j/n,curl=lift*(1-f)**2;
          const slope=Math.atan(4*curl*u**3/half);
          panel(u*(half-d*.46),h+curl*u**4,half-d*.5,half/n*1.16,.18,d+.035,
            Math.abs(j)===n?tiles[1]:tiles[0],false,slope);
          if(k===0&&Math.abs(j)<n)panel(u*(half-d*.46),h+curl*u**4,half+.01,.089,.081,.091,tiles[1]);
        }
      }
      const lx=span*.79,lz=span*.79,ly=top-.28+lift*.39;
      lantern(b,lx*cos+lz*sin,ly,lz*cos-lx*sin);
      if(!tier)lamp(root,lx*cos+lz*sin,ly,lz*cos-lx*sin,1.89);
    }
    b.box(0,top+rise*.71,0,span*.85,rise*.91,span*.85,tiles[0]);
    base=top+rise+.18;
  }
  b.tube(0,base+.63,0,.087,1.65,gold);
  for(let j=0;j<9;j++)b.tube(0,base+j*.129,0,.59-.045*j,.069,gold);
  b.orb(0,base+1.46,0,.235,.33,.235,gold);
  b.peak(0,base+1.76,0,.12,.43,gold);
  b.finish();
  return root;
}
