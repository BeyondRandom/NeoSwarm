export function groupChats(chats, folders, unfiledOnly) {
  const groups = new Map(folders.map(folder => [folder.key, { ...folder, chats: [] }]));
  const unfiled = [];
  for (const chat of chats) {
    const group = groups.get(chat.projectId);
    if (group) group.chats.push(chat);
    else unfiled.push({ chat });
  }
  return unfiledOnly ? unfiled : [...groups.values()];
}

// Rank by actual work, then reserve seats for returning members of the top five.
// A newcomer takes a vacated seat instead of shifting every row down.
export function orderProjects(rows,previous=[],limit=5){
  const ranked=rows.map(row=>{
    const chats=row.chat?[row.chat]:row.chats;
    return {...row,key:row.chat?.id??row.key,live:chats.some(c=>c.live),
      last:chats.reduce((time,c)=>Math.max(time,c.last||0),0)};
  }).sort((a,b)=>Number(b.live)-Number(a.live)||b.last-a.last);
  const top=ranked.slice(0,limit).filter(r=>r.live||r.last);
  const seats=new Map(top.map(r=>[r.key,r]));
  const front=top.map((row,i)=>{
    const incumbent=seats.get(previous[i]);
    if(!incumbent||incumbent.live!==row.live)return null;
    seats.delete(incumbent.key);
    return incumbent;
  });
  const newcomers=[...seats.values()];
  return front.map(r=>r??newcomers.shift()).concat(ranked.slice(top.length));
}
