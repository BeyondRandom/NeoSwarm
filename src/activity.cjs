const { observedTurn } = require('./turn-status.cjs');
const { text } = require('./local.cjs');
const eventTypes = new Set(['commandExecution', 'fileChange', 'mcpToolCall', 'dynamicToolCall', 'webSearch', 'imageView', 'imageGeneration', 'mcpResourceRead', 'plan', 'enteredReviewMode', 'exitedReviewMode', 'agentMessage', 'collabAgentToolCall', 'collabToolCall', 'subAgentActivity']);

function clip(value, limit) {
  return typeof value === 'string' ? value.slice(0, limit).replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '') : '';
}
function itemEvent(item, worker, fallback) {
  if(item.archivedEvent)return item.archivedEvent;
  if (!eventTypes.has(item.type)) return null;
  const event = { id: item.id, worker, time: item.completedAtMs || item.startedAtMs || fallback, type: item.type, status: item.status, detail: '' };
  switch (item.type) {
    case 'commandExecution':
      event.label = clip(item.command, 300);
      event.detail = clip(item.aggregatedOutput, 2400);
      if (Number.isInteger(item.exitCode)) event.status = 'exit ' + item.exitCode;
      event.station = /\b(test|pytest|vitest|jest|lint|eslint|typecheck|check)\b|--noEmit\b/i.test(item.command || '') ? 'test' :
        item.commandActions?.some(action => ['read', 'search', 'listFiles'].includes(action.type)) ? 'research' : 'build';
      break;
    case 'fileChange':
      event.label = (item.changes || []).slice(0, 8).map(change => text(change.path, 200)).join(', ') || 'File changes';
      event.detail = (item.changes || []).slice(0, 5).map(change => clip(change.diff, 400)).join('\n');
      event.station = 'build';
      break;
    case 'agentMessage':
      event.label = clip(item.text, 500);
      event.detail = clip(item.text, 1600);
      event.reported = true;
      break;
    case 'imageView': case 'mcpResourceRead':
      event.label = item.type === 'imageView' ? 'Inspect image' : 'Read resource';
      event.station = 'research'; break;
    case 'imageGeneration':
      event.label = 'Generate image'; event.station = 'build'; break;
    case 'plan': case 'enteredReviewMode': case 'exitedReviewMode':
      event.label = item.type === 'plan' ? 'Update plan' : 'Review work';
      event.station = 'review'; break;
    case 'webSearch':
      event.label = clip(item.query || item.action?.query || 'Web search', 250);
      event.station = 'research';
      break;
    case 'mcpToolCall':
    case 'dynamicToolCall':
      event.label = [item.server, item.tool].filter(Boolean).join(' / ');
      const tool = item.tool || '';
      if (/verify|validate|run_tests|lint|typecheck/i.test(tool)) event.station = 'test';
      else if (/generate|create_file|write_file|apply_patch|edit_file/i.test(tool)) event.station = 'build';
      else if (/browser|search|browse|read|inspect|lookup|list_|fetch/i.test(tool)) event.station = 'research';
      else event.station = 'review';
      break;
    case 'subAgentActivity':
      event.label = 'Worker ' + (item.kind || 'activity');
      event.target = item.agentThreadId;
      break;
    default:
      event.label = (item.tool || 'Worker collaboration').replace(/_/g, ' ');
      event.target = item.receiverThreadIds?.[0] || item.receiverThreadId || item.newThreadId;
      event.station = /send.?input|message|handoff/i.test(item.tool || '') ? 'dock' : 'review';
      event.handoff = Boolean(event.target && item.status === 'completed' && /send.?input|message|handoff/i.test(item.tool || ''));
  }
  if(event.station==='build')event.job=item.type==='imageGeneration' || /generate|render|asset/i.test(item.tool || '')?'focus':'feed';
  if(event.station==='research')event.job=item.type==='imageView'?'orbit':item.type==='webSearch' || /browser|browse|web/i.test(item.tool || '')?'sight':item.type==='mcpResourceRead'?'sample':'lookup';
  if(event.station==='test')event.job=event.status==='exit 0'?'verify':item.type==='commandExecution'?'probe':'align';
  if(event.station==='review')event.job=item.type==='plan'?'chart':'aim';
  if(event.station==='dock')event.job=event.handoff?'load':'belt';
  return event.label ? event : null;
}
function children(items) {
  const ids = new Set();
  for (const item of items) {
    if (item.type === 'collabAgentToolCall' || item.type === 'collabToolCall') {
      for (const id of item.receiverThreadIds || [item.newThreadId || item.receiverThreadId]) if (id) ids.add(id);
    } else if (item.type === 'subAgentActivity' && item.agentThreadId) ids.add(item.agentThreadId);
  }
  return [...ids];
}
// Keep only the fields used by the harbor. Never cache raw tool output,
// attachments or reasoning from the archive.
function harborItem(item,historical){
  if(item.type==='userMessage')return {type:item.type,id:item.id,content:item.content?.map(p=>p.type==='text'?p:{type:p.type})};
  if(!eventTypes.has(item.type))return null;
  if(historical&&item.type!=='agentMessage'){
    const e=itemEvent(item,'',0);
    if(!e?.station)return null;
    return {type:item.type,archivedEvent:{station:e.station,label:e.label,status:e.status,job:e.job}};
  }
  const {type,id,text,startedAtMs,completedAtMs,status,command,commandActions,exitCode,
    tool,server,query,action,agentThreadId,kind,receiverThreadIds,receiverThreadId,
    newThreadId,agentsStates,model,reasoningEffort}=item;
  return {type,id,text,startedAtMs,completedAtMs,status,command,commandActions,exitCode,
    tool,server,query,action,agentThreadId,kind,receiverThreadIds,receiverThreadId,
    newThreadId,agentsStates,model,reasoningEffort,
    changes:item.changes?.map(c=>({path:c.path,diff:clip(c.diff,400)})),
    aggregatedOutput:clip(item.aggregatedOutput,2400)};
}
async function pages(codex,method,params,project=row=>row){
  let cursor,limit=100;
  const rows=[];
  for(;;){
    let page;
    try{page=await codex.call(method,{...params,cursor,limit,sortDirection:'asc'});}
    catch(error){
      if(error.code!=='REPLY_LIMIT'||limit===1)throw error;
      limit=Math.ceil(limit/2);
      continue;
    }
    for(const row of page.data){
      const value=project(row);
      if(value)rows.push(value);
    }
    if(page.nextCursor&&page.nextCursor===cursor)throw new Error('Codex cursor did not advance');
    cursor=page.nextCursor;
    if(!cursor)break;
  }
  return rows;
}
const archives=new Map();
async function readArchive(codex,thread,preview){
  const threadId=thread.id;
  const turns=await pages(codex,'thread/turns/list',{threadId,itemsView:'notLoaded'});
  const previous=archives.get(threadId);
  const finished=new Map();
  for(const [index,turn] of turns.entries()){
    const historical=preview&&index<turns.length-5;
    const cached=preview&&turn.completedAt&&previous?.get(turn.id);
    if(cached)turn.items=cached;
    else{
      const params={threadId,turnId:turn.id,...(preview?{deferOutput:{}}:{})};
      turn.items=await pages(codex,'thread/items/list',params,({item,startedAtMs,completedAtMs})=>{
        const value=harborItem(item,historical);
        if(value){
          if(historical)return structuredClone(value);
          if(!preview&&item.type!=='userMessage'&&item.type!=='agentMessage'){
            const body=actionBody(item);
            // Copy the excerpt so a sliced string cannot pin a multi-MB response.
            value.logBody=body.length>8192?Buffer.from(body.slice(0,8192)).toString()+'\n… [output shortened]':body;
          }
          value.startedAtMs??=startedAtMs;
          value.completedAtMs??=completedAtMs;
        }
        // JSON substrings can otherwise keep the entire page, including
        // screenshots and command results, alive for the life of the cache.
        return value&&structuredClone(value);
      });
    }
    if(preview&&turn.completedAt)finished.set(turn.id,turn.items);
  }
  if(preview){
    archives.delete(threadId);
    archives.set(threadId,finished);
    if(archives.size>12)archives.delete(archives.keys().next().value);
  }
  return {...thread,turns};
}
async function readThread(codex,id,preview){
  const {thread}=await codex.call('thread/read',{threadId:id});
  if(!thread.id||thread.turns?.length)return thread;
  const stat=thread.path&&await require('node:fs/promises').stat(thread.path).catch(()=>null);
  // Older desktop catalogs can point to a moved rollout. Unknown sizes need paging too.
  if(stat && stat.size<12*1024*1024){
    try{return (await codex.call('thread/read',{threadId:id,includeTurns:true})).thread;}
    catch(error){if(error.code!=='REPLY_LIMIT')throw error;}
  }
  return readArchive(codex,thread,preview);
}
async function recent(codex, id, turnLimit) {
  const thread = await readThread(codex,id,!!turnLimit);
  const turns = turnLimit ? (thread.turns || []).slice(-turnLimit) : thread.turns || [];
  if (turnLimit && turns.length) {
    const last = turns.at(-1);
    turns[turns.length - 1] = await observedTurn(thread, last);
  }
  return { thread, turns, items: turns.flatMap(turn => turn.items || []) };
}
function workerTask(items) {
  const actions = items.filter(item => eventTypes.has(item.type) && item.type !== 'subAgentActivity');
  const item = actions.findLast(action => action.status === 'inProgress' || action.status === 'running') ||
    actions.findLast(action => action.type !== 'agentMessage') || actions.at(-1);
  if (!item) return null;
  const event = itemEvent(item, '', 0);
  const action = item.commandActions?.find(entry => ['read', 'search', 'listFiles'].includes(entry.type));
  const file = value => String(value || '').split(/[\\/]/).at(-1);
  let summary;
  switch (item.type) {
    case 'commandExecution':
      if (event?.station === 'test') summary = 'Running tests';
      else if (action?.type === 'read') summary = 'Reading ' + (file(action.path || action.name) || 'files');
      else if (action?.type === 'search') summary = 'Searching workspace' + (action.query ? ' · ' + action.query : '');
      else if (action?.type === 'listFiles') summary = 'Listing files';
      else summary = 'Running a shell command';
      break;
    case 'fileChange':
      summary = 'Editing ' + (file(item.changes?.[0]?.path) || 'files');
      if (item.changes?.length > 1) summary += ' +' + (item.changes.length - 1);
      break;
    case 'webSearch': summary = event?.label ? 'Web search · ' + event.label : 'Web search'; break;
    case 'mcpToolCall':
    case 'dynamicToolCall': summary = item.tool ? 'Using ' + item.tool.replace(/_/g, ' ') : 'Using a tool'; break;
    case 'agentMessage': summary = item.text; break;
    default: summary = event?.label;
  }
  return { id: item.id, station: event?.station, job:event?.job, summary: text(summary, 92), current: ['inProgress','running'].includes(item.status) };
}
// The first assignment with usable evidence defines the costume across visits.
function wardrobeRole(thread){
  const declared=thread?.agentRole;
  if(['Coordinator','Archivist','Scout','Builder','Artist','Inspector','Courier'].includes(declared))return declared;
  const roles={aim:'Coordinator',chart:'Coordinator',lookup:'Archivist',sample:'Archivist',orbit:'Archivist',sight:'Scout',feed:'Builder',focus:'Artist',probe:'Inspector',align:'Inspector',verify:'Inspector',belt:'Courier',load:'Courier'};
  for(const turn of thread?.turns || []){
    const votes=new Map();
    for(const item of turn.items || []){
      const role=roles[itemEvent(item,'',0)?.job];
      if(role)votes.set(role,(votes.get(role)||0)+1);
    }
    if(votes.size)return [...votes].sort((a,b)=>b[1]-a[1])[0][0];
  }
  return null;
}
// Sample public conversation and action records already returned by thread/read.
// Retain only compact numeric features. Skip private reasoning and command output.
function buildingSignals(thread) {
  let opening=0, messages=0, actions=0, ink=2166136261;
  let words=0,punctuation=0,longest=0,letters=0,lines=0,switches=0,previous;
  const runs=[],courses=[], mix={build:0, research:0, test:0, review:0, dock:0};
  function sample(value){
    if(typeof value!=='string')return;
    const stride=Math.max(1,Math.floor(value.length/96));
    for(let i=0;i<value.length;i+=stride)ink=Math.imul(ink^value.charCodeAt(i),16777619)>>>0;
  }
  for(const turn of thread.turns||[])for(const item of turn.items||[]){
    if(item.type==='userMessage'||item.type==='agentMessage'){
      messages++;
      if(item.type==='userMessage'){
        for(const part of item.content||[])if(part.type==='text'){
          sample(part.text);
          if(!opening&&typeof part.text==='string'){
            letters+=part.text.length;
            for(const word of part.text.matchAll(/[\p{L}\p{N}]+/gu)){
              words++;longest=Math.max(longest,word[0].length);
            }
            punctuation+=(part.text.match(/[\p{P}]/gu)||[]).length;
            lines+=part.text.split('\n').length;
          }
        }
        if(!opening)opening=ink;
      }else sample(item.text);
    }else if(eventTypes.has(item.type)){
      const event=itemEvent(item,thread.id,0);
      if(!event?.station)continue;
      if(previous!==event.station){
        if(previous)switches++;
        previous=event.station;
        if(runs.length<32)runs.push(previous);
      }
      mix[event.station]++;
      sample(item.type);sample(event.label);sample(event.status);
      actions++;
      if(actions===1||actions%12===0)courses.push(ink);
    }
  }
  return {opening,words,punctuation,longest,letters,lines,switches,runs,messages,actions,mix,ink,first:courses[0],courses:courses.slice(-12)};
}
async function snapshot(codex, project) {
  const root = await recent(codex, project.id, 5);
  const patterns = [root];
  const lastTurn = root.turns.at(-1);
  const rootTask = workerTask(lastTurn?.items || []);
  const grid = [{ id: project.id, name: 'Coordinator', role:'Coordinator', station: rootTask?.station || 'review', status: lastTurn?.status || 'idle',
    waitUntil:lastTurn?.waitUntil, model: root.thread.model, reasoningEffort: root.thread.reasoningEffort, task: rootTask }];
  const floor = [...root.turns].flatMap(turn => (turn.items || []).filter(item =>
    item.type !== 'agentMessage'
  ).map(item => itemEvent(item, project.id, (turn.startedAt || root.thread.updatedAt) * 1000)).filter(Boolean));
  const workerIds = children(root.items).filter(id => id !== project.id).slice(-30);
  const records = await Promise.allSettled(workerIds.map(id => recent(codex, id, 3)));
  records.forEach((result, index) => {
    const id = workerIds[index];
    const agent = result.status === 'fulfilled' ? result.value : null;
    if(agent)patterns.push(agent);
    const work = agent?.turns.flatMap(turn => (turn.items || []).map(item =>
      itemEvent(item, id, (turn.startedAt || agent.thread.updatedAt) * 1000)).filter(Boolean)) || [];
    const last = agent?.turns.at(-1);
    const lifecycle = [...root.items].reverse().map(item => item.agentsStates?.[id]).find(Boolean);
    const activity = root.items.filter(item => item.type === 'subAgentActivity' && item.agentThreadId === id);
    const lastActivity = activity.at(-1)?.kind;
    const live = ['started','interacted'].includes(lastActivity) && !lastTurn?.completedAt &&
      Date.now() - (lastTurn?.startedAt || 0) * 1000 < 15 * 60 * 1000;
    const status = ['inProgress','running'].includes(last?.status) ? last.status :
      ['closed','shutdown','failed','errored'].includes(lastActivity) ? lastActivity :
      last?.completedAt || last?.status === 'completed' ? last.status :
      ['completed','interrupted'].includes(lastActivity) ? lastActivity :
      live ? 'running' : lifecycle?.status || last?.status || 'unavailable';
    const task = workerTask(last?.items || []);
    grid.push({
      id, name: agent?.thread.agentNickname || lifecycle?.nickname || 'Worker ' + (index + 1),
      role: wardrobeRole(agent?.thread), waitUntil:last?.waitUntil,
      model: agent?.thread.model || activity.findLast(item => item.model)?.model,
      reasoningEffort: agent?.thread.reasoningEffort || activity.findLast(item => item.reasoningEffort)?.reasoningEffort,
      task,
      station: task?.station || work.findLast(event => event.station)?.station || project.stations?.[index % (project.stations.length || 1)] || 'build',
      status
    });
    floor.push(...work);
  });
  return {
    name: project.name || root.thread.name || (root.thread.cwd || project.cwd || '').split(/[\\/]/).filter(Boolean).at(-1) || 'Codex project',
    signals: patterns.map(agent=>[agent.thread.id,buildingSignals(agent.thread)]),
    chat: root.thread.name, cwd: root.thread.cwd, grid,
    artifacts: project.artifacts || [],
    missingWorkers: records.filter(result => result.status === 'rejected').length,
    events: floor.map((event, order) => ({ ...event, order }))
      .sort((a, b) => a.time - b.time || a.order - b.order).slice(-240)
  };
}
async function history(codex, rootId) {
  const root = await recent(codex, rootId);
  const queue = [rootId];
  const seen = new Set(queue);
  const speakers = [];
  const entries = [];
  let unavailable = 0;
  for (let offset = 0; offset < queue.length;) {
    const batch = queue.slice(offset, offset + 8);
    offset += batch.length;
    const records = await Promise.allSettled(batch.map(id => id === rootId ? root : recent(codex, id)));
    for (const [index, record] of records.entries()) {
      if (record.status === 'rejected') {
        unavailable++;
        continue;
      }
      const id = batch[index];
      const { thread, turns, items } = record.value;
      speakers.push({ id, name: id === rootId ? 'Coordinator' : thread.agentNickname || thread.name || 'Worker ' + (speakers.length) });
      for (const child of children(items)) {
        if (!seen.has(child)) {
          seen.add(child);
          queue.push(child);
        }
      }
      for (const turn of turns) {
        for (const item of turn.items || []) {
          const message = item.type === 'userMessage' || item.type === 'agentMessage';
          if (!message && !eventTypes.has(item.type) &&
            !['imageView','imageGeneration','mcpResourceRead','enteredReviewMode','exitedReviewMode','plan','contextCompaction'].includes(item.type)) continue;
          const event = itemEvent(item, id, 0);
          const content = Array.isArray(item.content) ? item.content.map(part =>
            part.type === 'text' ? part.text : '[' + part.type + ']').join('\n') : '';
          entries.push({
            worker: id, type: item.type, message,
            label: message ? (item.type === 'userMessage' && id === rootId ? 'You' :
              item.type === 'userMessage' ? 'Task input' : speakers.at(-1).name) : labelAction(item, event),
            body: message ? item.text || content : item.logBody??actionBody(item),
            time: item.startedAtMs || item.completedAtMs || (turn.startedAt || thread.createdAt || 0) * 1000
          });
        }
      }
    }
  }
  entries.sort((a,b) => a.time - b.time);
  return { speakers, entries, unavailable };
}

function labelAction(item, event) {
  const command = item.command?.split?.('\n')[0];
  return (command ? command.slice(0, 180) : event?.label) || item.type;
}

function actionBody(item) {
  if (item.type === 'commandExecution') {
    const { command, aggregatedOutput, ...record } = item;
    return [command, aggregatedOutput, JSON.stringify(record, null, 2)].filter(Boolean).join('\n\n');
  }
  if (item.type === 'fileChange') {
    const { changes, ...record } = item;
    return [...(changes || []).map(({ path, diff }) => [path, diff].filter(Boolean).join('\n')),
      JSON.stringify(record, null, 2)].join('\n\n');
  }
  return JSON.stringify(item, null, 2);
}

module.exports = { buildingSignals, snapshot, itemEvent, children, history };
