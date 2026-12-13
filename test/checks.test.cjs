const test=require('node:test');
const assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {nextChecks}=require('../src/checks.cjs');

test('read only the next active Codex dispatch per thread, ignoring expired and unbound jobs',t=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'neo-checks-'));
  t.after(()=>fs.rmSync(home,{recursive:true,force:true}));
  assert.equal(nextChecks(home).size,0);
  fs.mkdirSync(path.join(home,'sqlite'));
  const db=new DatabaseSync(path.join(home,'sqlite','codex.db'));
  db.exec(`CREATE TABLE automations(target_thread_id TEXT,name TEXT,next_run_at INTEGER,status TEXT);
    INSERT INTO automations VALUES ('a','old',99,'ACTIVE'),('a','paused',125,'PAUSED'),
      ('a','later',300,'ACTIVE'),('a','first',200,'ACTIVE'),('b','expired',NULL,'ACTIVE'),
      ('c','other',270,'ACTIVE'),(NULL,'unbound',160,'ACTIVE');`);
  db.close();
  assert.deepEqual([...nextChecks(home,100)],[['a',{name:'first',at:200}],['c',{name:'other',at:270}]]);
  assert.equal(nextChecks(home,270).get('a').name,'later');
});
