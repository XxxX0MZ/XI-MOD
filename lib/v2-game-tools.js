'use strict';
/*
 * XI MOD 2.3.23 游戏工具：
 * 1) 全游戏游玩时长：Steam 本地/API + 存档内 playtime 字段 + XI MOD 本机进程计时（不局限 Steam）
 * 2) 一键卸载：Steam 官方卸载 / Windows 注册表官方卸载器 / 无卸载器时删除游戏目录
 * 所有数据来自本机真实记录，读不到时如实返回 0 / 空，不伪造时长。
 */
const fs = require('fs');
const path = require('path');
const { execFile, execFileSync, spawn } = require('child_process');
const S = require('./store');
const PROG = require('./v2-progress');

const V2_DIR = path.join(S.dirs.data, 'v2');
const PLAY_FILE = path.join(V2_DIR, 'playtime.json');
const API_CACHE_FILE = path.join(V2_DIR, 'playtime-steam-api.json');
try { fs.mkdirSync(V2_DIR, { recursive: true }); } catch {}

function readJson(file, def) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } }
function writeJson(file, obj) { try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8'); } catch {} }
function nowIso() { return new Date().toISOString(); }
function isDirSafe(p) { try { return !!p && fs.existsSync(p) && fs.statSync(p).isDirectory(); } catch { return false; } }
function uniq(arr) { return [...new Set((arr || []).filter(Boolean))]; }
function safeLower(s) { return String(s || '').trim().toLowerCase(); }

/* ------------------------------------------------------------------ */
/* 本机游玩计时（所有游戏，不靠 Steam）                                */
/* ------------------------------------------------------------------ */
let ledgerCache = null;
const MAX_SESSION_MS = 12 * 60 * 60 * 1000;

function loadLedger() {
  if (ledgerCache) return ledgerCache;
  const raw = readJson(PLAY_FILE, null);
  const out = raw && typeof raw === 'object' ? raw : {};
  out.games = out.games && typeof out.games === 'object' ? out.games : {};
  out.active = out.active && typeof out.active === 'object' ? out.active : {};
  ledgerCache = out;
  return out;
}
function saveLedger(ledger) {
  ledgerCache = ledger;
  writeJson(PLAY_FILE, ledger);
}
function ensureGameEntry(ledger, gameId) {
  if (!ledger.games[gameId]) ledger.games[gameId] = { trackedMs: 0, sessions: [], lastLaunchedAt: '', updatedAt: '' };
  if (!Array.isArray(ledger.games[gameId].sessions)) ledger.games[gameId].sessions = [];
  return ledger.games[gameId];
}
function finalizeSession(ledger, gameId, s) {
  if (!s || !s.seen) return false;
  const start = Date.parse(s.startedAt) || 0;
  const end = Date.parse(s.lastSeenAt) || start;
  let ms = Math.max(0, end - start);
  if (ms > MAX_SESSION_MS) ms = MAX_SESSION_MS;
  if (ms < 10 * 1000) return false;
  const entry = ensureGameEntry(ledger, gameId);
  entry.trackedMs = Math.max(0, Number(entry.trackedMs) || 0) + ms;
  entry.sessions = entry.sessions.concat([{ startedAt: s.startedAt, endedAt: s.lastSeenAt, ms, source: s.source || 'auto' }]).slice(-300);
  entry.lastLaunchedAt = s.startedAt;
  entry.updatedAt = nowIso();
  return true;
}
function procName(p) {
  const b = String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';
  return /\.exe$/i.test(b) ? b.toLowerCase() : (b ? b.toLowerCase() + '.exe' : '');
}
function listProcessNames() {
  return new Promise(resolve => {
    try {
      execFile('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'utf8', timeout: 9000, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
        const names = new Set();
        if (!err) {
          for (const line of String(stdout || '').split(/\r?\n/)) {
            const m = line.match(/^"((?:[^"]|"")*)"/);
            if (m) names.add(m[1].replace(/""/g, '"').trim().toLowerCase());
          }
        }
        resolve(names);
      });
    } catch { resolve(new Set()); }
  });
}
async function isProcessRunning(watch) {
  const names = uniq((watch || []).map(safeLower));
  if (!names.length) return '';
  const procs = await listProcessNames();
  return names.find(n => procs.has(n)) || '';
}
const GTA_BODY_WATCH = ['game_scarlett_master.exe', 'gta6.exe'];
function bodyWatchForGame(g) {
  const names = [];
  if (!g) return names;
  if (g.id === 'gta6') names.push(...GTA_BODY_WATCH);
  if (g.exePath) names.push(procName(g.exePath));
  return uniq(names.map(safeLower));
}
function launchWatchForGame(g, adapter) {
  const body = bodyWatchForGame(g);
  const all = body.slice();
  if (adapter && adapter.launchPath) all.push(procName(adapter.launchPath));
  if (adapter && adapter.exePath) all.push(procName(adapter.exePath));
  if (!all.length && g && g.id !== 'gta6') all.push(procName(g.exeRel && g.exeRel[0]));
  return { watch: uniq(all.map(safeLower)), bodyWatch: body };
}
function autoWatchForGame(g) {
  if (!g || !g.installed) return [];
  const body = bodyWatchForGame(g);
  // 启动器/更新器/安装器常驻进程不计入游戏时长，只监听游戏本体进程
  return body.filter(n => !/(launcher|launch|updater|update|install|uninst|config|setup|redist|crash|report|steam|epic|wegame)/i.test(n));
}
function trackLaunch(gameId, g, adapter) {
  if (!gameId) return;
  const ledger = loadLedger();
  const w = launchWatchForGame(g, adapter);
  if (!w.watch.length) return;
  // 已经在计时则不重复开一段
  if (ledger.active[gameId]) { ledger.active[gameId].lastSeenAt = nowIso(); }
  else {
    ledger.active[gameId] = { startedAt: nowIso(), lastSeenAt: nowIso(), seen: false, source: 'launch', watch: w.watch, bodyWatch: w.bodyWatch };
  }
  saveLedger(ledger);
  ensureTimer();
}

let autoGameProvider = null;
let pollTimer = null;
let pollInFlight = false;
let startedAtBoot = false;

async function pollOnce() {
  if (pollInFlight) return;
  pollInFlight = true;
  try {
    const ledger = loadLedger();
    const procs = await listProcessNames();
    const now = Date.now();
    let dirty = false;

    // 自动识别所有已安装游戏的运行状态：无论从 XI MOD、Steam、桌面快捷方式还是其他启动器启动
    if (autoGameProvider) {
      let games = [];
      try { games = await autoGameProvider(); } catch {}
      for (const g of (games || [])) {
        if (!g || !g.installed || ledger.active[g.id]) continue;
        const watch = autoWatchForGame(g);
        if (watch.length && watch.some(n => procs.has(n))) {
          ledger.active[g.id] = { startedAt: nowIso(), lastSeenAt: nowIso(), seen: true, source: 'auto', watch, bodyWatch: watch };
          dirty = true;
        }
      }
    }

    for (const [gid, s] of Object.entries(ledger.active)) {
      const watch = uniq((s.watch || []).map(safeLower));
      const bodyWatch = uniq((s.bodyWatch || []).map(safeLower));
      if (bodyWatch.length && bodyWatch.some(n => procs.has(n))) s.seenBody = true;
      const found = s.seenBody ? bodyWatch.some(n => procs.has(n)) : watch.some(n => procs.has(n));
      if (found) {
        s.seen = true;
        s.lastSeenAt = nowIso();
        dirty = true;
      } else {
        const start = Date.parse(s.startedAt) || now;
        const last = Date.parse(s.lastSeenAt) || start;
        const quietSince = s.seen ? last : start;
        const grace = s.source === 'auto' ? 70000 : (s.seen ? 50000 : 240000);
        if (now - quietSince > grace) {
          if (finalizeSession(ledger, gid, s)) dirty = true;
          delete ledger.active[gid];
          dirty = true;
        }
      }
    }
    if (dirty) saveLedger(ledger);
  } finally { pollInFlight = false; }
}
function ensureTimer() {
  if (pollTimer) return;
  pollTimer = setInterval(() => { pollOnce().catch(() => {}); }, 20000);
  if (pollTimer.unref) pollTimer.unref();
  const t = setTimeout(() => { pollOnce().catch(() => {}); }, 2500);
  if (t.unref) t.unref();
}
function startAutoTracking(provider) {
  if (typeof provider === 'function') autoGameProvider = provider;
  if (startedAtBoot) { ensureTimer(); return; }
  startedAtBoot = true;
  ensureTimer();
}

/* ------------------------------------------------------------------ */
/* Steam 游玩时长（本地 userdata/localconfig.vdf + 可选 Web API）      */
/* ------------------------------------------------------------------ */
function parseVdf(text) {
  const tokens = [];
  const re = /"((?:\\.|[^"\\])*)"|([{}])/g;
  let m;
  while ((m = re.exec(text))) {
    if (m[2]) tokens.push({ b: m[2] });
    else tokens.push({ s: m[1].replace(/\\\\/g, '\\').replace(/\\"/g, '"') });
  }
  const root = {};
  const stack = [root];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t.b === '}') { if (stack.length > 1) stack.pop(); i++; continue; }
    if (t.b === '{') { i++; continue; }
    if (t.s !== undefined && tokens[i + 1]) {
      const key = t.s, nxt = tokens[i + 1];
      if (nxt.b === '{') {
        const obj = {}; stack[stack.length - 1][key] = obj; stack.push(obj); i += 2; continue;
      }
      if (nxt.s !== undefined) { stack[stack.length - 1][key] = nxt.s; i += 2; continue; }
    }
    i++;
  }
  return root;
}
function findSteamAppsNode(vdf) {
  let best = null, bestCount = 0;
  const seen = new Set();
  const stack = [vdf];
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || typeof cur !== 'object' || seen.has(cur)) continue;
    seen.add(cur);
    for (const [k, v] of Object.entries(cur)) {
      if (!v || typeof v !== 'object') continue;
      if (/^apps$/i.test(k) || /steam.*apps/i.test(k)) {
        const count = Object.keys(v).filter(x => /^\d+$/.test(x)).length;
        if (count > bestCount) { bestCount = count; best = v; }
      }
      stack.push(v);
    }
  }
  return best || {};
}
let steamLocalCache = { at: 0, data: null };
function readSteamLocalPlaytime(force) {
  if (!force && steamLocalCache.data && Date.now() - steamLocalCache.at < 30000) return steamLocalCache.data;
  const map = {};
  const files = [];
  const seenFiles = new Set();
  const seenRoots = new Set();
  const addFile = f => {
    const k = path.resolve(f).toLowerCase();
    if (seenFiles.has(k) || !fs.existsSync(f)) return;
    seenFiles.add(k); files.push(f);
  };
  try {
    const state = PROG.scanSteamState();
    const roots = (state.roots || []).filter(r => { const k = path.resolve(r).toLowerCase(); if (seenRoots.has(k)) return false; seenRoots.add(k); return true; });
    const accountIds = new Set((state.accounts || []).map(a => a.accountId).filter(Boolean));
    for (const root of roots) {
      const ud = path.join(root, 'userdata');
      try {
        for (const d of fs.readdirSync(ud, { withFileTypes: true })) {
          if (d.isDirectory() && /^\d+$/.test(d.name) && d.name !== '0') accountIds.add(d.name);
        }
      } catch {}
    }
    for (const root of roots) {
      for (const aid of accountIds) {
        for (const rel of ['config\\localconfig.vdf', 'config\\LocalConfig.vdf', 'Config\\localconfig.vdf']) {
          addFile(path.join(root, 'userdata', aid, rel));
        }
      }
    }
  } catch {}
  for (const f of files) {
    let txt = '';
    try { txt = fs.readFileSync(f, 'utf8'); } catch { continue; }
    if (!txt || txt.length > 40 * 1024 * 1024) continue;
    let vdf; try { vdf = parseVdf(txt); } catch { continue; }
    const apps = findSteamAppsNode(vdf);
    for (const [appid, node] of Object.entries(apps || {})) {
      if (!/^\d+$/.test(appid) || !node || typeof node !== 'object') continue;
      const mins = Number(node.Playtime != null ? node.Playtime : (node.playtime != null ? node.playtime : node.PlaytimeForever));
      const lastSec = Number(node.LastPlayed != null ? node.LastPlayed : (node.lastPlayed != null ? node.lastPlayed : 0));
      if (!Number.isFinite(mins) && !Number.isFinite(lastSec)) continue;
      const cur = map[appid] || { minutes: 0, lastPlayed: 0, accounts: 0 };
      if (Number.isFinite(mins) && mins > 0) cur.minutes = Math.max(cur.minutes, mins);
      if (Number.isFinite(lastSec) && lastSec > 0) cur.lastPlayed = Math.max(cur.lastPlayed, lastSec * 1000);
      cur.accounts++;
      map[appid] = cur;
    }
  }
  const data = { ok: true, map, files, scannedAt: nowIso() };
  steamLocalCache = { at: Date.now(), data };
  return data;
}
function readSteamApiCache() {
  const c = readJson(API_CACHE_FILE, null);
  return c && c.games && typeof c.games === 'object' ? c : { fetchedAt: '', steamId: '', games: {} };
}
async function fetchSteamApiPlaytime(steamId, apiKey) {
  if (!apiKey || !steamId) return { ok: false, skipped: true, reason: '未配置 Steam Web API Key / SteamID64' };
  const url = 'https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=' + encodeURIComponent(apiKey) + '&steamid=' + encodeURIComponent(steamId) + '&include_appinfo=0&include_played_free_games=1&format=json';
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    let res; try { res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'XI-MOD/2.3.23' } }); } finally { clearTimeout(timer); }
    if (!res.ok) return { ok: false, error: 'Steam Web API HTTP ' + res.status };
    const j = await res.json();
    const list = (j && j.response && Array.isArray(j.response.games)) ? j.response.games : [];
    const games = {};
    for (const g of list) {
      const appid = String(g.appid || '');
      if (!appid) continue;
      const mins = Number(g.playtime_forever);
      games[appid] = { minutes: Number.isFinite(mins) ? Math.max(0, mins) : 0, lastPlayed: Number(g.rtime_last_played) ? Number(g.rtime_last_played) * 1000 : 0 };
    }
    const cache = { fetchedAt: nowIso(), steamId: String(steamId), games };
    writeJson(API_CACHE_FILE, cache);
    return { ok: true, count: Object.keys(games).length, cache };
  } catch (e) {
    clearTimeout(timer);
    return { ok: false, error: 'Steam Web API 连接失败：' + (e && e.message || e) };
  }
}
function steamMinutesForGame(g, state) {
  const out = { minutes: 0, source: '', lastPlayed: 0, appid: '' };
  if (!g) return out;
  let mf = null; try { mf = PROG.manifestForGame(g, state); } catch {}
  const appid = String((mf && mf.appid) || g.steamAppId || '');
  if (!appid) return out;
  out.appid = appid;
  const local = readSteamLocalPlaytime();
  const lm = local.map && local.map[appid];
  const api = readSteamApiCache();
  const am = api.games && api.games[appid];
  if (lm && lm.minutes > 0) { out.minutes = lm.minutes; out.source = 'Steam 本地'; }
  if (am && am.minutes > out.minutes) { out.minutes = am.minutes; out.source = 'Steam Web API'; }
  if (lm && lm.lastPlayed) out.lastPlayed = Math.max(out.lastPlayed, lm.lastPlayed);
  if (am && am.lastPlayed) out.lastPlayed = Math.max(out.lastPlayed, am.lastPlayed);
  if (mf && mf.lastPlayed) out.lastPlayed = Math.max(out.lastPlayed, mf.lastPlayed);
  return out;
}

/* ------------------------------------------------------------------ */
/* 存档内游玩时长（JSON/TXT/INI/CFG/XML 等可读存档字段）               */
/* ------------------------------------------------------------------ */
const saveCache = new Map();
const SAVE_EXTS = new Set(['.json', '.txt', '.ini', '.cfg', '.xml', '.yml', '.yaml', '.sav', '.dat', '.profile', '.meta']);
function normalizeSaveDirs(dirs) { return uniq((dirs || []).filter(Boolean).map(d => path.resolve(d))).sort(); }
function walkSaveFiles(dir, depth, out, budget) {
  if (budget.files >= 100 || Date.now() > budget.deadline) return;
  let entries = [];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  if (entries.length > 80) entries = entries.slice(0, 80);
  for (const e of entries) {
    if (budget.files >= 100 || Date.now() > budget.deadline) return;
    if (e.name.startsWith('.') || /^(cache|logs?|shader|crash|temp)$/i.test(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) { if (depth < 3) walkSaveFiles(full, depth + 1, out, budget); continue; }
    const ext = path.extname(e.name).toLowerCase();
    if (!SAVE_EXTS.has(ext)) continue;
    let st; try { st = fs.statSync(full); } catch { continue; }
    if (!st.isFile() || st.size <= 0 || st.size > 2 * 1024 * 1024) continue;
    out.push({ full, size: st.size, mtime: st.mtimeMs });
    budget.files++;
  }
}
function parseSavePlaytimeText(txt) {
  const out = [];
  if (!txt || txt.indexOf('\u0000') >= 0) return out;
  // 明确写有单位的字段优先，也兼容直接叫 playtime / PlayTime 的字段
  const re = /["']?(playtime(?:_?(?:seconds|secs|minutes|mins|hours|hrs|ms|milliseconds))?|play_?time(?:_?(?:seconds|secs|minutes|mins|hours|hrs|ms|milliseconds))?|total_?play(?:ing)?_?time(?:_?(?:seconds|secs|minutes|mins|hours|hrs|ms))?|played_?(?:seconds|secs|minutes|mins|hours|hrs|ms)|total_?time_?played|time_?played|game_?time|play_?duration)["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)/gi;
  let m;
  while ((m = re.exec(txt))) {
    const key = m[1].toLowerCase();
    const val = Number(m[2]);
    if (!Number.isFinite(val) || val <= 0) continue;
    let minutes = 0;
    if (/ms$|millisec/.test(key)) minutes = val / 60000;
    else if (/hour|hrs/.test(key)) minutes = val * 60;
    else if (/second|secs/.test(key)) minutes = val / 60;
    else if (/minute|mins/.test(key)) minutes = val;
    else minutes = val >= 5000 ? val / 60 : val; // 裸 playtime：常见为分钟；数值很大时按秒
    if (minutes > 0 && minutes < 60 * 24 * 365 * 5) out.push({ minutes, field: m[1], value: val });
  }
  return out;
}
function scanSavePlaytime(dirs) {
  const list = normalizeSaveDirs(dirs);
  if (!list.length) return { ok: true, minutes: 0, file: '', field: '', filesScanned: 0 };
  const key = list.join('|');
  const hit = saveCache.get(key);
  if (hit && Date.now() - hit.at < 45000) return hit.data;
  const files = [];
  const budget = { files: 0, deadline: Date.now() + 600 };
  for (const d of list) { if (isDirSafe(d)) walkSaveFiles(d, 0, files, budget); }
  files.sort((a, b) => b.mtime - a.mtime);
  let best = { ok: true, minutes: 0, file: '', field: '', filesScanned: files.length };
  for (const f of files) {
    let buf; try { buf = fs.readFileSync(f.full); } catch { continue; }
    if (buf.length > 2 * 1024 * 1024) continue;
    // 跳过明显二进制文件
    let nul = 0; const sample = buf.subarray(0, Math.min(buf.length, 2048));
    for (let i = 0; i < sample.length; i++) if (sample[i] === 0) nul++;
    if (nul > sample.length * 0.05) continue;
    const found = parseSavePlaytimeText(buf.toString('utf8'));
    if (!found.length) continue;
    const top = found.reduce((a, b) => (b.minutes > a.minutes ? b : a), found[0]);
    if (top.minutes > best.minutes) best = { ok: true, minutes: top.minutes, file: f.full, field: top.field, filesScanned: files.length };
  }
  saveCache.set(key, { at: Date.now(), data: best });
  return best;
}

/* ------------------------------------------------------------------ */
/* 对外：游戏时长汇总                                                  */
/* ------------------------------------------------------------------ */
function playtimeForGame(g) {
  const ledger = loadLedger();
  const entry = (ledger.games && ledger.games[g.id]) || null;
  const active = ledger.active && ledger.active[g.id];
  let activeMs = 0;
  if (active && active.seen) {
    const st = Date.parse(active.startedAt) || 0;
    if (st) activeMs = Math.min(MAX_SESSION_MS, Math.max(0, Date.now() - st));
  }
  const trackedMs = Math.max(0, Number(entry && entry.trackedMs) || 0) + activeMs;
  const trackedMinutes = trackedMs / 60000;
  let steam = { minutes: 0, source: '', lastPlayed: 0, appid: '' };
  try { const state = PROG.scanSteamState(); steam = steamMinutesForGame(g, state); } catch {}
  let save = { minutes: 0, file: '', field: '' };
  try { save = scanSavePlaytime(g.saveDirs || []); } catch {}
  const candidates = [steam.minutes, save.minutes, trackedMinutes].filter(n => Number.isFinite(n) && n > 0);
  const totalMinutes = candidates.length ? Math.max(...candidates) : 0;
  const sources = [];
  if (steam.minutes > 0) sources.push(steam.source || 'Steam');
  if (save.minutes > 0) sources.push('存档记录');
  if (trackedMs >= 60000) sources.push('本机计时');
  let lastLaunchedAt = '';
  if (entry && entry.lastLaunchedAt) lastLaunchedAt = entry.lastLaunchedAt;
  if (active && active.startedAt) lastLaunchedAt = active.startedAt;
  const lastPlayed = Math.max(Number(steam.lastPlayed) || 0, lastLaunchedAt ? Date.parse(lastLaunchedAt) || 0 : 0);
  return {
    totalMinutes: Math.round(totalMinutes),
    trackedMs: Math.round(trackedMs),
    trackedMinutes: Math.round(trackedMinutes),
    steamMinutes: Math.round(steam.minutes || 0),
    steamSource: steam.source || '',
    saveMinutes: Math.round(save.minutes || 0),
    saveFile: save.file || '',
    saveField: save.field || '',
    active: !!active,
    lastLaunchAt: lastLaunchedAt || '',
    lastPlayed: lastPlayed || 0,
    sources,
  };
}
function clearPlaytimeCaches() {
  steamLocalCache = { at: 0, data: null };
  saveCache.clear();
}
async function syncPlaytime(cfg, opts) {
  opts = opts || {};
  clearPlaytimeCaches();
  let state = null;
  try { state = PROG.scanSteamState(true); } catch {}
  const out = { ok: true, steamApi: { ok: false, skipped: true }, localAccountFiles: [], saveGames: 0 };
  try { const local = readSteamLocalPlaytime(true); out.localAccountFiles = (local.files || []).length; } catch {}
  const steamId = (cfg && cfg.steamId) || '';
  const apiKey = (cfg && cfg.apiKey) || '';
  if (apiKey && steamId) {
    const r = await fetchSteamApiPlaytime(steamId, apiKey);
    out.steamApi = r.ok ? { ok: true, count: r.count || 0 } : { ok: false, error: r.error || r.reason || 'Steam API 同步失败' };
  } else if (apiKey && !steamId && state && state.accounts && state.accounts[0]) {
    const r = await fetchSteamApiPlaytime(state.accounts[0].steamId64, apiKey);
    out.steamApi = r.ok ? { ok: true, count: r.count || 0 } : { ok: false, error: r.error || r.reason || 'Steam API 同步失败' };
  } else {
    out.steamApi = { ok: false, skipped: true, reason: '未配置 Steam Web API Key，已同步本机 Steam 记录 / 存档 / 本机计时' };
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 一键卸载：Steam URI / Windows 官方卸载器 / 直接删除游戏目录         */
/* ------------------------------------------------------------------ */
function normPath(p) { try { return path.resolve(String(p || '').replace(/^"|"$/g, '')).replace(/[\\/]+$/, '').toLowerCase(); } catch { return String(p || '').toLowerCase(); } }
function normName(s) { return String(s || '').toLowerCase().replace(/[™®©]/g, '').replace(/[^a-z0-9\u4e00-\u9fff]+/g, ''); }
function runPowerShell(script) {
  return new Promise(resolve => {
    try {
      execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script], { windowsHide: true, timeout: 15000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => resolve(err ? '' : String(stdout || '')));
    } catch { resolve(''); }
  });
}
function uninstallerExe(str) {
  const s = String(str || '').trim();
  if (!s || /[\r\n]/.test(s) || s.length > 2000) return '';
  if (s.startsWith('"')) { const j = s.indexOf('"', 1); return j > 0 ? s.slice(1, j) : ''; }
  const m = s.match(/^(.+?\.exe)\b/i);
  return m ? m[1].trim() : '';
}
function validUninstallString(str) {
  const s = String(str || '').trim();
  if (!s || /[\r\n\0]/.test(s) || s.length > 2000) return false;
  if (/[&|<>]/.test(s)) return false;
  const exe = uninstallerExe(s);
  if (!exe) return false;
  if (/msiexec(\.exe)?$/i.test(exe) || /^msiexec\.exe$/i.test(path.basename(exe))) return true;
  if (s.includes('%')) return true;
  try { return fs.existsSync(exe); } catch { return false; }
}
async function findRegistryUninstall(game) {
  const ps = `[Console]::OutputEncoding=[Text.Encoding]::UTF8; $paths=@('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\SOFTWARE\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'); Get-ItemProperty $paths -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -and ($_.UninstallString -or $_.QuietUninstallString) } | Select-Object DisplayName,DisplayVersion,Publisher,InstallLocation,DisplayIcon,UninstallString,QuietUninstallString | ConvertTo-Json -Compress`;
  const txt = await runPowerShell(ps);
  if (!txt.trim()) return null;
  let rows; try { const j = JSON.parse(txt.trim()); rows = Array.isArray(j) ? j : [j]; } catch { return null; }
  const gd = normPath(game.gameDir);
  const names = uniq([game.name, game.short, game.id].map(normName).filter(Boolean));
  const scored = [];
  for (const r of rows) {
    const name = String(r.DisplayName || '').trim();
    let loc = String(r.InstallLocation || '').trim().replace(/^"|"$/g, '');
    if (!loc && r.DisplayIcon) {
      let ico = String(r.DisplayIcon).split(',')[0].trim().replace(/^"|"$/g, '');
      if (/\.exe$/i.test(ico)) loc = path.dirname(ico);
    }
    const nl = normPath(loc);
    const nn = normName(name);
    let score = 0;
    if (nl && gd) {
      if (nl === gd) score += 130;
      else if (gd.startsWith(nl + '\\')) score += 95;      // 注册表指向父目录
      else if (nl.startsWith(gd + '\\')) score += 85;      // 游戏目录内有卸载器
      else score -= 45;
    } else if (!nl) score -= 20;
    const nameHit = names.some(x => nn === x || (x.length >= 4 && (nn.includes(x) || x.includes(nn))));
    if (nameHit) score += names.some(x => nn === x) ? 90 : 55;
    if (score < 70) continue;
    const un = String(r.UninstallString || '').trim();
    const quiet = String(r.QuietUninstallString || '').trim();
    const use = validUninstallString(un) ? un : (validUninstallString(quiet) ? quiet : '');
    if (!use) continue;
    scored.push({ score, displayName: name, version: String(r.DisplayVersion || ''), publisher: String(r.Publisher || ''), installLocation: loc, uninstallString: use });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored[0] || null;
}
function isSafeDeleteDir(dir) {
  const p = path.resolve(String(dir || ''));
  const root = path.parse(p).root;
  if (!dir || p.length < 10 || p.toLowerCase() === root.toLowerCase()) return false;
  // 不允许删除磁盘根、Program Files / Windows / Users 根及其一级目录、用户主目录
  const lp = p.toLowerCase().replace(/\\+$/, '');
  if (lp === path.parse(p).root.toLowerCase().replace(/\\+$/, '')) return false;
  const forbidden = [process.env.WINDIR || 'C:\\Windows', process.env.ProgramFiles || 'C:\\Program Files', process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)', process.env.ProgramData || 'C:\\ProgramData', process.env.USERPROFILE || ''];
  for (const f of forbidden) {
    if (!f) continue;
    const ff = path.resolve(f).toLowerCase().replace(/\\+$/, '');
    if (lp === ff || lp === path.dirname(ff)) return false;
    if (lp.startsWith(ff + '\\')) {
      const rel = lp.slice(ff.length + 1);
      if (!rel.includes('\\')) return false; // 不允许删除 Program Files/Users 下的一级目录
    }
  }
  if (/(?:^|\\)(windowsapps|modifiablewindowsapps)(?:\\|$)/i.test(lp)) return false;
  return true;
}
async function uninstallPreflight(game, opts) {
  opts = opts || {};
  const state = opts.state || (() => { try { return PROG.scanSteamState(); } catch { return null; } })();
  const gameDir = game && game.gameDir ? game.gameDir : '';
  const directoryExists = isDirSafe(gameDir);
  const running = await isProcessRunning(opts.watch || []);
  const base = {
    ok: true, gameId: game && game.id || '', name: game && (game.name || game.short) || '', gameDir, runningProcess: running || '', canDeleteDirectory: directoryExists && isSafeDeleteDir(gameDir),
  };
  if (!directoryExists) {
    return { ...base, method: 'none', methodLabel: '未找到安装目录', canUninstall: false, description: '没有定位到游戏安装目录，可能已经被卸载或目录已移动。可以只从游戏库移除。' };
  }
  let mf = null; try { mf = PROG.manifestForGame(game, state); } catch {}
  let steamAppId = String((mf && mf.appid) || game.steamAppId || '');
  if (steamAppId) {
    return {
      ...base, method: 'steam', methodLabel: 'Steam 官方卸载', canUninstall: true, appid: steamAppId,
      description: '将打开 Steam 官方卸载确认窗口，确认后由 Steam 删除游戏文件。XI MOD 不会删除存档备份和 Mod 备份。',
    };
  }
  let reg = null; try { reg = await findRegistryUninstall(game); } catch {}
  if (reg) {
    return {
      ...base, method: 'registry', methodLabel: '系统官方卸载程序', canUninstall: true,
      uninstaller: reg.uninstallString, registryName: reg.displayName, publisher: reg.publisher, version: reg.version,
      description: '将启动系统登记的官方卸载程序：' + (uninstallerExe(reg.uninstallString) || reg.displayName) + '。请按卸载向导完成，存档备份不会被 XI MOD 删除。',
    };
  }
  if (base.canDeleteDirectory) {
    return {
      ...base, method: 'directory', methodLabel: '删除游戏目录', canUninstall: true, destructive: true,
      description: '没有找到 Steam 或系统登记的卸载程序。继续将直接删除整个游戏目录（不可恢复），XI MOD 的存档备份不会被删除。',
    };
  }
  return { ...base, method: 'none', methodLabel: '未找到卸载方式', canUninstall: false, description: '没有找到官方卸载程序，且该目录受系统保护，不能直接删除。可以只从游戏库移除。' };
}
async function executeUninstall(game, opts) {
  opts = opts || {};
  if (!game) throw new Error('游戏不存在');
  if (opts.watch && opts.watch.length) {
    const running = await isProcessRunning(opts.watch);
    if (running) return { ok: false, code: 'GAME_RUNNING', error: `游戏正在运行（${running}），请先退出游戏再卸载` };
  }
  const plan = await uninstallPreflight(game, { state: opts.state, watch: opts.watch });
  if (!plan.canUninstall) return { ok: false, code: 'NO_UNINSTALLER', error: plan.description };
  if (opts.method && opts.method !== plan.method) {
    if (!(plan.method === 'directory' && opts.method === 'directory')) return { ok: false, code: 'METHOD_MISMATCH', error: '卸载方式已变化，请重新打开卸载确认窗口', plan };
  }
  if (opts.dryRun) return { ok: true, dryRun: true, method: plan.method, plan };
  if (plan.method === 'steam') {
    const uri = 'steam://uninstall/' + encodeURIComponent(plan.appid);
    const child = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', `start "" "${uri}"`], { detached: true, stdio: 'ignore', windowsHide: true });
    await new Promise(resolve => { let done = false; const f = () => { if (!done) { done = true; resolve(); } }; child.once('error', f); child.once('spawn', f); setTimeout(f, 1500); });
    child.unref();
    return { ok: true, method: 'steam', appid: plan.appid, message: '已打开 Steam 卸载确认窗口，请在 Steam 中确认卸载；卸载完成后回到 XI MOD 刷新即可。' };
  }
  if (plan.method === 'registry') {
    const cmd = `start "" ${plan.uninstaller}`;
    const child = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', cmd], { detached: true, stdio: 'ignore', windowsHide: false, windowsVerbatimArguments: true });
    const err = await new Promise(resolve => { let done = false; const f = e => { if (!done) { done = true; resolve(e || null); } }; child.once('error', f); child.once('spawn', () => f(null)); setTimeout(() => f(null), 1500); });
    if (err) return { ok: false, code: 'SPAWN_FAILED', error: '启动卸载程序失败：' + (err.message || String(err)) };
    child.unref();
    return { ok: true, method: 'registry', uninstaller: plan.uninstaller, message: '已启动官方卸载程序，请按提示完成卸载。' };
  }
  if (plan.method === 'directory') {
    if (!isSafeDeleteDir(game.gameDir)) return { ok: false, code: 'UNSAFE_DIR', error: '该目录受系统保护，不能直接删除' };
    try {
      await fs.promises.rm(path.resolve(game.gameDir), { recursive: true, force: true, maxRetries: 3, retryDelay: 300 });
      return { ok: true, method: 'directory', message: '已删除游戏目录，存档备份仍保留在 XI MOD 中。' };
    } catch (e) {
      return { ok: false, code: 'DELETE_FAILED', error: '删除游戏目录失败：' + (e && e.message || e) };
    }
  }
  return { ok: false, code: 'UNKNOWN_METHOD', error: '不支持的卸载方式' };
}

module.exports = {
  playtimeForGame, trackLaunch, syncPlaytime, clearPlaytimeCaches, startAutoTracking,
  playtimeForGameRaw: playtimeForGame,
  launchWatchForGame, bodyWatchForGame, isProcessRunning,
  uninstallPreflight, executeUninstall, isSafeDeleteDir, findRegistryUninstall,
  readSteamLocalPlaytime, scanSavePlaytime, parseSavePlaytimeText, _parseVdf: parseVdf,
  _pollOnce: pollOnce, _loadLedger: loadLedger, _saveLedger: saveLedger, _resetLedgerCache: () => { ledgerCache = null; },
};