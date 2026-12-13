const fs = require('node:fs');
const { createInterface } = require('node:readline');
const local = fs.existsSync(__dirname + '/local.cjs') ? require('./local.cjs') : require('../src/local.cjs');
const tools = [{
  name: 'register_project',
  description: 'Optional NeoSwarm display registration. Use the current Codex thread ID, never a worker ID or a guessed value. The app does not need to be open.',
  inputSchema: { type: 'object', required: ['threadId'], additionalProperties: false, properties: {
    threadId: { type: 'string' }, name: { type: 'string' }, cwd: { type: 'string' }, seed: { type: 'string' },
    stations: { type: 'array', maxItems: 5, items: { enum: ['research', 'build', 'test', 'review', 'dock'] } }
  } }
}, {
  name: 'record_artifact',
  description: 'Optionally place a reviewed workspace artifact at the NeoSwarm output dock.',
  inputSchema: { type: 'object', required: ['threadId', 'path'], additionalProperties: false,
    properties: { threadId: { type: 'string' }, path: { type: 'string' }, name: { type: 'string' } } }
}];
const handlers = { register_project: local.register, record_artifact: local.artifact };
const protocol = new Set(['2024-11-05','2025-03-26','2025-06-18','2025-11-25']);
createInterface({input:process.stdin}).on('line', line => {
  if(line.length>65536)return;
  let request;
  try { request=JSON.parse(line); } catch { return; }
  if(request?.id===undefined)return;
  let result, error;
  switch(request.method){
    case 'initialize':
      result={protocolVersion:protocol.has(request.params?.protocolVersion)?request.params.protocolVersion:'2025-06-18',
        capabilities:{tools:{}},serverInfo:{name:'neoswarm',version:'0.21.0'}};
      break;
    case 'ping': result={}; break;
    case 'tools/list': result={tools}; break;
    case 'tools/call':
      try {
        const name = request.params?.name;
        if(!Object.hasOwn(handlers, name))throw new Error('Unknown NeoSwarm tool');
        result={content:[{type:'text',text:JSON.stringify(handlers[name](request.params.arguments||{}))}]};
      } catch(exception) { result={isError:true,content:[{type:'text',text:exception.message}]}; }
      break;
    default: error={code:-32601,message:'Method not found'};
  }
  process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:request.id,...(error?{error}:{result})})+'\n');
});
