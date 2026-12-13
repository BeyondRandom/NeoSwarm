const { nextChecks } = require('./checks.cjs');
const { app, BrowserWindow, ipcMain, shell, Tray, Menu, nativeImage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const solarTimes = require('suncalc');
const { Codex } = require('./codex.cjs');
const { snapshot, history } = require('./activity.cjs');
const { desktopProjects } = require('./desktop-projects.cjs');
const { dataDir, projects, read, text, validId } = require('./local.cjs');

const codex = new Codex();
const settings = path.join(dataDir, 'settings.json');
const solar = new Map();
const codexIds = new Map();
const cloudCatalogFile = path.join(dataDir, 'cloud-catalog.json');

async function daylight(place) {
  const key = text(place, 150);
  if (!key) return null;
  const now = Date.now();
  if (solar.get(key)?.until > now) return solar.get(key).value;
  const coordinate = /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/.exec(key);
  const readJson = async url => {
    const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!response.ok) throw new Error('Sun times are unavailable');
    return response.json();
  };
  const resolvedFile = path.join(dataDir, 'solar-location.json');
  const last = read(resolvedFile);
  const location = coordinate ? { latitude: +coordinate[1], longitude: +coordinate[2], name: key } :
    last?.key === key ? last.location :
      (await readJson('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({
        name: key, count: '1', language: 'en', format: 'json'
      }))).results?.[0];
  if (!location || Math.abs(location.latitude) > 90 || Math.abs(location.longitude) > 180) throw new Error('Location not found');
  if (!coordinate) {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(resolvedFile, JSON.stringify({ key, location: {
      name: location.name, latitude: location.latitude, longitude: location.longitude
    } }));
  }
  const days = [-1, 0, 1].map(offset => solarTimes.getTimes(new Date(now + offset * 86400000), location.latitude, location.longitude));
  const value = {
    name: location.name, latitude:location.latitude, longitude:location.longitude,
    sunrise: days.map(day => Number(day.sunrise) / 1000),
    sunset: days.map(day => Number(day.sunset) / 1000),
    polarDay: solarTimes.getPosition(new Date(now), location.latitude, location.longitude).altitude > -0.0145
  };
  solar.clear();
  solar.set(key, { until: now + 3600000, value });
  return value;
}

const village = import('./village.mjs');
ipcMain.handle('neo:settings', async () => {
  const prefs=read(settings);
  return {...prefs,...(await village).harborSettings(prefs),version:app.getVersion()};
});
ipcMain.handle('neo:save', async (_e, prefs) => {
  const data = {
    ...(await village).harborSettings(prefs),
    forecast: ['clear','overcast','fog','squall','drizzle','rain','gale','thunder'].includes(prefs?.forecast)?prefs.forecast:'auto',
    harborClock: true,
    daySpeed: ['auto','cycle','cycle10'].includes(prefs?.daySpeed)?prefs.daySpeed:'cycle',
    mode: ['auto','cycle','cycle10','sunset', 'emerald', 'cobalt', 'ember'].includes(prefs?.mode) ? prefs.mode : 'cycle',
    location: text(prefs?.location, 150),
    project: validId(prefs?.project) ? prefs.project : '',
    projectView: ['all', 'unfiled'].includes(prefs?.projectView) ? 'unfiled' : 'folders'
  };
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(settings, JSON.stringify(data));
  return data;
});
ipcMain.handle('neo:solar', (_e, place) => daylight(place));
ipcMain.handle('neo:projects', async () => {
  const saved = projects();
  let available = true;
  try {
    const threads = new Map();
    let cursor;
    do {
      const page = await codex.call('thread/list', {
        limit: 100, sortKey: 'updated_at', currentAccountOnly: true, useStateDbOnly: true, cursor
      });
      for (const thread of page.data) {
        if (!thread.parentThreadId) threads.set(thread.id, thread);
      }
      cursor = page.nextCursor;
    } while (cursor);
    codexIds.clear();
    for (const [id, thread] of threads) codexIds.set(id, thread);
  } catch { available = false; }
  const native = await codex.call('project/list', {}).catch(() => ({ data: [] }));
  const desktop = desktopProjects(native.data || []);
  // A desktop rollout can grow between updates to the Codex thread index.
  const modified = new Map();
  await Promise.all([...codexIds.values()].map(async thread => {
    if (!thread.path) return;
    try { modified.set(thread.id, (await fs.promises.stat(thread.path)).mtimeMs); }
    catch { /* Remote or removed rollout. */ }
  }));
  const checks = nextChecks();
  const list = new Map([...codexIds].map(([id, thread]) => [id, {
    id, nextCheck: checks.get(id), cwd: thread.cwd, name: thread.name || 'Untitled Codex chat', seed: id,
    projectId: desktop.projectFor(thread)?.key || null,
    updatedAt: Math.max(thread.updatedAt * 1000 || 0, modified.get(id) || 0),
    running: thread.status?.type === 'active'
  }]));
  for (const project of saved) {
    const thread = list.get(project.id);
    list.set(project.id, {
      ...thread, ...project,
      name: project.name || thread?.name || 'Untitled Codex chat',
      cwd: thread?.cwd || project.cwd,
      updatedAt: thread?.updatedAt || project.registeredAt
    });
  }
  const cloud = read(cloudCatalogFile);
  const cloudFolders = new Map((cloud?.projects || []).map(project => [project.id, {
    key: project.id, name: project.name, path: ''
  }]));
  for (const chat of cloud?.threads || []) {
    if (!validId(chat.id) || list.has(chat.id)) continue;
    list.set(chat.id, {
      id: chat.id, name: text(chat.name, 300) || 'Untitled Codex chat',
      projectId: cloudFolders.has(chat.projectId) ? chat.projectId : null,
      updatedAt: chat.updatedAt, cloud: true
    });
  }
  return {
    available,
    folders: [...desktop.folders, ...cloudFolders.values()],
    list: [...list.values()].sort((a, b) => b.updatedAt - a.updatedAt)
  };
});
ipcMain.handle('neo:activity', async (_e, id) => {
  const project = projects().find(p => p.id === id) || codexIds.get(id);
  if (!project) throw new Error('Choose a Codex chat in the project picker');
  return snapshot(codex, { ...project, seed: project.seed || id });
});
ipcMain.handle('neo:logs', async (_e, id) => {
  if (!codexIds.has(id) && !projects().some(project => project.id === id)) throw new Error('Choose a local Codex chat');
  return history(codex, id);
});
ipcMain.handle('neo:artifact', async (_e, id, relative) => {
  const project = projects().find(p => p.id === id);
  if (!project?.artifacts?.some(entry => entry.path === relative)) throw new Error('Artifact not recorded');
  const { thread } = await codex.call('thread/read', { threadId: id });
  const cwd = fs.realpathSync(thread.cwd);
  const target = fs.realpathSync(path.resolve(cwd, relative));
  const scoped = path.relative(cwd, target);
  if (!scoped || scoped.startsWith('..') || path.isAbsolute(scoped)) throw new Error('Artifact is outside the project');
  shell.showItemInFolder(target);
});
let tray, quitting=false;
const windows=process.platform==='win32';
if (windows) app.setAppUserModelId('com.neoswarm.observatory');
if (windows && !app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(() => {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'harbor.ico'));
  const window = new BrowserWindow({
    icon, width: 1450, height: 930, minWidth: 730, minHeight: 600, backgroundColor: '#10121d', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  if (windows) {
    const show = () => {
      if (quitting || window.isDestroyed()) return;
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
    };
    app.on('second-instance', show);
    tray = new Tray(icon);
    tray.setToolTip('NeoSwarm · Right-click to open or exit');
    tray.on('click', show);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: 'Open NeoSwarm', click: show },
      { type: 'separator' },
      { label: 'Exit NeoSwarm', click: () => app.quit() }
    ]));
    window.on('session-end', () => { quitting=true; });
    window.on('close', event => {
      if (quitting || tray.isDestroyed()) return;
      event.preventDefault();
      window.hide();
    });
    window.once('closed', () => tray.destroy());
  }
  window.loadFile(path.join(__dirname, 'index.html'));
});
app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { quitting=true; codex.stop(); });
