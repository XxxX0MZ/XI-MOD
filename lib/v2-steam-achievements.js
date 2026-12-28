'use strict';
/* Steam 全球成就与稀有度（公开接口，无需 Key） + 成就名称/描述（可选 Web API Key） */
const fs = require('fs');
const path = require('path');
const S = require('./store');
const CACHE_FILE = path.join(S.dirs.data, 'v2', 'steam-achievements-cache.json');
const UA = 'XI-MOD/2.3';
const inflight = new Map();
function readCache() { try { return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch { return {}; } }
function writeCache(doc) { try { fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true }); fs.writeFileSync(CACHE_FILE, JSON.stringify(doc), 'utf8'); } catch {} }
function rarityTier(p) { p = Number(p) || 0; if (p <= 1) return { key: 'mythic', label: '极稀有', color: '#ff5c8a' }; if (p <= 5) return { key: 'legendary', label: '稀有', color: '#ffb347' }; if (p <= 15) return { key: 'epic', label: '罕见', color: '#c58bff' }; if (p <= 30) return { key: 'rare', label: '少见', color: '#5fb3ff' }; return { key: 'common', label: '常见', color: '#8fd98f' }; }
async function fetchJson(url, timeout) {
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeout || 12000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': UA, 'Accept': 'application/json' } });
    if (!r.ok) throw new Error('Steam HTTP ' + r.status);
    const t = await r.text(); try { return JSON.parse(t); } catch { throw new Error('Steam 返回非 JSON'); }
  } catch (e) { if (e && e.name === 'AbortError') throw new Error('请求 Steam 超时'); throw e; }
  finally { clearTimeout(timer); }
}
async function globalAchievements(appid, opts = {}) {
  const id = String(appid || ''); if (!id) return { ok: false, error: '缺少 Steam AppID' };
  const cache = readCache(); const key = 'g:' + id; const hit = cache[key];
  const maxAge = 24 * 3600 * 1000;
  if (!opts.force && hit && hit.data && Date.now() - hit.at < maxAge) return hit.data;
  if (!opts.force && hit && hit.data && !hit.data.ok && hit.at && Date.now() - hit.at < 10 * 60 * 1000) return hit.data;
  if (inflight.has('g:' + id)) return inflight.get('g:' + id);
  const p = (async () => {
    try {
      const j = await fetchJson(`https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=${encodeURIComponent(id)}&format=json`, 8000);
      const arr = (j && j.achievementpercentages && j.achievementpercentages.achievements) || [];
      const list = arr.map(a => ({ name: String(a.name || ''), percent: Math.round((Number(a.percent) || 0) * 100) / 100 })).filter(a => a.name).sort((a, b) => a.percent - b.percent);
      if (!list.length) { const r = { ok: false, appid: id, error: 'Steam 未返回该游戏的全球成就数据' }; const doc = readCache(); doc[key] = { at: Date.now(), data: r }; writeCache(doc); return r; }
      const tiers = { mythic: 0, legendary: 0, epic: 0, rare: 0, common: 0 };
      list.forEach(a => { a.tier = rarityTier(a.percent).key; a.tierLabel = rarityTier(a.percent).label; a.color = rarityTier(a.percent).color; tiers[a.tier]++; });
      const avg = Math.round(list.reduce((s, a) => s + a.percent, 0) / list.length * 100) / 100;
      const data = { ok: true, appid: id, total: list.length, rarest: list[0], mostCommon: list[list.length - 1], average: avg, tiers, global: list, fetchedAt: new Date().toISOString() };
      const doc = readCache(); doc[key] = { at: Date.now(), data }; writeCache(doc);
      return data;
    } catch (e) {
      if (hit && hit.data && hit.data.ok) return Object.assign({}, hit.data, { cached: true, error: e.message });
      const r = { ok: false, appid: id, error: e.message || String(e) };
      try { const doc = readCache(); doc[key] = { at: Date.now(), data: r }; writeCache(doc); } catch {}
      return r;
    } finally { inflight.delete('g:' + id); }
  })();
  inflight.set('g:' + id, p);
  return p;
}
async function schema(appid, apiKey, opts = {}) {
  if (!apiKey) return { ok: false, needsKey: true, error: '配置 Steam Web API Key 后可显示成就中文名称/描述/图标' };
  const id = String(appid || ''); const cache = readCache(); const key = 's:' + id + ':' + apiKey.slice(-4); const hit = cache[key];
  if (!opts.force && hit && hit.data && hit.data.ok && Date.now() - hit.at < 7 * 24 * 3600 * 1000) return hit.data;
  if (inflight.has('s:' + id)) return inflight.get('s:' + id);
  const p = (async () => {
    try {
      const j = await fetchJson(`https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/?key=${encodeURIComponent(apiKey)}&appid=${encodeURIComponent(id)}&l=schinese`, 12000);
      const arr = (j && j.game && j.game.availableGameStats && j.game.availableGameStats.achievements) || [];
      const map = {}; arr.forEach(a => { map[a.name] = { displayName: a.displayName || a.name, description: a.description || '', icon: a.icon || '', icongray: a.icongray || '', hidden: !!a.hidden }; });
      const data = { ok: true, appid: id, count: arr.length, map };
      const doc = readCache(); doc[key] = { at: Date.now(), data }; writeCache(doc);
      return data;
    } catch (e) { return { ok: false, error: e.message || String(e) }; }
    finally { inflight.delete('s:' + id); }
  })();
  inflight.set('s:' + id, p);
  return p;
}
async function gameAchievements(appid, opts = {}) {
  const g = await globalAchievements(appid, opts);
  if (!g.ok) return g;
  let sch = null;
  if (opts.apiKey) sch = await schema(appid, opts.apiKey, opts);
  const map = (sch && sch.ok && sch.map) || {};
  const global = g.global.map(a => {
    const meta = map[a.name] || {};
    return Object.assign({}, a, { displayName: meta.displayName || a.name, description: meta.description || '', icon: meta.icon || '', hidden: !!meta.hidden });
  });
  return Object.assign({}, g, { global, schemaReady: !!(sch && sch.ok), schemaError: sch && sch.error || '' });
}
async function summaryForGame(appid) {
  const g = await globalAchievements(appid);
  if (!g.ok) return { ok: false, appid: String(appid || ''), error: g.error || '' };
  return { ok: true, appid: g.appid, total: g.total, rarest: g.rarest, mostCommon: g.mostCommon, average: g.average, tiers: g.tiers };
}
module.exports = { globalAchievements, schema, gameAchievements, summaryForGame, rarityTier, _cacheFile: CACHE_FILE };