import test from 'node:test';
import assert from 'node:assert/strict';
import {blueprint,berths,stay} from '../src/village.mjs';

test('idle berths expire at 48 hours and oldest idle yields first',()=>{
  const now=stay*2;
  const list=Array.from({length:5},(_,i)=>({key:i,last:now-1000*(i+1)}));
  assert.equal(berths(list,now).length,5);
  const live={key:5,live:true,last:0};
  assert.deepEqual(berths([...list,live],now).map(p=>p.key),[5,0,1,2,3]);
  assert.deepEqual(berths([...list,live],now+stay),[live]);
  assert.equal(berths(list,now+stay-1000).length,0);
  assert.equal(berths(list,now+stay-1001).length,1);
});
test('every live project gets room even when five are already working',()=>{
  const busy=Array.from({length:9},(_,key)=>({key,live:true,last:0}));
  assert.equal(berths(busy,stay*3).length,9);
});
import {buildingSignals} from '../src/activity.cjs';

test('architecture responds to chat and action content, ignoring private records and output',()=>{
  const signal=(text,command,output)=>buildingSignals({turns:[{items:[
    {type:'userMessage',content:[{type:'text',text}]},
    {type:'reasoning',text:output},
    {type:'commandExecution',command,aggregatedOutput:output,status:'completed'}
  ]}]});
  const first=signal('Make a game','npm test','one');
  assert.deepEqual(first,signal('Make a game','npm test','two'));
  assert.equal(first.mix.test,1);
  assert.notEqual(first.opening,signal('Read a book','npm test').opening);
  const second=signal('Make a game','npm run build');
  assert.notEqual(blueprint('p',{a:first}).signature,blueprint('p',{a:second}).signature);
  assert.deepEqual(blueprint('p',{a:first,b:second}),blueprint('p',{b:second,a:first}));
  assert.equal(blueprint('p',{a:first,b:second}).actions,2);
});

test('stud plans follow chat and action evidence independently of project name',()=>{
  const data={opening:17,letters:158,lines:4,actions:32,messages:9,courses:[14,27],first:14,mix:{build:30,test:2},switches:2,runs:['build','test','build']};
  const plan=(changes,key='p')=>blueprint(key,{a:{...data,...changes}}).blocks;
  assert.deepEqual(plan({}),plan({},'different'));
  assert.notDeepEqual(plan({}),plan({letters:159}));
  assert.notDeepEqual(plan({}),plan({courses:[15,27]}));
  assert.notDeepEqual(plan({}),plan({mix:{research:31,build:1}}));
  assert.ok(plan({switches:35}).length>plan({}).length);
  for(let i=0;i<100;i++){
    const blocks=plan({letters:i,lines:i%9,switches:i});
    for(const [j,b] of blocks.entries()){
      assert.ok(Math.abs(b.x)+b.w/2<=4.5 && Math.abs(b.z)+b.d/2<=2.5);
      for(const c of blocks.slice(j+1))assert.ok(Math.abs(c.x-b.x)>=(c.w+b.w)/2||Math.abs(c.z-b.z)>=(c.d+b.d)/2);
    }
  }
});

test('opening text structure changes geometry even at equal length and activity',()=>{
  const design=text=>{
    const s=buildingSignals({turns:[{items:[{type:'userMessage',content:[{type:'text',text}]}]}]});
    return blueprint('same',{a:{...s,opening:1}}).blocks;
  };
  const a=design('Design the harbor');
  assert.notDeepEqual(a,design('Design the harbor'.replace(' ','-')));
  assert.notDeepEqual(a,design('Designthe  harbor'));
  assert.deepEqual(a,design('Design the harbor'));
});

test('rear workshop bays are reproducible from chat structure and the sequence of logged work',async()=>{
  const history=(text,commands)=>buildingSignals({turns:[{items:[
    {type:'userMessage',content:[{type:'text',text}]},
    ...commands.map(command=>({type:'commandExecution',command,status:'completed'}))
  ]}]});
  const build=history('Make a game',['npm run build','npm test']);
  const testFirst=history('Make a game',['npm test','npm run build']);
  const original=blueprint('a',{main:build});
  assert.deepEqual(original.rear,blueprint('b',{renamed:build}).rear);
  assert.deepEqual(original.mix,blueprint('a',{main:testFirst}).mix);
  assert.notDeepEqual(original.rear,blueprint('a',{main:testFirst}).rear);
  assert.notDeepEqual(original.rear,blueprint('a',{main:history('Make a game, please!',['npm run build','npm test'])}).rear);
  assert.equal(original.rear.bays[original.rear.door].station,'entry');
  const {T,building}=await import('../src/geometry.js');
  function wall(plan){
    const {room}=building(new T.Group(),plan),parts=[];
    for(const mesh of room.children.filter(o=>o.isInstancedMesh)){
      const matrix=new T.Matrix4();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        if(matrix.elements[14]<-2.91)parts.push(matrix.toArray());
      }
    }
    assert.ok(parts.length>50&&parts.flat().every(Number.isFinite));
    return parts;
  }
  assert.notDeepEqual(wall(original),wall(blueprint('a',{main:testFirst})));
  assert.deepEqual(wall(original),wall(blueprint('b',{main:build})));
  wall(blueprint('empty',{}));
});

import {crewCounts} from '../src/village.mjs';
test('crew counts unique workers, timed waits and scheduled coordinators, never idle buildings',()=>{
  const chats=[{id:'idle'},{id:'waiting',nextCheck:{at:120}},{id:'scheduled',nextCheck:{at:140}},
    {id:'expired',nextCheck:{at:100}},{id:'running',nextCheck:{at:150}}];
  const workers=[{id:'running'},{id:'sub'},{id:'waiting',waitUntil:110},{id:'sub'}];
  assert.deepEqual(crewCounts([{chats,workers}],100),{working:2,resting:2});
  assert.deepEqual(crewCounts([{chats,workers}],140),{working:3,resting:0});
  assert.deepEqual(crewCounts([{chats,workers:[]}],150),{working:0,resting:0});
});
test('scheduled projects keep a berth only while the check is upcoming or activity is recent',()=>{
  const now=stay*2;
  const scheduled={key:'check',last:0,nextCheck:{at:now+1}};
  const recent=Array.from({length:5},(_,i)=>({key:i,last:now-i}));
  assert.deepEqual(berths([...recent,scheduled],now),[scheduled,...recent.slice(0,4)]);
  assert.deepEqual(berths([...recent,scheduled],now+1),recent);
});
test('live thread fallback yields to an observed timed wait',()=>{
  const chat={id:'root',running:true};
  assert.deepEqual(crewCounts([{chats:[chat],workers:[]}],0),{working:1,resting:0});
  assert.deepEqual(crewCounts([{chats:[{...chat,observed:true}],workers:[{id:'root',waitUntil:10}]}],0),{working:0,resting:1});
});

import {growWorkshop,harborSettings,capacities,retentionHours} from '../src/village.mjs';
test('saved harbor settings validate old files and every capacity and retention combination',()=>{
  assert.deepEqual(capacities,[1,2,3,4,5,6,7,8,9,10,11,12]);
  assert.deepEqual(harborSettings({capacity:-1,retention:null}),{capacity:5,retention:48});
  const now=1000*3600000;
  const list=Array.from({length:36},(_,i)=>({key:i,last:now-i*24*3600000}));
  for(const capacity of capacities)for(const retention of retentionHours){
    const prefs=harborSettings(JSON.parse(JSON.stringify({capacity,retention})));
    const displayed=berths([...list].reverse(),now,prefs);
    assert.deepEqual(displayed,list.slice(0,Math.min(capacity||36,retention?retention/24:36)));
    const protectedList=list.slice(0,30).map((p,i)=>({...p,last:0,live:i%2===0,nextCheck:{at:now+1}}));
    assert.equal(berths(protectedList,now,prefs).length,12);
  }
});
const samples=(n,type='chat',text='Harbor sketches')=>buildingSignals({turns:[{items:[
  {type:'userMessage',content:[{type:'text',text}]},
  ...Array.from({length:n},(_,i)=>type==='chat'?{type:'agentMessage',text:text+i}:{type:'commandExecution',command:'npm test '+i})
]}]});
test('foundations survive new threads, growth, restarts and replayed or incomplete snapshots',()=>{
  assert.equal(growWorkshop('x',{}).state,undefined);
  const start=growWorkshop('x',{z:samples(1)});
  const next=growWorkshop('x',{z:samples(17)},start.state);
  assert.equal(next.plan.additions[0].station,'chat');
  const later=growWorkshop('x',{a:samples(32,'test'),z:samples(17)},JSON.parse(JSON.stringify(next.state)));
  assert.deepEqual(later.plan.additions[0],next.plan.additions[0]);
  assert.equal(later.plan.additions.at(-1).station,'test');
  assert.deepEqual(later.plan.blocks,start.plan.blocks);
  assert.deepEqual(later.plan.rear,start.plan.rear);
  assert.equal(later.plan.seed,start.plan.seed);
  for(const threads of [{z:samples(1)},{z:samples(17),a:samples(32,'test')}]){
    assert.equal(growWorkshop('x',threads,later.state).plan.signature,later.plan.signature);
  }
});
test('new message content shapes each extension and the cap keeps evolving at maximum height',()=>{
  const start=growWorkshop('x',{a:samples(1)});
  const extend=(n,text,state=start.state)=>growWorkshop('x',{a:samples(n,'chat',text)},state);
  const a=extend(17,'Shell'),b=extend(17,'Tide');
  assert.notEqual(a.plan.signature,b.plan.signature);
  const tall=extend(4209,'Shell',a.state),final=extend(5233,'Shell',tall.state);
  assert.equal(final.plan.additions.length,10);
  assert.deepEqual(tall.plan.additions.slice(0,-1),final.plan.additions.slice(0,-1));
  assert.notEqual(final.plan.signature,tall.plan.signature);
});
test('slower growth keeps saved floors and credits work from the previous schedule',()=>{
  const start=growWorkshop('x',{a:samples(1)});
  const advance=(level,state=start.state)=>growWorkshop('x',{a:samples(level+1)},state);
  assert.equal(advance(15).plan.additions.length,0);
  assert.equal(advance(632).plan.additions.length,6);
  const saved={...advance(2672).state,mark:416}; // Original ninth-floor milestone.
  const pending=advance(620,saved);
  assert.equal(pending.state,saved);
  assert.deepEqual(pending.plan.growth,{done:204,needed:1536,lookout:false});
  const complete=advance(416+1536,pending.state);
  assert.deepEqual(complete.plan.additions.slice(0,9),saved.additions);
  assert.deepEqual(complete.plan.growth,{done:0,needed:1024,lookout:true});
  const oldLookout={...complete.state,mark:632};
  assert.equal(advance(632+1023,oldLookout).state,oldLookout);
  const renewed=advance(632+3*1024+11,oldLookout);
  assert.deepEqual(renewed.plan.growth,{done:11,needed:1024,lookout:true});
  assert.deepEqual(renewed.plan.additions.slice(0,9),saved.additions);
  assert.notEqual(renewed.plan.signature,complete.plan.signature);
});
test('roof lifts above fixed room geometry for every activity type',async()=>{
  const {T,building}=await import('../src/geometry.js');
  const start=growWorkshop('x',{a:samples(1)});
  const grown=growWorkshop('x',{a:samples(4209)},start.state);
  const roomParts=h=>h.room.children.filter(c=>c.isInstancedMesh).map(c=>Array.from(c.instanceMatrix.array));
  const reference=roomParts(building(new T.Group(),start.plan));
  for(const station of ['test','chat','build','review','research','dock']){
    const plan={...grown.plan,additions:grown.plan.additions.map(a=>({...a,station}))};
    const h=building(new T.Group(),plan,0);
    assert.deepEqual(roomParts(h),reference);
    assert.ok(h.lifts.length>0);
    assert.ok(h.lifts.every(l=>l.added>0&&l.fixed===0));
    h.node.traverse(c=>{if(c.isInstancedMesh)assert.ok(c.instanceMatrix.array.every(Number.isFinite));});
    assert.equal(building(new T.Group(),plan).lifts.length,0);
  }
});

test('staggered courses vary in width and keep substantial support from the floor below',async()=>{
  const {setback}=await import('../src/geometry.js');
  const centers=new Set();
  for(let n=1;n<=80;n++){
    const plan=blueprint('x',{a:samples(n,'test','Post office '+n+' near the river')});
    for(const block of plan.blocks){
      let prev={x:block.x,z:(block.z+.48)/.82,w:block.w,d:block.d/.82};
      for(let i=0;i<10;i++){
        const next=setback(block,prev,Math.imul(n+i*17,2654435761)>>>0);
        for(const [axis,size] of [['x','w'],['z','d']]){
          const overlap=(prev[size]+next[size])/2-Math.abs(prev[axis]-next[axis]);
          assert.ok(overlap>=Math.min(prev[size],next[size])*.65);
        }
        assert.ok(Math.abs(next.x)+next.w/2<=4.97);
        assert.ok(Math.abs(next.z*.82-.48)+next.d*.41<=2.89);
        centers.add(next.x);
        prev=next;
      }
    }
  }
  assert.ok(centers.size>50);
});

test('opening old chat history leaves growth unchanged until new activity arrives',()=>{
  const first=samples(2);
  const start=growWorkshop('x',{a:first});
  const archived=samples(900);
  const prior={actions:archived.actions,messages:archived.messages,mix:archived.mix};
  const reopened=growWorkshop('x',{a:first,b:{...archived,prior}},start.state);
  assert.deepEqual(reopened.plan.growth,{done:0,needed:16,lookout:false});
  const next=growWorkshop('x',{a:first,b:{...samples(916),prior}},reopened.state);
  assert.equal(next.plan.additions.length,1);
  assert.equal(next.plan.additions[0].station,'chat');
});

test('large and unlimited preferences migrate to twelve even under heavy live load',()=>{
  for(const capacity of [0,17,24]){
    assert.deepEqual(harborSettings({capacity,retention:0}),{capacity:12,retention:0});
    const all=Array.from({length:26},(_,key)=>({key,last:key,live:key<13,nextCheck:{at:99}}));
    assert.deepEqual(berths(all,50,{capacity,retention:0}).map(p=>p.key),[12,11,10,9,8,7,6,5,4,3,2,1]);
  }
});

test('construction can wind back and restore exact finished brick transforms',async()=>{
  const {assemble,sharedCourses}=await import('../src/construction.js');
  const {T,building}=await import('../src/geometry.js');
  const base=growWorkshop('x',{a:samples(1)});
  const grown=growWorkshop('x',{a:samples(4209)},base.state);
  const renewed=growWorkshop('x',{a:samples(5233)},grown.state);
  assert.equal(sharedCourses(grown.plan,renewed.plan),9);
  const {lifts}=building(new T.Group(),grown.plan,0);
  const matrices=()=>lifts.flatMap(l=>l.extension.children.map(m=>m.instanceMatrix.array.slice()));
  const finished=matrices();
  for(const t of [0,.45,1,.45,0,1]){
    assemble(lifts,t);
    if(t===0)assert.ok(lifts.every(l=>!l.extension.visible&&l.capRoot.position.equals(l.start)));
    if(t===.45)assert.notDeepEqual(matrices(),finished);
    if(t===1)assert.deepEqual(matrices(),finished);
  }
});

test('the same activity inherits each wing’s footprint and roof vocabulary',async()=>{
  const {storey}=await import('../src/geometry.js');
  const base={x:0,z:0,w:6,d:4,facets:0,taper:.206,rise:.32};
  const below={...base,z:.48/.82,d:4/.82};
  const record={stamp:523132,station:'build'};
  const layer=(motif,index=1,facets=0)=>storey({...base,motif,facets},below,record,index);
  assert.equal(layer('gate').split,true);
  assert.equal(layer('mill',0).split,true);
  assert.equal(layer('garden').gallery,true);
  assert.equal(layer('lodge').gallery,false);
  assert.ok(layer('spire',7).w<layer('spire',0).w);
  for(const frame of [layer('orrery'),layer('kiln'),layer('lodge',1,2)]){
    assert.ok(frame.drum);
    assert.equal(frame.w,frame.d);
  }
  assert.deepEqual(layer('orrery'),layer('orrery'));
  assert.notDeepEqual(layer('orrery'),storey({...base,motif:'orrery'},below,{...record,stamp:89223},1));
});

test('lit rooms share a clock across panes and keep separate geometry from lanterns',async()=>{
  const {T,batch}=await import('../src/geometry.js');
  const {windowMaterial,windowTime}=await import('../src/windows.js');
  const group=new T.Group(),b=batch(group);
  for(let i=0;i<2;i++)b.box(i,1,1,1,1,1,0xffffff,{seed:.25,start:i/2,width:.5});
  b.box(0,0,0,1,1,1,0xffffff,true);
  b.finish();
  const [screens,lantern]=group.children;
  assert.equal(screens.material,windowMaterial(2));
  assert.deepEqual([...screens.geometry.attributes.screenBay.array],[.25,0,.5,0,.25,.5,.5,0]);
  assert.equal(lantern.geometry.attributes.screenBay,undefined);
  assert.equal(screens.userData.bundle,undefined);
  const shaders=[0,1,2].map(i=>{
    const program={vertexShader:'',fragmentShader:'',uniforms:{}};
    windowMaterial(i).onBeforeCompile(program);
    return program.uniforms;
  });
  windowTime(42,.5);
  assert.ok(shaders.every(s=>s.windowClock.value===42&&s.daylight.value===.5));
  assert.ok(shaders[0].activity.value<shaders[1].activity.value&&shaders[1].activity.value<shaders[2].activity.value);
  let disposed=false;
  screens.geometry.addEventListener('dispose',()=>{disposed=true;});
  screens.dispose();
  assert.ok(disposed);
});

test('A-frame tiles stay separated along both slopes at every lodge pitch',async()=>{
  const {building,T}=await import('../src/geometry.js');
  const matrix=new T.Matrix4();
  for(const tiers of [1,2,3])for(let pitch=0;pitch<21;pitch++){
    const plan=blueprint('roof',{a:samples(4)});
    plan.blocks[0].motif='lodge';
    plan.tiers=tiers;
    plan.plan=pitch<<12;
    const cap=building(new T.Group(),plan).crowns[0].parent;
    const rows=[[],[]];
    for(const mesh of cap.children){
      if(!mesh.isInstancedMesh)continue;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        const e=matrix.elements;
        // Sample the central column on either side of the ridge.
        if(Math.abs(e[14])>1e-5||Math.abs(e[10]-.48)>1e-5)continue;
        rows[Number(e[1]>0)].push({x:e[12],y:e[13],length:Math.hypot(e[4],e[5])});
      }
    }
    for(const tiles of rows){
      assert.equal(tiles.length,16);
      tiles.sort((a,b)=>a.y-b.y);
      for(let i=1;i<tiles.length;i++){
        const a=tiles[i-1],b=tiles[i];
        const gap=Math.hypot(a.x-b.x,a.y-b.y)-(a.length+b.length)/2;
        assert.ok(gap>.01&&gap<.014);
      }
    }
  }
});

test('the roof stays on a full-width floor plate during growth and retraction',async()=>{
  const {assemble}=await import('../src/construction.js');
  const {T,building}=await import('../src/geometry.js');
  const base=growWorkshop('x',{a:samples(1)});
  const {plan}=growWorkshop('x',{a:samples(4209)},base.state);
  for(const existing of [0,2]){
    const {lifts}=building(new T.Group(),plan,existing);
    assert.ok(lifts.some(l=>l.floors.length>1));
    for(const t of [.001,.12,.38,.5,.92,1,.89,.4,.01,0,1]){
      assemble(lifts,t);
      for(const lift of lifts){
        const {capRoot,extension,start,end}=lift;
        if(!t){assert.equal(extension.visible,false);continue;}
        const roof=capRoot.position;
        if(t===1)assert.ok(roof.equals(end));
        const level=roof.y-start.y;
        const trim=capRoot.children[0].instanceMatrix.array;
        let supported=false;
        for(const mesh of extension.children){
          const a=mesh.instanceMatrix.array;
          for(let j=0;j<mesh.count*16;j+=16){
            assert.ok(a[j+13]<=level+.12);
            if(a[j]>.5&&a[j+10]>.5&&Math.abs(a[j+13]+a[j+5]/2-level)<1e-5){
              assert.ok(Math.abs(a[j+12]-roof.x-trim[12])<1e-5);
              assert.ok(Math.abs(a[j+14]-roof.z-trim[14])<1e-5);
              supported=true;
            }
          }
        }
        assert.ok(supported,'missing support at '+t);
      }
    }
  }
});

test('solid courses recur at a stable interval inherited from the wing',async()=>{
  const {storey}=await import('../src/geometry.js');
  const intervals=new Set();
  for(const facets of [0,1,2,3]){
    const block={x:0,z:0,w:6,d:4,facets,taper:.2,rise:.32,motif:'garden'};
    const rows=[];
    for(let i=0;i<10;i++){
      const layer=storey(block,block,{stamp:i*7919,station:'dock'},i);
      assert.equal(layer.gallery,!layer.solid);
      if(layer.solid)rows.push(i);
    }
    const interval=rows[1]-rows[0];
    assert.ok(rows.slice(1).every((r,i)=>r-rows[i]===interval));
    intervals.add(interval);
  }
  assert.deepEqual(intervals,new Set([3,4]));
});
