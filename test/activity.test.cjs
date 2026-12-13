const test = require('node:test');
const assert = require('node:assert/strict');
const { snapshot, itemEvent, children } = require('../src/activity.cjs');

test('uses native collaboration IDs and attributes work to the child', async () => {
  const parent = [
    { type:'collabAgentToolCall', id:'spawn', receiverThreadIds:['worker-a','worker-b'], tool:'spawn_agent', agentsStates:{'worker-b':{status:'running'}} },
    { type:'agentMessage', id:'private', text:'Parent conversation excerpt' },
    { type:'commandExecution', id:'root-command', command:'git status', exitCode:0 },
    { type:'fileChange', id:'root-patch', changes:[{path:'README.md'}] }
  ];
  const command = { type:'commandExecution', id:'command', command:'node --test', aggregatedOutput:'alpha verified', exitCode:0, completedAtMs:1234 };
  const patch = { type:'fileChange', id:'patch', changes:[{path:'alpha.cjs',diff:'+ console.log("alpha verified")'}] };
  const codex={ async call(method, {threadId}){
    assert.equal(method,'thread/read');
    if(threadId==='worker-b')throw Error('No retained history');
    const root=threadId==='parent';
    return {thread:{name:root?'Observatory Check':null,agentNickname:root?null:'Alpha',cwd:'C:/test',updatedAt:1,turns:[{startedAt:1,status:root?'inProgress':'completed',items:root?parent:[patch,command]}]}};
  } };
  assert.deepEqual(children(parent),['worker-a','worker-b']);
  const data=await snapshot(codex,{id:'parent',cwd:'C:/test'});
  assert.equal(data.name,'Observatory Check');
  assert.equal(data.missingWorkers,1);
  assert.equal(data.grid.find(worker=>worker.id==='worker-b').status,'running');
  assert.ok(!data.events.some(e=>e.id==='private'));
  assert.equal(data.events.find(e=>e.id==='root-command').worker,'parent');
  assert.equal(data.events.find(e=>e.id==='root-patch').worker,'parent');
  const executed=data.events.find(e=>e.id==='command');
  assert.equal(executed.worker,'worker-a');
  assert.equal(executed.detail,'alpha verified');
  assert.equal(executed.station,'test');
  assert.equal(executed.status,'exit 0');
  assert.equal(data.events.find(e=>e.id==='patch').worker,'worker-a');
});
test('separates agent reports from runtime evidence',()=>{
  assert.equal(itemEvent({type:'agentMessage',id:'1',text:'Tests are green'},'child',100).reported,true);
  assert.equal(itemEvent({type:'reasoning',id:'2',text:'thoughts'},'child',100),null);
});

test('reports each model and effort from its own thread or spawn record',async()=>{
  const parent={model:'sample-1.2-sol',reasoningEffort:'medium',turns:[{items:[
    {type:'subAgentActivity',agentThreadId:'a',model:'sample-1-luna',reasoningEffort:'high'},
    {type:'subAgentActivity',agentThreadId:'b',model:'sample-1-luna',reasoningEffort:'medium'},
    {type:'subAgentActivity',agentThreadId:'c'}
  ]}]};
  const threads={parent,a:{model:'sample-1.1-terra',reasoningEffort:'low'},b:{},c:{}};
  const data=await snapshot({call:async(_,p)=>({thread:threads[p.threadId]})},{id:'parent'});
  assert.deepEqual(data.grid.map(w=>[w.model,w.reasoningEffort]),[
    ['sample-1.2-sol','medium'],['sample-1.1-terra','low'],['sample-1-luna','medium'],[undefined,undefined]
  ]);
});

test('observer drains oversized replies and preserves split UTF-8 and following records',()=>{
  const {readReplies}=require('../src/codex.cjs');
  const stream=new (require('node:events').EventEmitter)();
  const accepted=[],rejected=[];
  readReplies(stream,line=>accepted.push(JSON.parse(line)),id=>rejected.push(id),64);
  for(const byte of Buffer.from('{"id":123,"result":"'+ 'x'.repeat(70)))stream.emit('data',Buffer.from([byte]));
  const chunk=Buffer.alloc(65536,97);
  for(let i=0;i<9000;i++)stream.emit('data',chunk);
  const tail=Buffer.from('"}\n{"id":124,"result":"海"}\r\n{"id":125}\n');
  stream.emit('data',tail.subarray(0,tail.indexOf('海')+1));
  stream.emit('data',tail.subarray(tail.indexOf('海')+1));
  assert.deepEqual(rejected,[123]);
  assert.deepEqual(accepted,[{id:124,result:'海'},{id:125}]);
});

test('archive retries smaller pages and rereads active turns while reusing completed work',async()=>{
  const calls=[];
  const codex={async call(method,{threadId,includeTurns,turnId,cursor,limit}){
    assert.ok(!includeTurns, 'unknown-size chats must never request the entire history');
    if(limit===100)throw Object.assign(Error('too large'),{code:'REPLY_LIMIT'});
    if(method==='thread/read')return {thread:{id:threadId}};
    if(method==='thread/turns/list')return cursor?{data:[{id:'new',status:'inProgress'}]}:
      {data:[{id:'old',completedAt:1,status:'completed'}],nextCursor:'next'};
    calls.push(turnId);
    return {data:[{item:{type:'commandExecution',id:turnId,command:'node --test'}}]};
  }};
  for(let i=0;i<2;i++){
    const result=await snapshot(codex,{id:'big'});
    assert.equal(result.signals[0][1].actions,2);
    assert.equal(result.grid[0].status,'inProgress');
  }
  assert.deepEqual(calls,['old','new','new']);
});

test('compact archive keeps the same building signals and reserves full tasks for recent turns',async()=>{
  const {buildingSignals}=require('../src/activity.cjs');
  const turns=Array.from({length:9},(_,i)=>({id:String(i),completedAt:i+1,status:'completed',items:[
    {type:'userMessage',content:[{type:'text',text:'Harbor '+i}]},
    {type:'commandExecution',command:i%2?'node --test':'git status',exitCode:0,aggregatedOutput:'a'.repeat(10000)},
    {type:'agentMessage',text:'done '+i}
  ]}));
  const codex={async call(method,{threadId,turnId}){
    if(method==='thread/read')return {thread:{id:threadId}};
    if(method==='thread/turns/list')return {data:turns.map(({items,...turn})=>turn)};
    return {data:turns[turnId].items.map(item=>({item}))};
  }};
  const result=await snapshot(codex,{id:'compact'});
  assert.deepEqual(result.signals[0][1],buildingSignals({turns}));
  assert.equal(result.events.length,5);
  assert.equal(result.events[0].detail.length,2400);
});
