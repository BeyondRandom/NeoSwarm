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
