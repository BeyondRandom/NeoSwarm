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
