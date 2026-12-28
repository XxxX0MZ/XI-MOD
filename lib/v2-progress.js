'use strict';
/* 本机 Steam 同步 + 游戏进度 / 成就模型（不伪造任何 Steam 数据） */
const fs = require('fs');
const path = require('path');
const os = require('os');
const dns = require('dns');
const { execFileSync } = require('child_process');
try { if (typeof dns.setDefaultResultOrder === 'function') dns.setDefaultResultOrder('ipv4first'); } catch {}

function readText(f) { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } }
function existsDir(p) { try { return !!p && fs.existsSync(p) && fs.statSync(p).isDirectory(); } catch { return false; } }
function safeNum(v) { const n = Number(v); return Number.isFinite(n) ? n : 0; }

function registrySteamPath() {
  try {
    const out = execFileSync('reg.exe', ['query', 'HKCU\\Software\\Valve\\Steam', '/v', 'SteamPath'], { encoding: 'utf8', timeout: 3000, windowsHide: true });
    const m = out.match(/SteamPath\s+REG_SZ\s+(.+)/i);
    if (m) return m[1].trim().replace(/\//g, '\\');
  } catch {}
  return '';
}
function steamRoots() {
  const cands = [registrySteamPath(), 'C:\\Program Files (x86)\\Steam', 'C:\\Program Files\\Steam', 'D:\\Steam', 'E:\\Steam', 'F:\\Steam', 'G:\\Steam', path.join(os.homedir(), 'Steam')];
  const uniq = [];
  cands.forEach(p => { if (p && existsDir(p) && !uniq.includes(path.resolve(p))) uniq.push(path.resolve(p)); });
  return uniq;
}
function parseAcf(text) {
  const get = key => { const m = text.match(new RegExp('"' + key + '"\\s+"([^"]*)"', 'i')); return m ? m[1] : ''; };
  return {
    appid: get('appid'), name: get('name'), installdir: get('installdir'), stateFlags: safeNum(get('StateFlags')),
    lastPlayed: safeNum(get('LastPlayed')) * 1000, sizeOnDisk: safeNum(get('SizeOnDisk')), lastUpdated: safeNum(get('LastUpdated')) * 1000,
  };
}
let steamCache = { at: 0, data: null };
function scanSteamState(force) {
  if (!force && steamCache.data && Date.now() - steamCache.at < 15000) return steamCache.data;
  const roots = steamRoots();
  const manifests = {};
  const accounts = [];
  const seenApps = new Set();
  for (const root of roots) {
    const vdf = readText(path.join(root, 'steamapps', 'libraryfolders.vdf'));
    const libs = [];
    let m; const re = /"path"\s+"([^"]+)"/g;
    while ((m = re.exec(vdf))) libs.push(path.resolve(m[1].replace(/\\\\/g, '\\')));
    libs.push(root);
    for (const lib of libs) {
      const sa = path.join(lib, 'steamapps');
      let files = []; try { files = fs.readdirSync(sa).filter(f => /^appmanifest_\d+\.acf$/i.test(f)); } catch {}
      for (const f of files) {
        const info = parseAcf(readText(path.join(sa, f)));
        if (!info.appid || seenApps.has(info.appid)) continue;
        seenApps.add(info.appid);
        info.steamAppsDir = sa;
        info.gameDir = path.join(sa, 'common', info.installdir || '');
        info.installed = info.stateFlags === 0 || (info.stateFlags & 4) === 4;
        manifests[info.appid] = info;
      }
    }
    const ud = path.join(root, 'userdata');
    try { fs.readdirSync(ud).forEach(x => { if (/^\d+$/.test(x) && x !== '0' && accounts.length < 4) accounts.push({ accountId: x, steamId64: (BigInt('76561197960265728') + BigInt(x)).toString(), root }); }); } catch {}
  }
  const data = { ok: true, scannedAt: new Date().toISOString(), roots, accounts, manifests };
  steamCache = { at: Date.now(), data };
  return data;
}
function manifestForGame(game, state) {
  if (!game) return null;
  const st = state || scanSteamState();
  const apps = Object.values(st.manifests);
  if (game.steamAppId) { const hit = st.manifests[String(game.steamAppId)]; if (hit) return hit; }
  const names = [game.name, game.short].filter(Boolean).map(x => String(x).toLowerCase());
  const gd = String(game.gameDir || '').toLowerCase();
  return apps.find(a => {
    const n = String(a.name || '').toLowerCase();
    if (n && names.some(x => n === x || n.includes(x) || x.includes(n))) return true;
    if (gd && a.gameDir && gd.startsWith(String(a.gameDir).toLowerCase())) return true;
    return false;
  }) || null;
}

/* -------- 进度任务：只用本机真实检测结果，不伪造 Steam 成就 -------- */
function buildTasks(g, modsData, prereqs, saves) {
  const modLevel = g.modSupport && g.modSupport.level || 'full';
  const moddable = modLevel !== 'none';
  const tasks = [];
  tasks.push({ id: 'install', label: '已安装到本机', desc: g.installed ? '游戏目录已定位' : '尚未找到游戏目录', done: !!g.installed, weight: 25 });
  tasks.push({ id: 'launch', label: 'App 内可直接启动', desc: g.launchable ? (g.launchPath || '已定位启动文件') : '未定位启动文件，先完成精校或指定路径', done: !!g.launchable, weight: 20 });
  if (moddable) {
    tasks.push({ id: 'calibrate', label: '完成按需精校', desc: g.calibrated ? `精校置信度 ${g.confidence || 0}%` : '首次管理 Mod 时现场精校', done: !!g.calibrated, weight: 15 });
    tasks.push({ id: 'moddir', label: '发现 Mod 目录', desc: (g.modDirs && g.modDirs.length) ? g.modDirs.filter(Boolean).slice(0, 2).join(' · ') : '尚未发现 Mod 目录', done: !!(g.modDirs && g.modDirs.filter(Boolean).length), weight: 10 });
    const enabled = modsData && modsData.counts ? Number(modsData.counts.enabled || 0) : (modsData && Array.isArray(modsData.mods) ? modsData.mods.filter(m => m.enabled).length : 0);
    tasks.push({ id: 'mods', label: '已启用至少一个 Mod', desc: enabled ? `已启用 ${enabled} 个` : '还没有启用的 Mod', done: enabled > 0, weight: 15 });
  }
  if (moddable && prereqs && Array.isArray(prereqs.items) && prereqs.items.length) {
    const s = prereqs.summary || {};
    if (!s.hasBlocked && Number(s.checkedTotal || 0) > 0) {
      const ok = Number(s.checkedOk || 0), total = Number(s.checkedTotal || 0);
      tasks.push({ id: 'prereq', label: 'Mod 前置就绪', desc: `${ok} / ${total} 项已就绪`, done: ok === total, weight: 15 });
    }
  }
  if (saves) {
    const n = Array.isArray(saves.backups) ? saves.backups.length : 0;
    tasks.push({ id: 'save', label: '做过存档备份', desc: n ? `已有 ${n} 份备份` : '还没有备份，建议大改前备份一次', done: n > 0, weight: 10 });
  }
  if (!moddable && prereqs && Array.isArray(prereqs.items)) { /* 网游不因 Mod 任务被扣分 */ }
  const totalW = tasks.reduce((a, t) => a + t.weight, 0) || 1;
  const gotW = tasks.filter(t => t.done).reduce((a, t) => a + t.weight, 0);
  const percent = Math.round(gotW / totalW * 100);
  return { tasks: tasks.map(t => Object.assign({}, t, { weightPct: Math.round(t.weight / totalW * 100) })), percent, done: tasks.filter(t => t.done).length, total: tasks.length };
}
function levelFor(percent) {
  if (percent >= 100) return { label: '完全就绪', tier: 'S' };
  if (percent >= 75) return { label: '随时开玩', tier: 'A' };
  if (percent >= 50) return { label: '基础就绪', tier: 'B' };
  if (percent >= 25) return { label: '刚起步', tier: 'C' };
  return { label: '未开始', tier: 'D' };
}

/* -------- Steam 官方成就（需要用户自备 Web API Key + SteamID64；失败时如实返回原因） -------- */
async function fetchSteamAchievements(appId, steamId, apiKey) {
  if (!appId) return { ok: false, error: '该游戏没有 Steam AppID（或不是 Steam 游戏）' };
  if (!steamId || !apiKey) return { ok: false, needsKey: true, error: '未配置 Steam Web API Key / SteamID64' };
  const url = `https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v0001/?appid=${encodeURIComponent(appId)}&key=${encodeURIComponent(apiKey)}&steamid=${encodeURIComponent(steamId)}&l=schinese`;
  try {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 12000);
    let res; try { res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'VI-MOD/2.1' } }); } finally { clearTimeout(timer); }
    if (!res.ok) return { ok: false, error: 'Steam Web API HTTP ' + res.status };
    const j = await res.json();
    const st = j && j.playerstats;
    if (!st || !Array.isArray(st.achievements)) return { ok: false, error: (st && st.error) || 'Steam 未返回成就数据（可能未公开或没有成就）' };
    const list = st.achievements.map(a => ({ apiname: a.apiname, achieved: !!a.achieved, unlocktime: a.unlocktime ? a.unlocktime * 1000 : 0 }));
    const unlocked = list.filter(a => a.achieved).length;
    return { ok: true, gameName: st.gameName || '', total: list.length, unlocked, percent: list.length ? Math.round(unlocked / list.length * 100) : 0, achievements: list };
  } catch (e) { return { ok: false, error: 'Steam Web API 连接失败：' + (e && e.message || e) }; }
}

module.exports = { scanSteamState, manifestForGame, buildTasks, levelFor, fetchSteamAchievements, steamRoots };