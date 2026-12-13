const os = require('node:os');
const path = require('node:path');
const { read } = require('./local.cjs');

const key = value => value?.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

function readDesktopState(codexHome) {
  const file = path.join(codexHome, '.codex-global-state.sqlite');
  try {
    const { DatabaseSync } = require('node:sqlite');
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return Object.fromEntries(db.prepare(`
        SELECT key, value FROM settings WHERE scope = 'global' AND key IN (
          'local-projects', 'thread-project-assignments', 'projectless-thread-ids',
          'app-server-project-id-by-legacy-project-id-by-host'
        )
      `).all().map(row => [row.key, JSON.parse(row.value)]));
    } finally {
      db.close();
    }
  } catch {
    return read(path.join(codexHome, '.codex-global-state.json'));
  }
}

function desktopProjects(serverProjects) {
  const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  const state = readDesktopState(codexHome);
  const desktop = state?.['local-projects'];
  const catalog = desktop ? Object.values(desktop) : serverProjects;
  const projects = new Map(catalog.map(project => [project.id, {
    key: project.id, name: project.name, path: project.rootPaths?.[0] || project.roots?.[0]?.path || ''
  }]));
  const migrated = state?.['app-server-project-id-by-legacy-project-id-by-host'] || {};
  const mapping = Object.entries(migrated).find(([host]) => key(host) === key('local:' + codexHome))?.[1] || {};
  const aliases = new Map(Object.entries(mapping).map(([legacy, current]) => [current, legacy]));
  const roots = new Map();
  for (const project of catalog) {
    for (const root of project.rootPaths || []) roots.set(key(root), project.id);
  }
  const unfiled = new Set(state?.['projectless-thread-ids'] || []);
  const assignments = state?.['thread-project-assignments'] || {};
  function projectFor(thread) {
    if (unfiled.has(thread.id) && !thread.projectId) return null;
    const assigned = thread.projectId || assignments[thread.id]?.projectId;
    if (assigned) {
      const folder = projects.get(aliases.get(assigned) || assigned);
      if (folder) return folder;
    }
    return projects.get(roots.get(key(thread.cwd))) || null;
  }
  return { folders: [...projects.values()], projectFor };
}

module.exports = { desktopProjects };
