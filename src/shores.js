import {hash,random} from './village.mjs';
import {progress} from './tides.mjs';

// Only the tidal fringe moves here. The populated dry sand and pass are fixed.
export function surfProfile(projects){
  const waves=projects.map(p=>hash([p.plan,p.pattern,p.messages>>4,...Object.values(p.mix||{}).map(n=>Math.floor(Math.log2(1+n)))].join('/'))).sort((a,b)=>a-b);
  return Float32Array.from({length:100},(_,i)=>{
    const j=i%50-28;
    const value=waves.reduce((sum,n)=>sum+Math.sin(j*(.23+(n%11)*.013)+(n%360)*Math.PI/180+(i<50?0:2.1)),0);
    return .91*Math.tanh(value/Math.sqrt(1+waves.length));
  });
}

export const passHeight=x=>.43+1.52*progress(x,20.6,28)-1.59*progress(x,28,36.2);
export function ridgeCap(s,j,k){
  const ends=Math.min(j+28,21-j);
  const cap=.21+.49*ends;
  // Clear the downhill edge of each terrain tile under the full deck.
  const x=18+k*1.04;
  const gap=s>0?Math.min(passHeight(x-.67),passHeight(x+.67))-.18+Math.max(0,Math.abs(j-10)-1)*.54:Infinity;
  return Math.min(cap,gap,3.48+.46*Math.max(0,12-k));
}

export function edgeTile(s,j){
  const ends=Math.min(j+28,21-j);
  const bend=1.8*Math.sin(j*.34+s)+.9*Math.sin(j*.73+s*3)+.55*Math.cos(j*.19);
  return Math.max(13,Math.round((s>0?22:20)+bend-10*(1-Math.sqrt(progress(ends,0,11)))),s>0&&j>=-7&&j<=12?21:0);
}

export const firstSand=j=>Math.max(13,Math.min(17,edgeTile(1,j)-1));

export function headland(b,s,j,start,woodland,fringe,spark,grade){
  const z=j*1.07,r=random(hash('tideline/'+s+'/'+j));
  const beach=s>0;
  const last=edgeTile(s,j);
  for(let k=13;k<=last;k++){
    const x=s*(18+k*1.04),remaining=last-k;
    if(beach&&k>=firstSand(j)){
      // Keep the access path and the towel area clear of dune vegetation.
      const rng=random(hash('dune/'+j));
      if(Math.abs(j-10)>1&&k===17&&rng()<.74){
        for(let n=0;n<3;n++){
          const px=x-.43+rng()*.32,pz=z+rng()*.82-.41;
          for(let q=-2;q<=2;q++){
            const length=.19+rng()*.32;
            b.box(px+q*.052,.35+length*.36,pz+.07*rng()+q*.021,.043,length,.05,
              [0x85964a,0xc6b75d,0x9ba650][Math.floor(rng()*3)]).z=-q*.41;
          }
        }
      }
      if(k===17&&last>=21&&j!==10&&rng()<.67){
        const x=18+1.04*(17.5+2.4*rng());
        const px=x+rng()*.55-.29,pz=z+rng()*.81-.4;
        for(let n=0;n<7;n++){
          const size=.031+rng()**3*.085;
          b.orb(px+rng()*.41,.36,pz+rng()*.37-.19,size,size*.51,size*.89,
            [0xe9a576,0xffe8bc,0xb87c56,0xfff2d5][Math.floor(rng()*4)]).y=rng()*3;
        }
      }
      break;
    }
    const run=Math.max(1,Math.min(last-1,beach?18:20)-12);
    const u=(k-12)/run;
    const swell=Math.sin(Math.PI*Math.min(1,u))*(.47*Math.sin(j*.48+s)+.31*Math.sin(j*.87)+.22*Math.cos(k+j*.34));
    const h0=.16+(start-.16)*(1-progress(u,0,1))+swell;
    const sand=beach&&j===10&&h0<.39;
    const basalt=!beach&&(remaining<3||h0<.42);
    const height=sand?.285:Math.max(beach?.37:.13,Math.round(h0/.28)*.28);
    const h=sand?height:Math.min(height,ridgeCap(s,j,k),remaining===0?.16:Infinity);
    const cap=sand?0xeec287:
      basalt?(r()<.5?0x372c4b:0x272536):r()<.5?0x53864b:0x699447;
    // Stretch the last course from its inland edge, carrying the wrack line with it.
    const outer=remaining===0;
    // Keep foliage attached to moving shelves. Never raise the path or its margins.
    grade(sand||basalt||beach&&Math.abs(j-10)<=1?0:Math.min(.32,h*.22)*Math.sin(Math.PI*Math.min(1,u)));
    const stone=b.box(x,h*.5-.24,z,1.04,h+.3,1.07,sand?0xb4825b:basalt?0x242335:0x665668);
    const top=b.box(x,h-.0075,z,1.04,.165,1.07,cap);
    if(outer){fringe(stone,.5);fringe(top,.5);}
    if(beach&&Math.abs(j-10)<=1&&k<19)continue;
    if(sand)continue;
    if(basalt){
      for(let n=0;n<(outer?6:4);n++){
        const size=(outer?.22:.34)+r()*(outer?.51:.88);
        const px=x+s*(outer?.46+r()*.6:r()-.5),pz=z+(n%3-1)*.35,sy=size*(.46+r()*.72);
        const rock=b.orb(px,h+.05,pz,size,sy,size*.89,[0x151624,0x332447,0x554077,0x282338,0x211c30][Math.floor(r()*5)],'obsidian');
        rock.set(.21+r(),r()*3,r()*.54);
        if(outer)fringe(rock,1);
        if(size>.48&&n===1)spark(px,h+.05+Math.max(size,sy)*.46,pz,outer);
      }
    }else if(r()<.105&&h>.85&&k<17&&Math.abs(j-10)>1){
      woodland(b,x,h,z,r,r()<.65?1:3,.51+r()*.39,s*.32);
    }else if(r()<.56){
      const px=x+r()*.46-.23;
      for(let a=-2;a<=2;a++)b.box(px+a*.08,h+.18,z+r()*.25+a*.023,.105,.23+r()*.45,.1,a%2?0x80a546:0x427943).z=-a*.39;
      if(r()<.36)b.orb(px,h+.49,z+.1,.22,.19,.22,beach?0xffb344:0xbe81eb);
    }
    if(outer){
      const foam=b.orb(x+s*1.3,.036,z,.21,.046,.67+r()*.45,0x98d5cb,true);
      fringe(foam,1);
    }
  }
}
