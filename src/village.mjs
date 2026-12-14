export function hash(value){
  let h=2166136261;
  for(const c of value)h=Math.imul(h^c.charCodeAt(0),16777619);
  return h>>>0;
}
export function random(seed){
  let state=seed;
  return ()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
}
export const active=w=>['active','inProgress','running','pending'].includes(w.status);
// Each thread replaces its own summary. Replay, polling order and overlapping
// parent/child snapshots cannot add extra bricks.
export function blueprint(key,threads){
  const entries=Object.entries(threads).sort(([a],[b])=>a.localeCompare(b));
  const mix={build:0,research:0,test:0,review:0,dock:0};
  let actions=0,messages=0;
  const courses=[];
  for(const [,signal] of entries){
    actions+=signal.actions;
    messages+=signal.messages;
    courses.push(...signal.courses);
    for(const station of Object.keys(mix))mix[station]+=signal.mix[station]||0;
  }
  const seed=hash(key+'|'+(entries[0]?.[1].opening||0));
  const dominant=Object.keys(mix).sort((a,b)=>mix[b]-mix[a])[0];
  const kind=actions?{research:0,test:1,review:2,build:3,dock:4}[dominant]:(entries[0]?.[1].opening||0)%6;
  const level=Math.min(5,Math.floor(Math.log2(1+(actions+messages)/10)));
  const pattern=hash(courses.join('|')+'|'+Math.floor(messages/6));
  const bays=Math.min(3,1+Number(entries.length>1||mix.dock>10)+Number(entries.length>2||mix.dock>30));
  const tiers=1+Number(actions+messages>24)+Number(mix.build+mix.review>130 && ((entries[0]?.[1].opening||0)%3!==0||bays===1));
  const windows=3+Math.floor(Math.log2(1+mix.research))%4;
  const first=entries[0]?.[1]||{};
  const plan=hash((first.opening||0)+'|'+(first.first??0));
  const blocks=layout(entries.map(([,s])=>s),mix,plan);
  const rear=rearElevation(entries.map(([,s])=>s),mix,blocks[0].w);
  const signature=[JSON.stringify(rear),JSON.stringify(blocks),plan,seed,pattern,kind,level,bays,tiers,windows,Math.floor(mix.test/5),mix.test>34||mix.research>60].join('-');
  return {blocks,rear,plan,seed,kind,pattern,level,bays,tiers,windows,signature,mix,actions,messages};
}
export const capacities=Array.from({length:12},(_,i)=>i+1);
export const retentionHours=[24,48,168,720,0];
// Migrate the former large and unlimited harbor sizes. Retention stays independent.
export function harborSettings(prefs){
  return {
    capacity:[0,17,24].includes(prefs?.capacity)?12:capacities.includes(prefs?.capacity)?prefs.capacity:5,
    retention:retentionHours.includes(prefs?.retention)?prefs.retention:48
  };
}
export const stay=48*3600000;
export function recentEnough(last,now,retention=48){
  return retention===0||now-last<retention*3600000;
}
// The coordinator and its scheduled check share the same thread ID.
// A running turn takes precedence over a future check on that thread.
export function crewCounts(projects,now){
  const working=new Set(),resting=new Set();
  for(const project of projects){
    for(const chat of project.chats){
      if(chat.nextCheck?.at>now)resting.add(chat.id);
      if(chat.running&&!chat.observed)working.add(chat.id);
    }
    for(const worker of project.workers){
      if(worker.waitUntil>now)resting.add(worker.id);
      else working.add(worker.id);
    }
  }
  for(const id of working)resting.delete(id);
  return {working:working.size,resting:resting.size};
}
export function berths(projects,now,prefs){
  const {capacity,retention}=harborSettings(prefs);
  const staffed=p=>p.live||p.nextCheck?.at>now;
  const eligible=projects.filter(p=>staffed(p)||recentEnough(p.last,now,retention));
  const limit=Math.min(capacities.at(-1),Math.max(capacity,eligible.filter(staffed).length));
  return eligible.sort((a,b)=>Number(!!b.live)-Number(!!a.live)||Number(!!staffed(b))-Number(!!staffed(a))||b.last-a.last).slice(0,limit);
}

// Fit adjoining, independently stepped parcels on a 36 x 20 stud grid.
// No project ID, neighbors, clock, saved layout or RNG enters the floor plan.
function layout(threads,mix,plan){
  const first=threads[0]||{};
  const letters=first.letters??0,lines=first.lines??0;
  const switches=threads.reduce((n,t)=>n+(t.switches||0),0);
  const runs=threads.flatMap(t=>t.runs||[]);
  const ranked=Object.keys(mix).filter(k=>mix[k]).sort((a,b)=>mix[b]-mix[a]);
  const primary=ranked[0]||'review';
  const bays=1+Number(threads.length>1||switches>=6||lines>=4)
    +Number((threads.length>3||switches>=28)&&letters%3!==0);
  const words=first.words??Math.ceil(letters/5),marks=first.punctuation??lines;
  const longest=first.longest??(letters%13);
  const left=!!((plan+words)&1);
  const sideWidth=7+(letters+longest)%6;
  const rearWidth=bays===3?7+lines%3:0;
  const centerWidth=Math.max(15,36-sideWidth-rearWidth-(words+marks)%6);
  const parcels=[];
  function parcel(start,width,depth,front,station,index){
    const volume=mix[station]||0;
    const weight=Math.floor(Math.log2(volume+1));
    const thread=threads[index]||first;
    const courses=thread.courses||[];
    const features=thread.runs||[];
    const shape=(thread.letters||0)+(thread.lines||0)+features.indexOf(station);
    // Architectural vocabulary is tied to the kind and sequence of work.
    const following=features[features.indexOf(station)+1];
    // Dense prose makes high ridges, short clauses make open bridges.
    const clause=words/(1+marks);
    const pitched=longest>clause*2;
    const motif={
      research:following==='review'||(index&&shape%3===0)?'garden':clause>14?'spire':'orrery',
      build:following==='test'&&!pitched?'mill':following==='review'||clause<3?'gate':pitched||shape%2?'lodge':'spire',
      test:following==='build'?'mill':longest>10?'spire':'kiln',dock:threads.length>2?'gate':'junk',
      review:features.includes('dock')?'gate':'garden'
    }[station];
    const stride=2+((thread.letters??letters)+index)%5;
    const steps=1+Math.min(10,Math.floor((weight+Math.log2(1+switches))/stride)+Number(!index));
    const lift=.68+.065*((Math.floor(letters/10)+index*5+features.length)%9);
    // Word cadence and punctuation shape the section independently from the roof.
    const rhythm=words+index*longest+(thread.lines||0);
    const arcade=index>0&&(rhythm+marks)%3===1;
    const floor=index===0?2.85:arcade?2.48:1.04+.35*((marks+index*words)%8);
    const taper=((longest+index+marks)%5)*.103;
    const facets=(rhythm+index)%4;
    const rise=.21+.055*((rhythm+marks)%6);
    const terrace=index>0&&(index===3||(words+marks+index)%4===0||parcels.some(b=>b.motif===motif));
    const stack=[];
    for(let j=0;j<(terrace?1:steps);j++){
      const value=courses[j]??thread.first??plan;
      stack.push([(value>>>j)%3-1,(value>>>(j+5))%3-1]);
    }
    parcels.push({x:(left?1:-1)*(start+width/2-18)*.25,z:(front-depth/2)*.25,
      w:width*.25,d:depth*.25,motif,stack,station,weight,lift,floor,arcade,taper,facets,rise,terrace});
  }
  parcel(sideWidth,centerWidth,Math.min(16+letters%5,18+lines%3),8+lines%3,primary,0);
  parcel(0,sideWidth,Math.min(10+lines%9,11+letters%7),1+letters%7,runs.find(k=>k!==primary)||ranked[1]||primary,1);
  if(rearWidth)parcel(sideWidth+centerWidth,rearWidth,Math.min(9+letters%8,12+lines%6),2+lines%6,runs.slice(2).find(k=>k!==primary&&k!==parcels[1].station)||ranked[2]||'review',2);
  if(bays>1){
    const rear=parcels[1],extra=10+rear.z*4-rear.d*2;
    if(extra>=5){
      const front=rear.z*4-rear.d*2;
      parcel(0,sideWidth,extra,front,runs[3]||'review',3);
    }
  }
  const offset=(36-sideWidth-centerWidth-rearWidth)*.125*(left?1:-1);
  for(const block of parcels)block.x+=offset;
  return parcels;
}

// Read from left to right when looking in from the water. Sample across
// threads so one long coordinator history cannot crowd out every worker.
function rearElevation(threads,mix,width){
  const first=threads[0]||{};
  const count=Math.min(Math.floor(width/.95),3+Number(threads.length>1)+Number((first.lines||0)>1||threads.length>2));
  const door=((first.words??first.letters??0)+(first.punctuation||0))%count;
  const ranking=Object.keys(mix).filter(k=>mix[k]).sort((a,b)=>mix[b]-mix[a]);
  const bays=Array.from({length:count},(_,i)=>{
    const rank=i-Number(i>door);
    const fraction=rank/(count-2);
    const source=threads[Math.round(fraction*(threads.length-1))]||first;
    const runs=source.runs||[],samples=source.courses||[];
    const station=runs[Math.round(fraction*(runs.length-1))]||ranking[rank%Math.max(1,ranking.length)]||'chat';
    const sample=samples[Math.round(fraction*(samples.length-1))]??source.opening??0;
    const volume=Math.floor(Math.log2(1+(mix[station]||0)));
    return {station:i===door?'entry':station,lights:2+((sample>>>3)%3),
      height:Math.min(5,volume),weave:((sample>>>12)^(source.opening||0))&255};
  });
  const changes=threads.reduce((n,s)=>n+(s.switches||0),0);
  return {bays,door,lanterns:1+Number(changes>=3),trim:(first.opening||0)%3,
    growth:Math.min(6,Math.floor(Math.log2(1+threads.reduce((n,s)=>n+s.messages,0))))};
}

// Keep the first observed architecture, including the original roof and wings.
// Charge each floor from the last saved mark. Older workshops keep both
// their existing floors and every action/message earned since the last one.
const layerCosts=[16,32,64,96,160,256,384,640,1024,1536];
const lookoutCost=1024;
export function growWorkshop(key,threads,previous){
  const entries=Object.entries(threads).sort(([a],[b])=>a.localeCompare(b));
  const base=previous?.base??blueprint(key,threads);
  const actions=entries.reduce((n,[,s])=>n+s.actions,0);
  const messages=entries.reduce((n,[,s])=>n+s.messages,0);
  const total=actions+messages;
  if(!total&&!previous)return {plan:base};
  const archived=entries.flatMap(([,s])=>s.prior?[s.prior]:[]);
  const earlier=archived.reduce((n,s)=>n+s.messages+s.actions,0);
  const level=total-base.actions-base.messages-earlier;
  let state=previous??{base,additions:[],mark:0,mix:base.mix,messages};
  if(level-state.mark>=(layerCosts[state.additions.length]??lookoutCost)){
    const mix={...base.mix};
    for(const type of Object.keys(mix))mix[type]=entries.reduce((n,[,s])=>n+(s.mix[type]||0),0);
    const recentMessages=messages-archived.reduce((n,s)=>n+s.messages,0);
    for(const s of archived)for(const type of Object.keys(mix))mix[type]-=s.mix[type]||0;
    const weights=Object.keys(mix).map(type=>[type,Math.max(0,mix[type]-state.mix[type])]);
    weights.push(['chat',Math.max(0,recentMessages-state.messages)]);
    const work=weights.reduce((n,[,weight])=>n+weight,0);
    const ink=hash(entries.map(([,s])=>s.ink??s.courses.join(',')).join('|'));
    const additions=state.additions.slice();
    // New courses are permanent. At the height limit only the lookout changes.
    let mark=state.mark;
    const last=layerCosts.length-1;
    for(let i=Math.min(additions.length,last);i<=last;i++){
      if(i===additions.length){
        if(level-mark<layerCosts[i])break;
        mark+=layerCosts[i];
      }
      // On a large catch-up only build the latest version of the lookout.
      if(i===last)mark+=lookoutCost*Math.floor((level-mark)/lookoutCost);
      const stamp=hash(ink+'|'+i+'|'+mark);
      let pick=stamp%Math.max(work,1);
      const station=weights.find(([,amount])=>(pick-=amount)<0)?.[0]??'chat';
      const wings=base.blocks.map((b,index)=>({b,index})).filter(({b})=>!b.terrace);
      const preferred=wings.find(({b})=>b.station===station);
      const wing=additions[i]?.wing??(i%2===0?0:(preferred??wings[(stamp>>>8)%wings.length]).index);
      additions[i]={station,stamp,wing};
    }
    state={...state,additions,mark,mix,messages:recentMessages};
  }
  const signature=state.additions.length?base.signature+'|'+state.additions.map(a=>a.stamp).join('.'):base.signature;
  const cost=layerCosts[state.additions.length];
  const growth={done:Math.max(0,level-state.mark),needed:cost??lookoutCost,lookout:!cost};
  return {state,plan:{...base,foundation:base.signature,actions,messages,additions:state.additions,signature,growth}};
}
