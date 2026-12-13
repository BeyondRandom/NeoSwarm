const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const dataDir = process.env.NEOSWARM_DATA_DIR || path.join(process.env.LOCALAPPDATA || os.homedir(), 'NeoSwarm');
const registry = path.join(dataDir, 'projects');
const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{8,100}$/.test(id);
function text(value, length = 120) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, length) : '';
}
function register(args) {
  if (!validId(args.threadId)) throw new Error('Supply the current Codex thread ID.');
  fs.mkdirSync(registry, { recursive: true });
  const file = path.join(registry, args.threadId + '.json');
  const old = read(file) || {};
  const project = {
    id: args.threadId, name: text(args.name) || old.name || '',
    cwd: text(args.cwd, 500) || old.cwd || '',
    seed: text(args.seed) || old.seed || args.threadId,
    stations: Array.isArray(args.stations) ? args.stations.filter(s => ['research', 'build', 'test', 'review', 'dock'].includes(s)).slice(0, 5) : old.stations,
    artifacts: old.artifacts || [],
    registeredAt: old.registeredAt || Date.now()
  };
  fs.writeFileSync(file, JSON.stringify(project));
  return project;
}
function artifact(args) {
  if (!validId(args.threadId)) throw new Error('Supply the current Codex thread ID.');
  const file = path.join(registry, args.threadId + '.json');
  const project = read(file);
  if (!project) throw new Error('Register the project first.');
  const relative = text(args.path, 450).replace(/\\/g, '/');
  if (!relative || relative.startsWith('/') || /:/.test(relative) || relative.split('/').includes('..')) {
    throw new Error('Supply a workspace-relative artifact path.');
  }
  const entry = { path: relative, name: text(args.name) || relative.split('/').at(-1), recordedAt: Date.now() };
  project.artifacts = [...(project.artifacts || []).filter(item => item.path !== relative), entry].slice(-30);
  fs.writeFileSync(file, JSON.stringify(project));
  return entry;
}
function read(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function projects() {
  try {
    return fs.readdirSync(registry).filter(name => /^[a-zA-Z0-9_-]+\.json$/.test(name))
      .map(name => read(path.join(registry, name))).filter(p => p && validId(p.id))
      .sort((a, b) => b.registeredAt - a.registeredAt);
  } catch { return []; }
}
module.exports = { dataDir, validId, text, register, artifact, read, projects };
