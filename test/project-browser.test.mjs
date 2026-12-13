import test from 'node:test';
import assert from 'node:assert/strict';
import { groupChats } from '../src/project-browser.mjs';

test('project membership partitions chats, even with identical working directories', () => {
  const folders = [{ key: 'observatory', name: 'Observatory' }];
  const chats = [
    { id: 'filed', cwd: 'C:/Projects/Observatory', projectId: 'observatory' },
    { id: 'standalone', cwd: 'C:/Projects/Observatory', projectId: null },
    { id: 'cloud', projectId: null }
  ];
  assert.deepEqual(groupChats(chats, folders, false)[0].chats, [chats[0]]);
  assert.deepEqual(groupChats(chats, folders, true).map(row => row.chat), chats.slice(1));
});

import {orderProjects} from '../src/project-browser.mjs';

test('a live chat leads its folder, including when another folder was touched more recently',()=>{
  const rows=groupChats([
    {projectId:'a',last:300},{projectId:'b',last:100},{projectId:'b',last:80,live:true},
    {projectId:'c',last:200}
  ],['a','b','c','d'].map(key=>({key})),false);
  const result=orderProjects(rows);
  assert.deepEqual(result.map(r=>r.key),['b','a','c','d']);
  assert.equal(result[0].last,100);
  assert.equal(result[0].chats.length,2);
});

test('top five retain their seats under activity churn and newcomers fill only vacated seats',()=>{
  const rows='abcdefg'.split('').map((key,i)=>({key,chats:[{live:true,last:10-i}]}));
  const keys=rows=>rows.slice(0,5).map(r=>r.key);
  const first=keys(orderProjects(rows));
  rows[2].chats[0].last=50;
  rows[4].chats[0].last=60;
  assert.deepEqual(keys(orderProjects(rows,first)),first);
  rows[6].chats[0].last=70;
  const next=keys(orderProjects(rows,first));
  assert.deepEqual(next,['a','b','c','g','e']);
  rows[1].chats[0].live=false;
  assert.deepEqual(keys(orderProjects(rows,next)),['a','d','c','g','e']);
});

test('new activity takes priority over resting rows in the unfiled view',()=>{
  const rows=groupChats([{id:'chat1',last:11},{id:'chat2',last:50},{id:'chat3',last:6,live:true}],[],true);
  const ordered=orderProjects(rows,['chat1','chat2','chat3']);
  assert.deepEqual(ordered.map(r=>r.key),['chat3','chat2','chat1']);
});
