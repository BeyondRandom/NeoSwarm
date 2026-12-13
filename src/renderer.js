import {springDay} from './sakura.js';
import {calendar,harborDate,heavens,setDayLength} from './ephemeris.mjs';
import {skyPainter,sunlight} from './sky.js';
import { harbor, workerColor } from './harbor.js';
import {active,blueprint,berths,stay,crewCounts} from './village.mjs';
import { groupChats,orderProjects } from './project-browser.mjs';
const byId = id => document.getElementById(id);
const worker = byId('worker'), theme = byId('theme'), eventsBox = byId('events');
const projectList = byId('project-list');
const viewButtons = [...document.querySelectorAll('[data-view]')];
const canvas=byId('floor');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const snapshots=new Map();
const village=harbor(canvas,(project,person)=>{
  chooseChat(person?.chatId||project.chats[0].id,true);
  worker.value=person?.id||'';
  renderEvents();
});
let pendingVisit='',visitingHistory=false;
const lightingNames = {emerald:'Emerald daylight',cobalt:'Sapphire twilight',ember:'Ruby night'};
const form = byId('location-form'), place = byId('location'), weather = byId('weather');
const artifacts = byId('artifacts');
let preferences, projects=[], activity={grid:[],events:[]}, chosen='', connected=false, sun, activeTheme='';
let busy=false, refreshing=false, lastRender=[], solarPending='', solarFetched=0;
let projectView='folders', folders=[], projectRender='', projectListLoaded=false;
const expandedFolders = new Map();


const formatter = new Intl.DateTimeFormat([], { hour:'2-digit',minute:'2-digit',second:'2-digit' });
function selected() { return projects.find(entry=>entry.id===chosen); }
function label(node,id,name) { node.add(new Option(name,id)); }
const paintSky=skyPainter(byId('sky')),forecast=byId('forecast');
const astro=window.SunCalc;
const calendarStorage='neoswarm.honshu.v1';
let anchor;
try{anchor=JSON.parse(localStorage.getItem(calendarStorage));}catch{}
if(!Number.isFinite(anchor?.wall)||!Number.isFinite(anchor?.simulated)){
  anchor=calendar(Date.now(),astro);
  try{localStorage.setItem(calendarStorage,JSON.stringify(anchor));}catch{}
}
let captionAt=0;
function rowSpan(parent, value, style) {
  const span=document.createElement('span');span.className=style;span.textContent=value;parent.append(span);return span;
}
function workerTag(parent,id,name,input=false) {
  const tag=rowSpan(parent,name,'worker-tag');
  tag.title=name;
  tag.style.color=input?'#edc096':name==='Coordinator'?'#89e6cb':workerColor(id);
}
const eventFields=['worker','id','label','status','detail','time','reported'];
const sameRow=(a,b)=>b&&a.name===b.name&&a.project===b.project&&a.speaker===b.speaker&&
  eventFields.every(field=>a.event[field]===b.event[field]);
function renderEvents() {
  const data=activity.events.filter(event=>!worker.value||event.worker===worker.value).reverse();
  const grid=new Map(activity.grid.map(w=>[w.id,w]));
  const rows=data.map(event=>{
    const info=grid.get(event.worker);
    return {event,name:info?.name,project:info?.projectName,speaker:info?.workerName};
  });
  if(rows.length&&rows.length===lastRender.length&&rows.every((r,i)=>sameRow(r,lastRender[i])))return;
  const top=eventsBox.getBoundingClientRect().top;
  const anchor=eventsBox.scrollTop>1 && [...eventsBox.children].find(row=>row.getBoundingClientRect().bottom>top);
  const anchorOffset=anchor && anchor.getBoundingClientRect().top-top;
  const existing=new Map(lastRender.map(row=>[row.event.worker+'|'+row.event.id,row]));
  for(const row of rows){
    const {event}=row;
    const old=existing.get(event.worker+'|'+event.id);
    if(sameRow(row,old)){row.node=old.node;existing.delete(event.worker+'|'+event.id);continue;}
    const details=row.node=document.createElement('details');
    details.dataset.id=event.id;
    details.open=old?.node.open??false;
    const summary=document.createElement('summary');const info=grid.get(event.worker);
    rowSpan(summary,event.time?formatter.format(event.time):'--:--:--','stamp');
    const speaker=rowSpan(summary,'','speaker');
    speaker.title=info?.name||'Worker';
    if(info?.projectName)rowSpan(speaker,info.projectName,'activity-project');
    workerTag(speaker,event.worker,info?.workerName||info?.name||'Worker');
    rowSpan(summary,event.reported?'reported':'observed','note');
    rowSpan(summary,event.label,'message');
    if(event.status)rowSpan(summary,event.status,'result'+(/^exit (?!0$)/.test(event.status)?' failed':''));
    details.append(summary);
    if(event.detail){const pre=document.createElement('pre');pre.textContent=event.detail;details.append(pre);}
  }
  // Leave unchanged rows in place so expanding a long command or
  // scrolling through history survives new activity without relayout.
  if(!rows.length){
    const empty=document.createElement('p');empty.className='empty';
    empty.textContent=chosen?'Waiting for recorded worker activity.':'Waiting for local Codex activity.';
    eventsBox.replaceChildren(empty);
  }else{
    if(!lastRender.length)eventsBox.replaceChildren();
    const retained=new Set(rows.map(row=>row.node));
    for(const row of lastRender)if(!retained.has(row.node))row.node.remove();
    let cursor=eventsBox.firstChild;
    for(const {node} of rows){
      if(node===cursor)cursor=cursor.nextSibling;
      else eventsBox.insertBefore(node,cursor);
    }
  }
  lastRender=rows;
  if(anchor && anchor.parentElement===eventsBox)eventsBox.scrollTop+=anchor.getBoundingClientRect().top-top-anchorOffset;
  else eventsBox.scrollTop=0;
}

function updateActivity(value) {
  activity=value;
  byId('title').textContent=value.name;
  byId('title').title=[value.chat,value.cwd].filter(Boolean).join(' · ');
  byId('coverage').textContent=value.missingWorkers?value.missingWorkers+' worker streams unavailable':'Codex records';
  const ids=activity.grid.map(w=>w.id+'|'+w.name).join('\n');
  if(worker.dataset.ids!==ids){
    const old=worker.value;worker.replaceChildren(new Option('All workers',''));
    activity.grid.forEach(w=>label(worker,w.id,w.name+(w.model?' · '+w.model:'')));
    worker.value=activity.grid.some(w=>w.id===old)?old:'';worker.dataset.ids=ids;
  }
  const packages=value.artifacts||[];
  const artifactKey=JSON.stringify(packages);
  if(artifacts.dataset.key!==artifactKey){
    artifacts.replaceChildren(new Option('Output dock · '+packages.length,''));
    packages.forEach(entry=>label(artifacts,entry.path,entry.name));
    artifacts.dataset.key=artifactKey;artifacts.hidden=!packages.length;
  }
  renderEvents();
}
function chooseChat(id,alreadyVisiting=false) {
  village.stopTour();
  pendingVisit='';
  if(id!==chosen){select(id);save();}
  visitingHistory=false;
  if(id && !selected()?.cloud){
    if(!alreadyVisiting)pendingVisit=selected()?.projectId||id;
    visitingHistory=!!pendingVisit&&!pendingList.some(p=>p.key===pendingVisit);
  }
  else village.home();
  rebuild();
  renderProjects();
}
function chatButton(chat) {
  const button=document.createElement('button');
  button.type='button';
  button.className='chat-link';
  button.classList.toggle('live',chat.live);
  button.dataset.chatId=chat.id;
  button.setAttribute('aria-current',chat.id===chosen?'true':'false');
  button.title=[chat.name,chat.cloud?'Cloud chat':chat.cwd].filter(Boolean).join(' · ');
  rowSpan(button,chat.name,'chat-title');
  if(chat.waitUntil>Date.now())button.title+='\nTimed wait until '+formatter.format(chat.waitUntil);
  if(chat.nextCheck){
    const stamp=new Date(chat.nextCheck.at).toLocaleString();
    const note=chat.nextCheck.name+' · '+stamp;
    button.title+='\nNext run · '+note;
    button.setAttribute('aria-label',chat.name+' · Next run · '+note);
    const clock=document.createElementNS('http://www.w3.org/2000/svg','svg');
    clock.setAttribute('aria-hidden','true');
    clock.classList.add('chat-clock');
    clock.innerHTML='<use href="#run-clock"/>';
    button.append(clock);
  }
  if(chat.cloud){
    const namespace='http://www.w3.org/2000/svg';
    const icon=document.createElementNS(namespace,'svg');
    icon.classList.add('chat-cloud');
    icon.setAttribute('aria-hidden','true');
    const glyph=document.createElementNS(namespace,'use');
    glyph.setAttribute('href','#cloud-outline');
    icon.append(glyph);
    button.append(icon);
    button.setAttribute('aria-label',chat.name+' · Cloud chat');
  }
  button.addEventListener('click',()=>chooseChat(chat.id));
  return button;
}
const frontRows={folders:[],unfiled:[]};
function sidebarChat(chat){
  const data=snapshots.get(chat.id);
  return {...chat,waitUntil:data?.grid[0]?.waitUntil,live:!!(data?data.grid.some(active):chat.running),
    last:Math.max(Number(chat.updatedAt)||0,data?.events.at(-1)?.time||0)};
}
let sidebarNodes=new Map();
function renderProjects() {
  const rows=orderProjects(groupChats(projects.map(sidebarChat),folders,projectView==='unfiled'),frontRows[projectView]);
  const key=JSON.stringify([projectView,chosen,connected,projectListLoaded,rows]);
  if(key===projectRender)return;
  projectRender=key;
  viewButtons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===projectView)));
  const scroll=projectList.scrollTop;
  const focus=document.activeElement?.dataset;
  let restore;
  const matches=button=>{
    if(focus?.chatId && button.dataset.chatId===focus.chatId)restore=button;
    return button;
  };
  frontRows[projectView]=rows.slice(0,5).filter(r=>r.live||r.last).map(r=>r.key);
  // A timestamp or status change in one project should not rebuild
  // every folder, button, SVG and listener while the camera is moving.
  const nextNodes=new Map();
  const fragment=document.createDocumentFragment();
  rows.forEach(row=>{
    const selectedHere=row.chat?row.chat.id===chosen:row.chats.some(chat=>chat.id===chosen);
    const signature=JSON.stringify([projectView,selectedHere?chosen:'',row]);
    const old=sidebarNodes.get(row.key);
    if(old?.signature===signature){nextNodes.set(row.key,old);return;}
    if(row.chat){
      nextNodes.set(row.key,{signature,node:matches(chatButton(row.chat))});
      return;
    }
    const folder=document.createElement('details');
    folder.className='project-folder';
    const summary=document.createElement('summary');
    summary.dataset.folder=row.key;
    if(focus?.folder===row.key)restore=summary;
    folder.classList.toggle('live',row.live);
    const badge=document.createElementNS('http://www.w3.org/2000/svg','svg');
    badge.setAttribute('aria-hidden','true');
    badge.innerHTML=row.live?'<use href="#lantern"/>':'<use href="#folder"/>';
    summary.append(badge);
    rowSpan(summary,row.name,'folder-name');
    rowSpan(summary,String(row.chats.length),'folder-count');
    summary.title=[row.live?'Working':'',row.path,row.last?'Last activity '+new Date(row.last).toLocaleString():''].filter(Boolean).join(' · ');
    folder.open=expandedFolders.get(row.key) ?? row.chats.some(chat=>chat.id===chosen);
    folder.addEventListener('toggle',()=>expandedFolders.set(row.key,folder.open));
    const children=document.createElement('div');
    children.className='folder-chats';
    row.chats.forEach(chat=>children.append(matches(chatButton(chat))));
    folder.append(summary,children);
    nextNodes.set(row.key,{signature,node:folder});
  });
  if(!rows.length){
    const empty=rowSpan(fragment,!projectListLoaded?'Loading Codex chats…':
      !connected&&!projects.length?'Couldn’t load local Codex chats.':
      projectView==='folders'?'No project folders found.':'No unfiled chats found.','project-empty');
    empty.setAttribute('role','status');
  }
  if(!rows.length)projectList.replaceChildren(fragment);
  else{
    if(!sidebarNodes.size)projectList.replaceChildren();
    for(const [key,old] of sidebarNodes)if(nextNodes.get(key)!==old)old.node.remove();
    let cursor=projectList.firstChild;
    for(const {node} of nextNodes.values()){
      if(node===cursor)cursor=cursor.nextSibling;
      else projectList.insertBefore(node,cursor);
    }
  }
  sidebarNodes=nextNodes;
  projectList.scrollTop=scroll;
  restore?.focus({preventScroll:true});
}
async function refreshProjects() {
  if(refreshing)return;refreshing=true;
  try {
    const response=await window.neo.projects();connected=response.available;
    if(!connected&&projects.length){
      byId('connection').textContent='Codex unavailable · retrying';
      return;
    }
    projects=response.list;
    folders=response.folders;
  } catch { connected=false; } finally {
    projectListLoaded=true;
    refreshing=false;
    renderProjects();
  }
}
const historyKey='harbor-bricks-1';
let records=new Map();
try{records=new Map(JSON.parse(localStorage.getItem(historyKey)||'[]'));}catch{/* Restore from observed work. */}
let pendingList=[],lastSaved='';
function renderCrew(){
  const {working,resting}=crewCounts(pendingList,Date.now());
  byId('working-count').textContent=working;
  byId('resting-count').textContent=resting;
  byId('crew-count').classList.toggle('quiet-crew',!working);
}
function rebuild(){
  const groups=new Map(),now=Date.now();
  for(const chat of projects){
    if(chat.cloud)continue;
    const data=snapshots.get(chat.id);
    const live=data?data.grid.some(active):chat.running;
    const key=chat.projectId||chat.id;
    const last=Math.max(Number(chat.updatedAt)||0,data?.events.at(-1)?.time||0);
    const scheduled=chat.nextCheck?.at>now;
    if(!live&&!scheduled&&chat.id!==chosen&&now-last>=stay)continue;
    const name=folders.find(f=>f.key===key)?.name||chat.name;
    if(!groups.has(key))groups.set(key,{key,name,chats:[],workers:[],last:0,live:false});
    const project=groups.get(key);
    if(scheduled&&chat.nextCheck.at<(project.nextCheck?.at??Infinity))project.nextCheck=chat.nextCheck;
    const entry={...chat,observed:!!data};
    if(live)project.chats.unshift(entry);else project.chats.push(entry);
    project.last=Math.max(project.last,last);
    project.live ||= live;
    if(data){
      project.workers.push(...data.grid.filter(active).map(w=>({...w,chatId:chat.id})));
    }
    const threads=records.get(key)||{};
    for(const [id,signal] of data?.signals||[])threads[id]=signal;
    records.set(key,threads);
  }
  const saved=JSON.stringify([...records]);
  if(saved!==lastSaved){
    try{localStorage.setItem(historyKey,saved);lastSaved=saved;}catch{/* Keep the session's architecture in memory. */}
  }
  pendingList=berths([...groups.values()],now);
  const selectedGroup=groups.get(selected()?.projectId||chosen);
  // An explicit visit to an archived chat is temporary. Never count it as fresh work.
  if(selectedGroup?.live)visitingHistory=false;
  if(selectedGroup&&!pendingList.includes(selectedGroup)&&visitingHistory){
    pendingList.push(selectedGroup);
  }
  for(const project of pendingList)Object.assign(project,blueprint(project.key,records.get(project.key)));
  village.sync(pendingList);
  renderCrew();
  renderProjects();
  if(!chosen){
    const items=[...snapshots].filter(([id])=>pendingList.some(p=>p.chats.some(c=>c.id===id)));
    const grid=items.flatMap(([id,data])=>{
      const projectName=groups.get(projects.find(c=>c.id===id)?.projectId||id)?.name||data.name;
      return data.grid.map(w=>({...w,projectName,workerName:w.name,name:projectName+' · '+w.name}));
    });
    const events=items.flatMap(([,data])=>data.events).sort((a,b)=>a.time-b.time).slice(-150);
    updateActivity({name:'Swarm Harbor',grid,events});
    byId('connection').textContent=connected?'Local Codex · 48 h harbor':'Codex unavailable · retrying';
  }
}
async function poll(){
  if(busy||!connected)return;
  busy=true;
  try{
    const candidates=projects.filter(c=>!c.cloud&&(c.id===chosen||c.running||c.nextCheck?.at>Date.now()||Date.now()-c.updatedAt<stay||snapshots.get(c.id)?.grid.some(active)));
    const kept=new Set(candidates.map(c=>c.id));
    for(const id of snapshots.keys())if(!kept.has(id))snapshots.delete(id);
    const due=candidates.filter(c=>{
      const old=snapshots.get(c.id);
      // Avoid replaying a large, unchanged rollout on every tick of a timed wait.
      // A changed file, another working agent or the deadline bypasses this cache.
      const now=Date.now();
      if(old && old.modified===c.updatedAt && old.grid[0]?.waitUntil>now &&
        !old.grid.slice(1).some(active) && !old.missingWorkers && now-old.checkedAt<15000)return false;
      return !old||c.id===chosen||old.grid.some(active)||old.modified!==c.updatedAt||c.running;
    }).sort((a,b)=>Number(b.id===chosen)-Number(a.id===chosen));
    for(let i=0;i<due.length;i+=3){
      await Promise.all(due.slice(i,i+3).map(async chat=>{
        try{
          const data=await window.neo.activity(chat.id);
          snapshots.set(chat.id,{...data,modified:chat.updatedAt,checkedAt:Date.now()});
          if(chosen===chat.id){updateActivity(data);byId('connection').textContent='Observed '+formatter.format(Date.now());}
        }catch{
          snapshots.delete(chat.id);
          if(chosen===chat.id)byId('connection').textContent='Activity unavailable · retrying';
        }
      }));
      rebuild();
    }
    if(!due.length)rebuild();
  }finally{busy=false;}
}
async function syncSolar(force=false) {
  const name=place.value.trim();
  if(!name){sun=null;weather.textContent='Auto uses local clock until a location is set.';return;}
  if(solarPending===name || (!force && Date.now()-solarFetched<30*60*1000))return;
  solarPending=name;solarFetched=Date.now();
  try {
    const result=await window.neo.solar(name);
    if(place.value.trim()===name){sun=result;weather.textContent='Solar times loaded for '+result.name+'.';}
  } catch {
    if(place.value.trim()===name)weather.textContent=sun?'Using the last solar times.':'Solar times unavailable. Auto uses the local clock.';
  } finally { if(solarPending===name)solarPending=''; }
}
function select(id) {
  chosen=id;
  if(selected()?.cloud){
    updateActivity({name:selected().name,grid:[],events:[]});
    byId('coverage').textContent='Catalog only';
    byId('connection').textContent='Cloud chat · activity unavailable';
    eventsBox.querySelector('.empty').textContent='Worker activity is available for local chats.';
  } else {
    updateActivity({name:selected()?.name||'Swarm Harbor',grid:[],events:[]});
    byId('connection').textContent=chosen?'Reading Codex activity…':connected?'Codex ready':'Choose a project';
    if(snapshots.has(id))updateActivity(snapshots.get(id));
    poll();
  }
  loadLogs();
}
async function save() { preferences={...preferences,...await window.neo.save({ mode:theme.value, forecast:forecast.value, location:place.value, project:chosen, projectView })}; }
const logs = byId('logs');
const logWorker = byId('log-worker');
const logEntries = byId('log-entries');
const logStatus = byId('log-status');
let logRequest = 0, logData, chatLogs = true;
const logDate = new Intl.DateTimeFormat([], { dateStyle:'short', timeStyle:'medium' });

function renderLogs() {
  if (!logData) return;
  const names = new Map(logData.speakers.map(person => [person.id, person.name]));
  const entries = logData.entries.filter(entry => entry.message === chatLogs &&
    (!logWorker.value || entry.worker === logWorker.value)).reverse();
  const fragment = document.createDocumentFragment();
  for (const entry of entries) {
    const row = document.createElement(entry.message ? 'article' : 'details');
    row.className = 'log-entry';
    const head = document.createElement(entry.message ? 'div' : 'summary');
    if(entry.message)workerTag(head,entry.worker,entry.label,entry.type==='userMessage');
    else {
      workerTag(head,entry.worker,names.get(entry.worker)||'Worker');
      rowSpan(head,entry.label,'log-label');
    }
    const date = entry.time ? logDate.format(entry.time) : '';
    rowSpan(head, date, 'log-meta');
    const body = document.createElement(entry.message ? 'p' : 'pre');
    if (entry.message) body.textContent = entry.body;
    else row.addEventListener('toggle', () => {
      if (row.open) body.textContent = entry.body;
    }, { once:true });
    row.append(head, body);
    fragment.append(row);
  }
  logEntries.replaceChildren(fragment);
  logEntries.scrollTop=0;
  logStatus.textContent = [
    entries.length ? entries.length + ' ' + (chatLogs ? 'messages' : 'actions') : 'No ' + (chatLogs ? 'messages' : 'actions') + ' found.',
    logData.unavailable ? logData.unavailable + ' worker histories unavailable' : ''
  ].filter(Boolean).join(' · ');
}

async function loadLogs(keepFilter = false) {
  if (logs.hidden) return;
  const request = ++logRequest;
  const id = chosen, previous = keepFilter ? logWorker.value : '';
  logData = null;
  logEntries.replaceChildren();
  logEntries.scrollTop = 0;
  logWorker.replaceChildren(new Option('Everyone',''));
  byId('logs-title').textContent = selected()?.name || 'Project logs';
  const available = Boolean(id && !selected()?.cloud);
  byId('log-refresh').disabled = !available;
  if (!available) {
    logStatus.textContent = selected()?.cloud ? 'Logs are available for local Codex chats.' : 'Choose a local Codex chat to see its logs.';
    return;
  }
  logStatus.textContent = 'Reading Codex history…';
  try {
    const data = await window.neo.logs(id);
    if (request !== logRequest || logs.hidden) return;
    logData = data;
    data.speakers.forEach(person => label(logWorker, person.id, person.name));
    if (data.speakers.some(person => person.id === previous)) logWorker.value = previous;
    renderLogs();
  } catch {
    if (request === logRequest && !logs.hidden) logStatus.textContent = 'Couldn’t read Codex history. Try Refresh.';
  }
}

function showLogs(enable) {
  if (enable && document.fullscreenElement) document.exitFullscreen();
  logs.hidden = !enable;
  logs.parentElement.classList.toggle('logs-open', enable);
  byId('show-floor').setAttribute('aria-pressed', String(!enable));
  byId('show-logs').setAttribute('aria-pressed', String(enable));
  if (enable) loadLogs();
  else logRequest++;
}
byId('show-floor').addEventListener('click', () => showLogs(false));
byId('show-logs').addEventListener('click', () => showLogs(true));
for (const [id, messages] of [['log-chat', true], ['log-actions', false]]) {
  byId(id).addEventListener('click', () => {
    if (chatLogs === messages) return;
    chatLogs = messages;
    byId('log-chat').setAttribute('aria-pressed', String(messages));
    byId('log-actions').setAttribute('aria-pressed', String(!messages));
    renderLogs();
  });
}
byId('log-refresh').addEventListener('click', () => loadLogs(true));
logWorker.addEventListener('change', renderLogs);


function animate(time) {
  requestAnimationFrame(animate);
  if (!logs.hidden) return;
  const now=Date.now();
  const cycle=theme.value==='cycle'||theme.value==='cycle10',auto=theme.value==='auto',preset=theme.value==='sunset';
  const seasonDate=auto?new Date(now):harborDate(now,anchor);
  const date=cycle?seasonDate:preset?new Date((anchor.sunsetBase??anchor.simulated)+16*60000):new Date(now);
  const local=auto&&Number.isFinite(sun?.latitude);
  const bodies=local?heavens(date,astro,sun.latitude,sun.longitude):heavens(date,astro);
  const day=cycle||local||preset?bodies.day:sunlight(now,sun,theme.value);
  if(!cycle&&!local&&!preset){
    bodies.sun.visible=day>.4?1:0;
    bodies.sun.alt=theme.value==='emerald'?16:day>.68?52:2;
    bodies.sun.x=.52;
    if(theme.value==='ember'||theme.value==='cobalt'){
      bodies.moon.visible=1;bodies.moon.alt=48;bodies.moon.x=.52;
    }
  }
  const mode=day>.68?'emerald':day>.09?'cobalt':'ember';
  if(mode!==activeTheme){
    activeTheme=mode;document.documentElement.dataset.mode=mode;byId('lighting-name').textContent=lightingNames[mode];
  }
  const caption=byId('lighting-name');
  const label=preset?'Sunset':cycle&&mode==='cobalt'?(bodies.sun.azimuth>0?'Sunset':'Sunrise'):lightingNames[mode];
  if(caption.textContent!==label)caption.textContent=label;
  if(now-captionAt>1000||captionAt===0){
    captionAt=now;
    const stamp=cycle||preset?'Honshu · '+date.toLocaleString('en-GB',{timeZone:'Asia/Tokyo',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})+' JST · ':'';
    const age=springDay(seasonDate);
    const blossom=age>=0&&age<14?(age<5?'Sakura opening':age<9?'Sakura in full bloom':'Sakura petals falling')+' · ':'';
    caption.title=stamp+blossom+'Moon '+Math.round(bodies.fraction*100)+'% illuminated';
  }
  if(pendingVisit && village.visit(pendingVisit))pendingVisit='';
  const twilight=cycle||local||preset?bodies.twilight:theme.value==='cobalt'?0:4*day*(1-day);
  const {t,storm,flash,sx,mx,skyAngle,horizon,cloud,mist,air}=village.paint(time,mode,motion.matches,day,forecast.value,bodies.fraction*bodies.moon.visible,twilight,bodies,seasonDate);
  paintSky(t,day,bodies,storm,flash,twilight,horizon,sx,mx,skyAngle,cloud,mist,air);
}
byId('home').onclick=()=>{
  chooseChat('');
};
const harborScene=document.querySelector('.scene');
let idlePointer;
function wakePointer(){
  clearTimeout(idlePointer);
  harborScene.classList.remove('pointer-idle');
  if(document.fullscreenElement===harborScene)
    idlePointer=setTimeout(()=>harborScene.classList.add('pointer-idle'),1800);
}
byId('focus').addEventListener('click',()=>harborScene.requestFullscreen({navigationUI:'hide'}));
byId('leave-screen').addEventListener('click',()=>document.exitFullscreen());
document.addEventListener('fullscreenchange',()=>{
  const full=document.fullscreenElement===harborScene;
  if(full)harborScene.addEventListener('pointermove',wakePointer);
  else harborScene.removeEventListener('pointermove',wakePointer);
  wakePointer();
  byId(full?'floor':'focus').focus({preventScroll:true});
});
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.repeat)return;
  if(document.fullscreenElement)document.exitFullscreen();
  else village.home();
});
preferences=await window.neo.settings();
byId('app-version').textContent='v'+preferences.version;
projectView=['all','unfiled'].includes(preferences.projectView)?'unfiled':'folders';
theme.value=preferences.harborClock?preferences.mode||'cycle':'cycle';
place.value=preferences.location||'';
forecast.value=preferences.forecast||'auto';
forecast.addEventListener('change',()=>save());
function syncDayLength(){
  const next=setDayLength(Date.now(),anchor,theme.value);
  if(next===anchor)return;
  anchor=next;
  try{localStorage.setItem(calendarStorage,JSON.stringify(anchor));}catch{}
}
syncDayLength();
theme.addEventListener('change',()=>{syncDayLength(); captionAt=0; save(); });
viewButtons.forEach(button=>button.addEventListener('click',()=>{
  projectView=button.dataset.view;
  renderProjects();
  save();
}));
const sidebar=byId('projects'),showSidebar=byId('show-projects'),hideSidebar=byId('hide-projects');
function setSidebar(hidden){
  sidebar.hidden=hidden;
  try{localStorage.setItem('neoswarm.sidebar.hidden',String(hidden));}catch{}
}
try{sidebar.hidden=localStorage.getItem('neoswarm.sidebar.hidden')==='true';}catch{}
showSidebar.addEventListener('click',()=>{
  setSidebar(false);
  hideSidebar.focus({preventScroll:true});
});
hideSidebar.addEventListener('click',()=>{
  setSidebar(true);
  showSidebar.focus({preventScroll:true});
});
worker.addEventListener('change',renderEvents);
artifacts.addEventListener('change',async()=>{
  const relative=artifacts.value;
  artifacts.value='';
  if(!relative)return;
  try { await window.neo.artifact(chosen,relative); }
  catch { byId('connection').textContent='Artifact unavailable on this Windows host'; }
});
byId('refresh').addEventListener('click',async()=>{await refreshProjects();await poll();});
byId('place').addEventListener('click',()=>{form.hidden=!form.hidden;byId('place').setAttribute('aria-expanded',String(!form.hidden));if(!form.hidden)place.focus();});
byId('close-location').addEventListener('click',()=>{form.hidden=true;byId('place').setAttribute('aria-expanded','false');});
form.addEventListener('submit',async event=>{event.preventDefault();sun=null;await save();await syncSolar(true);});
requestAnimationFrame(animate);
syncSolar(true);
await refreshProjects();
if(!chosen)select('');
rebuild();
renderProjects();
setInterval(poll,2500);
setInterval(refreshProjects,8000);
setInterval(syncSolar,5*60*1000);
