import {sunbreak,bowCenter,rainVeil} from './rainbow.js';
import {lunarSurface,cirrus} from './celestial.js';
import {progress} from './tides.mjs';
import {random} from './village.mjs';

export function sunlight(now,solar,setting){
  if(setting==='sunset')return .5;
  if(setting!=='auto')return setting==='emerald'?1:setting==='cobalt'?.32:0;
  if(solar){
    const s=now/1000;
    let nearest=Infinity,offset=solar.polarDay?3600:-3600;
    for(const [events,dir] of [[solar.sunrise,1],[solar.sunset,-1]]){
      for(const at of events)if(Number.isFinite(at)&&Math.abs(s-at)<nearest){
        nearest=Math.abs(s-at);offset=(s-at)*dir;
      }
    }
    return progress(offset,-2700,3000);
  }
  const date=new Date(now),hours=date.getHours()+date.getMinutes()/60+date.getSeconds()/3600;
  return progress(hours,6,8)-progress(hours,18,20);
}

export const levels={overcast:0,fog:0,squall:.94,clear:0,drizzle:.23,rain:.51,gale:.79,thunder:1};
export function intensity(time,setting){
  if(Object.hasOwn(levels,setting))return levels[setting];
  // Different systems pass each time. Keep clear spells between fronts.
  const n=Math.floor(time/226),t=time%226;
  const peak=[1,.35,.72,.48,.96,.24,.8][n%7];
  const envelope=progress(t,54,99)-progress(t,139,189);
  return Math.min(1,envelope*peak*(.95+.08*Math.sin(time*.29)+.06*Math.sin(time*.11)));
}

export function skyPainter(canvas){
  const c=canvas.getContext('2d'),next=random(992);
  const stars=Array.from({length:130},()=>[next(),next(),.35+next()*.95]);
  const cloud=document.createElement('canvas');cloud.width=1100;cloud.height=170;
  const g=cloud.getContext('2d');
  for(let i=0;i<220;i++){
    const x=next()*1100,y=next()*89-14,r=28+next()*76;
    for(const dx of [-1100,0,1100]){
      const f=g.createRadialGradient(x+dx,y,0,x+dx,y,r);
      f.addColorStop(0,i%3?'#162139b0':'#778ca966');f.addColorStop(1,'#26335300');
      g.fillStyle=f;g.fillRect(x+dx-r,y-r,2*r,2*r);
    }
  }
  const relight=lunarSurface(),wisps=cirrus(),rainbow=sunbreak(),veil=rainVeil();
  let last=-100,previous=-1,lastAngle=0;
  return (t,day,bodies,storm,flash,twilight,level,sx,mx,angle,cloudiness=storm,mist=0,air)=>{
    const strength=rainbow(t,storm,day,bodies.sun)*(1-progress(cloudiness,.42,.9))*(1-mist);
    if(level<-.05){
      canvas.hidden=true;previous=-1;return;
    }
    canvas.hidden=false;
    if(angle===lastAngle&&level===previous&&t>=last&&t-last<.048&&!flash&&canvas.width===canvas.clientWidth*2&&canvas.height===canvas.clientHeight*2)return;

    previous=level;last=t;lastAngle=angle;
    const w=canvas.clientWidth,height=canvas.clientHeight;
    // A level telephoto lens can project the far water edge below mid-frame.
    // Cover the full sky above it, including a pixel for fractional scaling.
    const h=Math.max(height*.75,(level*height+1)/.66);
    if(!w||!h)return;
    if(canvas.width!==2*w||canvas.height!==2*height){canvas.width=2*w;canvas.height=2*height;}
    c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,w,height);
    c.translate(0,level*height-h*.66);
    const shift=angle/(2*Math.PI);

    const horizon=.66*h;
    const ink=c.createLinearGradient(0,0,0,horizon);
    ink.addColorStop(0,'#060d25');ink.addColorStop(.65,'#13244b');ink.addColorStop(1,'#1d3551');
    c.globalAlpha=1;c.fillStyle=ink;c.fillRect(0,0,w,h);
    const sky=c.createLinearGradient(0,0,0,horizon);
    sky.addColorStop(0,'#2864a1');sky.addColorStop(.65,'#71b9e5');sky.addColorStop(1,'#c7e9f4');
    c.globalAlpha=day;c.fillStyle=sky;c.fillRect(0,0,w,h);
    const dusk=c.createLinearGradient(0,0,0,horizon);
    dusk.addColorStop(0,'#443869');dusk.addColorStop(.27,'#a44970');dusk.addColorStop(.59,'#fa7158');
    dusk.addColorStop(.86,'#ffac58');dusk.addColorStop(1,'#ff7735');
    c.globalAlpha=twilight;c.fillStyle=dusk;c.fillRect(0,0,w,h);
    c.fillStyle='#e1edff';
    for(const [x,y,r] of stars){
      c.globalAlpha=(1-day)**3*(.68+.3*Math.cos(2*t+x*50));
      c.fillRect(w*((x+shift*5)%1+1)%w,horizon*y,r,r);
    }
    const {sun,moon,fraction,tilt}=bodies;
    const radius=Math.min(31,h*.203);
    const altitudeY=alt=>horizon-(horizon-radius-8)*(.56*Math.tanh((alt+.35)/2.72)+.44*Math.sin(alt*Math.PI/180))
      +radius*(1-progress(alt,-1.15,.24));
    function glow(x,y,r,colors,alpha){
      const g=c.createRadialGradient(x,y,0,x,y,r);
      for(const [k,v] of colors)g.addColorStop(k,v);
      c.fillStyle=g;c.globalAlpha=alpha;c.fillRect(x-r,y-r,r*2,r*2);
    }
    c.save();c.beginPath();c.rect(0,0,w,horizon);c.clip();
    if(moon.visible&&fraction>.001){
      const x=mx*w,y=altitudeY(moon.alt),r=radius*1.09;
      glow(x,y,r*3.9,[[0,'#dfecff'],[.34,'#aaccff69'],[1,'#8ab7ff00']],fraction*.35*(1-day));
      c.globalAlpha=moon.visible*(1-day*.81);
      c.globalCompositeOperation='screen';
      c.drawImage(relight(fraction,tilt),x-r,y-r,2*r,2*r);
      c.globalCompositeOperation='source-over';
    }
    const x=sx*w,y=altitudeY(sun.alt),r=radius*(.86+.24*twilight);
    glow(x,y,w*.42,[[0,'#ffffa6'],[.24,'#ffae37b5'],[.53,'#ff602e66'],[1,'#ff6e1500']],twilight);
    if(sun.visible){
      glow(x,y,r*5,[[0,'#fffdec'],[.21,'#fff8c2c9'],[.48,'#ffcf694e'],[1,'#ffd88400']],sun.visible);
      glow(x,y,r*1.46,[[0,'#fff'],[.62,'#fffbd6'],[1,'#fff39500']],sun.visible*.95);
      const disc=c.createLinearGradient(0,y-r,0,y+r);
      disc.addColorStop(0,'#ffffff');disc.addColorStop(.42,'#fffed6');
      disc.addColorStop(1,'rgb(255,'+(251-82*twilight)+','+(217-167*twilight)+')');
      c.fillStyle=disc;c.globalAlpha=sun.visible;
      c.beginPath();c.ellipse(x,y,r,r*(1-.086*twilight),0,0,Math.PI*2);c.fill();
    }
    if(strength>0){
      const center=bowCenter(angle,sun)*w;
      const ry=horizon*1.14,rx=Math.min(w*(56*Math.PI/180)/1.18,ry*1.46);
      if(center+rx>0&&center-rx<w){
        c.globalAlpha=strength;
        c.drawImage(veil,center-rx,horizon-ry*(1-sun.alt/56),rx*2,ry);
      }
    }
    c.globalAlpha=twilight*.7;
    for(let a=(shift*4*1536-t*4)%1536-1536;a<w;a+=1536)c.drawImage(wisps,a,0,1536,horizon);
    c.restore();
    // Hazy island ridges recede into the sunset.
    for(let k=0;k<2;k++){
      c.beginPath();c.moveTo(0,horizon+1);
      for(let i=0;i<=w+2;i+=2){
        const a=i/w;
        const u=(a/5-shift)*Math.PI*2;
        const ridge=5+2*Math.sin(21*u+k*3)+1.2*Math.cos(38*u)+.52*Math.sin(115*u+k)+.29*Math.sin(288*u);
        c.lineTo(i,horizon-h*.015*ridge*(.17+Math.min(.68,Math.abs(a-x/w))*1.45)*(1-k*.45));
      }
      c.lineTo(w,horizon+2);c.closePath();
      c.fillStyle=k?'#211e40':'#743655';c.globalAlpha=(twilight*.59+.24*(1-day));c.fill();
    }
    const haze=c.createLinearGradient(0,horizon,0,h);
    haze.addColorStop(0,'#ff985b');haze.addColorStop(1,'#fa6f7100');
    c.globalAlpha=twilight*.48;c.fillStyle=haze;c.fillRect(0,horizon,w,h-horizon);
    const deck=Math.max(0,cloudiness-storm);
    c.globalAlpha=deck*.83;c.fillStyle=air;c.fillRect(0,0,w,h);
    c.globalAlpha=storm*.94+deck*.44;
    const span=Math.ceil(Math.max(1100,h*3.6));
    for(let a=Math.floor((shift*4*span-t*26)%span)-span;a<w;a+=span)c.drawImage(cloud,a,0,span,h);
    if(mist>.001){
      const bank=c.createLinearGradient(0,0,0,horizon);
      bank.addColorStop(0,air+'44');bank.addColorStop(.48,air+'aa');bank.addColorStop(.83,air);
      c.globalAlpha=mist;c.fillStyle=bank;c.fillRect(0,0,w,h);
    }
    c.globalAlpha=.36*flash;c.fillStyle='#e2eaff';c.fillRect(0,0,w,h);
    c.globalCompositeOperation='destination-in';c.globalAlpha=1;
    const mask=c.createLinearGradient(0,0,0,h);
    mask.addColorStop(0,'#000');mask.addColorStop(.65,'#000');mask.addColorStop(1,'#0000');
    c.fillStyle=mask;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='source-over';
  };
}
