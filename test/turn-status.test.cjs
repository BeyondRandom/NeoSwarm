const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const {observedTurnStatus} = require('../src/turn-status.cjs');

test('recognizes live desktop work while respecting terminal, unrelated and stale records', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'neoswarm-status-'));
  t.after(() => fs.rm(dir, {recursive:true, force:true}));
  const thread = {id:'chat-a', path:path.join(dir,'session.jsonl')};
  const turn = {id:'turn-a', status:'interrupted', completedAt:null};
  const now = Date.now();
  const event = (type, id=turn.id) => JSON.stringify({timestamp:new Date(now),type:'event_msg',
    payload:{type,thread_id:thread.id,turn_id:id}})+'\n';
  await fs.writeFile(thread.path,event('item_completed','other'));
  assert.equal(await observedTurnStatus(thread,turn,now),'interrupted');
  await fs.appendFile(thread.path,event('item_completed'));
  assert.equal(await observedTurnStatus(thread,turn,now),'inProgress');
  assert.equal(await observedTurnStatus(thread,turn,now+130000),'interrupted');
  for (const [type,status] of [['task_complete','completed'],['turn_aborted','interrupted']]){
    await fs.appendFile(thread.path,event(type)+event('item_completed'));
    assert.equal(await observedTurnStatus(thread,turn,now),status);
  }
});

test('desktop clock waits keep the worker visible only for the matching unfinished call', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),'neoswarm-clock-'));
  t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const thread={id:'chat',path:path.join(dir,'session.jsonl'),turns:[]};
  const start=Date.now()-300000;
  const turn={id:'turn',status:'interrupted',startedAt:Math.floor(start/1000),items:[]};
  const record=(type,payload)=>JSON.stringify({timestamp:new Date(start),type,payload})+'\n';
  const sleep=record('response_item',{type:'function_call',name:'sleep',namespace:'clock',arguments:'{"duration_ms":685000}',call_id:'timer'});
  const usage=record('token_usage_record',{turn_id:turn.id});
  const write=content=>fs.writeFile(thread.path,content);
  await write(sleep+usage);
  const {snapshot}=require('../src/activity.cjs');
  const {active}=await import('../src/village.mjs');
  const codex={call:async()=>({thread:{...thread,turns:[turn]}})};
  const {grid}=await snapshot(codex,thread);
  assert.ok(active(grid[0]));
  assert.equal(grid[0].waitUntil,start+685000);
  assert.equal(await observedTurnStatus(thread,turn,start+685000),'interrupted');
  for(const content of [
    sleep+record('token_usage_record',{turn_id:'another'}),
    sleep+record('token_usage_record',{turn_id:turn.id,thread_id:'different'}),
    sleep+usage+record('response_item',{type:'function_call_output',call_id:'timer'}),
    sleep+usage+record('event_msg',{type:'turn_aborted',turn_id:turn.id}),
    sleep.replace('clock','different')+usage,
    sleep.replace('685000','-1')+usage,
    sleep.replace('685000','43200001')+usage
  ]){
    await write(content);
    assert.equal(await observedTurnStatus(thread,turn),'interrupted');
  }
});
