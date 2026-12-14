const { spawn, execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

// Codex writes one JSON-RPC envelope per line. Drain oversized replies without
// ever decoding the entire line or losing the next response in the same chunk.
function readReplies(stream, receive, oversized, limit=16*1024*1024) {
  let pieces=[], size=0, dropping=false;
  stream.on('data',chunk=>{
    let offset=0;
    while(offset<chunk.length){
      const newline=chunk.indexOf(10,offset);
      const end=newline<0?chunk.length:newline;
      if(!dropping){
        const bytes=chunk.subarray(offset,end);
        if(size+bytes.length>limit){
          const head=Buffer.concat([...pieces,bytes],Math.min(256,size+bytes.length)).toString();
          const id=head.match(/^\s*\{\s*(?:"jsonrpc"\s*:\s*"2.0"\s*,\s*)?"id"\s*:\s*(\d+)/);
          if(id)oversized(Number(id[1]));
          dropping=true;
          pieces=[];
        }else{
          pieces.push(bytes);
          size+=bytes.length;
        }
      }
      if(newline<0)break;
      if(!dropping&&size)receive(Buffer.concat(pieces,size).toString('utf8'));
      pieces=[];size=0;dropping=false;
      offset=end+1;
    }
  });
}

function executable() {
  if (process.env.NEOSWARM_CODEX) return process.env.NEOSWARM_CODEX;
  for (const directory of (process.env.PATH || '').split(path.delimiter).filter(Boolean)) {
    const candidate = path.join(directory, 'codex.exe');
    if (fs.existsSync(candidate)) return candidate;
  }
  try {
    const install = execFileSync('powershell.exe', ['-NoProfile','-NonInteractive','-Command',
      '(Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1).InstallLocation'
    ], { windowsHide: true, timeout: 4500, encoding: 'utf8' }).trim();
    const candidate = path.join(install, 'app', 'resources', 'codex.exe');
    if (install && fs.existsSync(candidate)) return candidate;
  } catch { /* Codex may be installed without the desktop package. */ }
  return 'codex.exe';
}

class Codex {
  constructor(bin = executable()) {
    this.bin = bin;
    this.pending = new Map();
    this.sequence = 0;
  }
  connect() {
    if (this.ready) return this.ready;
    const child = spawn(this.bin, ['app-server', '--stdio'], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    this.child = child;
    const close = error => {
      if (this.child !== child) return;
      this.child = null;
      this.ready = null;
      for (const entry of this.pending.values()) entry.reject(error);
      this.pending.clear();
      if (child.exitCode === null) child.kill();
    };
    child.once('error', close);
    child.once('exit', () => close(new Error('Codex observer disconnected')));
    child.stdin.on('error', close);
    child.stdout.on('error',close);
    readReplies(child.stdout, line => {
      try {
        const message = JSON.parse(line);
        const entry = this.pending.get(message.id);
        if (!entry) return;
        if (message.error) entry.reject(Object.assign(new Error(message.error.message),{code:message.error.code}));
        else entry.resolve(message.result);
      } catch { /* Stdout may contain a transient diagnostic. */ }
    }, id => this.pending.get(id)?.reject(Object.assign(new Error('Codex reply too large'),{code:'REPLY_LIMIT'})));
    this.ready = this.request('initialize', {
      clientInfo: { name: 'neoswarm', title: 'NeoSwarm', version: '0.22.5' },
      capabilities: { experimentalApi: true }
    })
      .then(() => child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'initialized' }) + '\n'))
      .catch(error => { close(error); child.kill(); throw error; });
    return this.ready;
  }
  request(method, params) {
    if (!this.child) return Promise.reject(new Error('Codex observer disconnected'));
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const finish = callback => value => {
        clearTimeout(timer);
        this.pending.delete(id);
        callback(value);
      };
      const timer = setTimeout(() => this.pending.get(id)?.reject(new Error('Codex observer timed out')), 8000);
      this.pending.set(id, { resolve: finish(resolve), reject: finish(reject) });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }
  async call(method, params) {
    await this.connect();
    return this.request(method, params);
  }
  stop() { this.child?.kill(); }
}

module.exports = { Codex, readReplies };
