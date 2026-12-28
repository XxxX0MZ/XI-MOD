'use strict';
const path = require('path');
const fs = require('fs');
const U = require('./util');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = process.env.VICEMOD_DATA_DIR ? path.resolve(process.env.VICEMOD_DATA_DIR) : path.join(ROOT, 'data');
const dirs = {
  root: ROOT,
  data: DATA_DIR,
  downloads: path.join(DATA_DIR, 'downloads'),
  incoming: path.join(DATA_DIR, 'incoming'),
  staging: path.join(DATA_DIR, 'staging'),
  inspections: path.join(DATA_DIR, 'inspections'),
  backups: path.join(DATA_DIR, 'backups'),
  disabled: path.join(DATA_DIR, 'disabled'),
  logs: path.join(DATA_DIR, 'logs'),
};
Object.values(dirs).forEach(d => { try { U.ensureDir(d); } catch {} });
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const UI_PREFS_FILE = path.join(DATA_DIR, 'ui-prefs.json');

function detectGameDir() {
  if (process.env.VICEMOD_GAME_DIR) return process.env.VICEMOD_GAME_DIR;
  const cands = ['E:\\GTA6\\GTA6.Xbox', 'D:\\GTA6\\GTA6.Xbox', 'C:\\Games\\GTA6\\GTA6.Xbox', 'E:\\GTA6', 'D:\\GTA6'];
  for (const c of cands) if (U.isDir(c)) return c;
  return '';
}
function detectLoaderDir() {
  if (process.env.VICEMOD_LOADER_DIR) return process.env.VICEMOD_LOADER_DIR;
  const cands = ['E:\\vodka', 'D:\\vodka', 'C:\\vodka', 'E:\\VODKA'];
  for (const c of cands) if (U.isDir(c)) return c;
  return '';
}
function defaults() {
  const gameDir = detectGameDir();
  const loaderDir = detectLoaderDir();
  return {
    gameDir, loaderDir,
    vodkaVersion: '',
    githubToken: '',
    webEnabled: true,
    createdAt: U.nowIso(),
  };
}
function getConfig() {
  const stored = U.readJson(CONFIG_FILE, null);
  if (!stored) {
    const cfg = defaults();
    U.writeJson(CONFIG_FILE, cfg);
    return cfg;
  }
  const merged = { ...defaults(), ...stored };
  if (merged.githubToken && String(merged.githubToken).startsWith('dpapi:')) merged.githubToken = U.dpapiUnprotect(merged.githubToken);
  if (process.env.VICEMOD_GAME_DIR) merged.gameDir = process.env.VICEMOD_GAME_DIR;
  if (process.env.VICEMOD_LOADER_DIR) merged.loaderDir = process.env.VICEMOD_LOADER_DIR;
  return merged;
}
function saveConfig(patch) {
  const cur = getConfig();
  const next = { ...cur, ...(patch || {}) };
  for (const k of ['gameDir', 'loaderDir', 'vodkaVersion', 'githubToken']) {
    if (typeof next[k] === 'string') next[k] = next[k].trim();
  }
  next.updatedAt = U.nowIso();
  const disk = { ...next };
  if (disk.githubToken && !String(disk.githubToken).startsWith('dpapi:')) { try { disk.githubToken = U.dpapiProtect(disk.githubToken); } catch {} }
  U.writeJson(CONFIG_FILE, disk);
  return next;
}
const HEX6 = /^#[0-9a-f]{6}$/i;
const LANGS = ['auto', 'zh-CN', 'zh-TW', 'en', 'fr', 'ja'];
function getUiPrefs() {
  const p = U.readJson(UI_PREFS_FILE, null);
  return (p && typeof p === 'object' && !Array.isArray(p)) ? p : {};
}
function saveUiPrefs(patch) {
  const body = (patch && typeof patch === 'object' && !Array.isArray(patch)) ? patch : {};
  const cur = getUiPrefs();
  const next = { ...cur };
  if (typeof body.theme === 'string' && /^(night|deep|warm|day|violet|forest|sakura|steel)$/.test(body.theme)) next.theme = body.theme;
  if (body.zoom != null) {
    const z = Math.round(Number(body.zoom));
    if (Number.isFinite(z)) next.zoom = Math.max(75, Math.min(150, z));
  }
  if (typeof body.noMotion === 'boolean') next.noMotion = body.noMotion;
  if (typeof body.watchDownloads === 'boolean') next.watchDownloads = body.watchDownloads;
  if (typeof body.lang === 'string' && LANGS.includes(body.lang)) next.lang = body.lang;
  if (typeof body.userId === 'string' && /^[A-Za-z0-9_-]{6,80}$/.test(body.userId)) next.userId = body.userId;
  if (body.radius != null) {
    const r = Math.round(Number(body.radius));
    if (Number.isFinite(r)) next.radius = Math.max(8, Math.min(24, r));
  }
  if (body.density === 'comfortable' || body.density === 'compact') next.density = body.density;
  if (typeof body.glow === 'boolean') next.glow = body.glow;
  if (['default', 'rounded', 'mono', 'serif'].includes(body.fontStyle)) next.fontStyle = body.fontStyle;
  if (['home', 'my', 'launchers', 'settings'].includes(body.startView)) next.startView = body.startView;
  if (['hot', 'new', 'name'].includes(body.defaultSort)) next.defaultSort = body.defaultSort;
  if ('colors' in body) {
    const c = body.colors;
    if (c == null) next.colors = null;
    else if (c && HEX6.test(c.c1 || '') && HEX6.test(c.c2 || '')) {
      next.colors = { c1: String(c.c1).toUpperCase(), c2: String(c.c2).toUpperCase(), v: Math.max(45, Math.min(100, Number(c.v) || 96)) };
    }
  }
  if (Array.isArray(body.presets)) {
    next.presets = body.presets
      .filter(p => p && HEX6.test(p.c1 || '') && HEX6.test(p.c2 || ''))
      .slice(0, 8)
      .map((p, i) => ({ name: String(p.name || ('自定义 ' + (i + 1))).slice(0, 24), c1: String(p.c1).toUpperCase(), c2: String(p.c2).toUpperCase() }));
  }
  if (Array.isArray(body.snapshots)) {
    try { if (JSON.stringify(body.snapshots).length <= 400 * 1024) next.snapshots = body.snapshots.slice(0, 12); } catch {}
  }
  next.updatedAt = U.nowIso();
  U.writeJson(UI_PREFS_FILE, next);
  return next;
}
function getState() {
  const s = U.readJson(STATE_FILE, null);
  if (!s || typeof s !== 'object') return { installed: [], history: [] };
  if (!Array.isArray(s.installed)) s.installed = [];
  if (!Array.isArray(s.history)) s.history = [];
  return s;
}
function saveState(state) { U.writeJson(STATE_FILE, state); return state; }
function addHistory(state, action, name, detail, extra) {
  state.history.unshift({ time: U.nowIso(), action, name: name || '', detail: detail || '', ...(extra || {}) });
  if (state.history.length > 500) state.history.length = 500;
}
function saveInspection(insp) { U.writeJson(path.join(dirs.inspections, insp.id + '.json'), insp); return insp; }
function getInspection(id) {
  if (!/^[a-z0-9_]+$/i.test(String(id || ''))) return null;
  return U.readJson(path.join(dirs.inspections, id + '.json'), null);
}
function deleteInspection(id) {
  if (!/^[a-z0-9_]+$/i.test(String(id || ''))) return;
  try { fs.rmSync(path.join(dirs.inspections, id + '.json'), { force: true }); } catch {}
}
function logLine(file, text) {
  try { fs.appendFileSync(path.join(dirs.logs, file), '[' + U.nowIso() + '] ' + text + '\n', 'utf8'); } catch {}
}

module.exports = {
  ROOT, DATA_DIR, dirs, CONFIG_FILE, STATE_FILE, UI_PREFS_FILE,
  getConfig, saveConfig, getUiPrefs, saveUiPrefs, getState, saveState, addHistory,
  saveInspection, getInspection, deleteInspection, logLine,
  detectGameDir, detectLoaderDir,
};