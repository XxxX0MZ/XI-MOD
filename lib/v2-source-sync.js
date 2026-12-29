'use strict';
/*
 * XI MOD 2.3 · 全站 Mod 目录同步引擎
 * - 统一接入 Nexus / Modrinth / Thunderstore / GameBanana / GitHub / CurseForge / ModDB / mod.io / Steam 工坊
 * - 每个库内游戏按来源解析目标，分页同步全部可公开获取的条目；本地分块缓存，可断点续传
 * - 新游戏加入游戏库时自动排队同步；需要 Key 的来源在未配置时如实标为 needs_key
 * - 仅同步公开目录元数据，不伪造条目，不绕过站点鉴权
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const S = require('./store');
const NEXUS = require('./v2-nexus');
const G6M = require('./v2-gta6mod');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(S.dirs.data, 'v2', 'mod-sync');
const ITEMS_DIR = path.join(DATA_DIR, 'items');
const CACHE_DIR = path.join(DATA_DIR, 'cache');
const STATE_FILE = path.join(DATA_DIR, 'state.json');
const HOT_DIR = path.join(DATA_DIR, 'hot');
const HOT_INDEX = path.join(HOT_DIR, 'index.json');
const COUNTS_FILE = path.join(DATA_DIR, 'counts.json');
const OFFLINE_DIR = path.join(DATA_DIR, 'offline');
const HOT_PER_GAME = 360;
const GB_SEED = path.join(ROOT, 'catalog', 'gamebanana-games.seed.json');
const GB_CACHE = path.join(CACHE_DIR, 'gamebanana-games.json');
const TS_CACHE = path.join(CACHE_DIR, 'thunderstore-communities.json');
[DATA_DIR, ITEMS_DIR, CACHE_DIR, HOT_DIR, OFFLINE_DIR].forEach(d => { try { fs.mkdirSync(d, { recursive: true }); } catch {} });

const UA = 'XI-MOD/2.3 (+local mod manager; public catalog sync)';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const now = () => new Date().toISOString();
function norm(s) { return String(s || '').toLowerCase().replace(/&[a-z0-9#]+;/gi, ' ').replace(/\b(the|edition|remastered|remake|legendary|definitive|special|complete|game|mods?|modding)\b/g, ' ').replace(/[^a-z0-9\u4e00-\u9fa5]+/g, ''); }
function matchTokens(s) { return String(s || '').toLowerCase().replace(/[™®©]/g, ' ').replace(/&/g, ' and ').replace(/[^a-z0-9\u4e00-\u9fa5]+/g, ' ').split(/\s+/).filter(Boolean).filter(w => !['the', 'edition', 'remastered', 'remake', 'legendary', 'definitive', 'special', 'complete', 'game', 'mods', 'modding', 'hd'].includes(w)); }
function titleMatchScore(nameA, nameB) {
  const a = matchTokens(nameA), b = matchTokens(nameB);
  if (!a.length || !b.length) return 0;
  const sa = a.join(' '), sb = b.join(' ');
  if (sa === sb) return 1;
  const short = a.length <= b.length ? sa : sb; const long = a.length <= b.length ? sb : sa;
  if ((' ' + long + ' ').includes(' ' + short + ' ')) return (short.length / long.length) * 0.95;
  return 0;
}
function slugify(s) { return String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
function safeId(s) { return String(s || '').replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 100) || 'game'; }
function readJson(f, fb) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } }
function writeJson(f, o) { try { fs.mkdirSync(path.dirname(f), { recursive: true }); const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(o), 'utf8'); fs.renameSync(tmp, f); } catch {} }
function isoFromUnix(v) { const n = Number(v); return Number.isFinite(n) && n > 100000000 ? new Date(n * 1000).toISOString() : ''; }
function decodeEnt(s) { return String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) : s; }

async function httpReq(url, opts = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout || 18000);
  try {
    const headers = Object.assign({ 'User-Agent': UA, 'Accept': opts.accept || 'application/json, text/plain, */*' }, opts.headers || {});
    const r = await fetch(url, { method: opts.method || 'GET', headers, body: opts.body, signal: ctrl.signal, redirect: 'follow' });
    const text = await r.text();
    if (!r.ok) { const e = new Error('HTTP ' + r.status + (r.status === 403 ? '（站点拒绝访问/人机验证）' : r.status === 401 ? '（需要鉴权/Key）' : '')); e.httpStatus = r.status; throw e; }
    let json = null; try { json = JSON.parse(text); } catch {}
    return { text, json, status: r.status };
  } catch (e) {
    if (e && e.name === 'TimeoutError') { const err = new Error('请求超时'); err.timeout = true; throw err; }
    if (e && e.name === 'AbortError') { const err = new Error('请求超时'); err.timeout = true; throw err; }
    throw e;
  } finally { clearTimeout(timer); }
}
async function httpJson(url, opts = {}) { const r = await httpReq(url, opts); if (r.json == null) throw new Error('站点返回了非 JSON 内容'); return r.json; }

/* ------------------------------------------------------------------ */
/* 来源登记                                                              */
/* ------------------------------------------------------------------ */
const SOURCE_DEFS = [
  { key: 'nexus', label: 'Nexus Mods', access: '官方 GraphQL 公开目录 · 匿名全量分页', public: true },
  { key: 'modrinth', label: 'Modrinth', access: '官方 v2 搜索 API · 公开全量分页', public: true },
  { key: 'thunderstore', label: 'Thunderstore', access: '社区包列表 API · 公开全量', public: true },
  { key: 'gamebanana', label: 'GameBanana', access: 'apiv11 游戏列表子版块 · 公开全量分页', public: true },
  { key: 'gta6mod', label: 'GTA6MOD 中文社区', access: 'gta6mod.cc 公开目录 API · 中文社区全量', public: true },
  { key: 'github', label: 'GitHub', access: '公开仓库检索（匿名受速率限制）', public: true },
  { key: 'curse', label: 'CurseForge', access: '官方 API · 需要个人 API Key', public: false, keyField: 'curseApiKey' },
  { key: 'moddb', label: 'ModDB', access: '网页列表（可能被 Cloudflare 拦截）', public: true },
  { key: 'modio', label: 'mod.io', access: '官方 API · 需要 API Key', public: false, keyField: 'modioApiKey' },
  { key: 'steam', label: 'Steam 创意工坊', access: 'Steam 官方 Web API · 需免费 Web API Key；未开启工坊的游戏自动跳过', public: false, keyField: 'steamWebApiKey' },
];
const SYNC_ORDER = SOURCE_DEFS.map(s => s.key);

/* ------------------------------------------------------------------ */
/* 上下文（由 v2.js 注入，避免循环依赖）                                  */
/* ------------------------------------------------------------------ */
let CTX = { getGames: () => [], getSettings: () => ({}), getSteamConfig: () => ({}) };
function configure(ctx) { CTX = Object.assign(CTX, ctx || {}); }
function settings() { try { return CTX.getSettings() || {}; } catch { return {}; } }
function steamCfg() { try { return CTX.getSteamConfig() || {}; } catch { return {}; } }
function steamApiKey() { const s = settings(); return String(s.steamWebApiKey || steamCfg().apiKey || '').trim(); }

/* ------------------------------------------------------------------ */
/* 状态与缓存                                                            */
/* ------------------------------------------------------------------ */
let state = loadState();
function loadState() {
  const st = readJson(STATE_FILE, null);
  if (st && st.jobs && typeof st.jobs === 'object') {
    st.queue = Array.isArray(st.queue) ? st.queue : []; st.rev = Number(st.rev) || 1;
    st.pausedSources = st.pausedSources && typeof st.pausedSources === 'object' ? st.pausedSources : {};
    st.rateLimits = st.rateLimits && typeof st.rateLimits === 'object' ? st.rateLimits : {};
    st.concurrency = st.concurrency && typeof st.concurrency === 'object' ? st.concurrency : {};
    st.sourceStats = st.sourceStats && typeof st.sourceStats === 'object' ? st.sourceStats : {};
    return st;
  }
  return { version: 2, rev: 1, jobs: {}, queue: [], active: null, pausedSources: {}, rateLimits: {}, concurrency: {}, sourceStats: {}, createdAt: now() };
}
function saveState() { try { writeJson(STATE_FILE, state); } catch {} }
function jobKey(gameId, source) { return safeId(gameId) + '::' + source; }
function getJob(gameId, source) { return state.jobs[jobKey(gameId, source)] || null; }
function newJob(gameId, source) {
  return { gameId, source, status: 'idle', matchedId: '', matchedName: '', note: '', totalAvailable: 0, count: 0, nextOffset: 0, pageSize: 0, chunks: [], error: '', startedAt: '', finishedAt: '', updatedAt: now(), durationMs: 0 };
}
function chunkDir(gameId, source) { return path.join(ITEMS_DIR, safeId(gameId), source); }
function clearChunks(gameId, source) {
  const dir = chunkDir(gameId, source);
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  for (const k of Array.from(chunkCache.keys())) if (String(k).startsWith(safeId(gameId) + '/' + source + '/') || String(k).includes('/' + source + '/')) chunkCache.delete(k);
}
function appendChunk(job, offset, items) {
  const dir = chunkDir(job.gameId, job.source); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, String(offset).padStart(10, '0') + '.json.gz');
  try { fs.writeFileSync(file, zlib.gzipSync(Buffer.from(JSON.stringify(items), 'utf8'), { level: 6 })); } catch { return; }
  job.chunks.push(path.relative(ITEMS_DIR, file).replace(/\\/g, '/'));
  job.count += items.length; state.rev++;
  syncCacheDirty = true;
}

let chunkCache = new Map();
let itemCache = { rev: -1, items: [] };
let syncCacheDirty = true;
function readChunk(rel) {
  let abs = path.join(ITEMS_DIR, ...String(rel).split('/'));
  let buf = null;
  try {
    if (fs.existsSync(abs)) buf = fs.readFileSync(abs);
    else if (fs.existsSync(abs + '.gz')) buf = zlib.gunzipSync(fs.readFileSync(abs + '.gz'));
  } catch { return []; }
  if (!buf) return [];
  try {
    if (abs.endsWith('.gz') || (buf.length > 2 && buf[0] === 0x1f && buf[1] === 0x8b)) buf = zlib.gunzipSync(buf);
    const arr = JSON.parse(buf.toString('utf8'));
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}
function loadSyncItems() {
  if (!syncCacheDirty && itemCache.rev === state.rev) return itemCache.items;
  const byId = new Map();
  for (const job of Object.values(state.jobs)) {
    if (!job || !Array.isArray(job.chunks) || !job.chunks.length) continue;
    for (const rel of job.chunks) {
      for (const it of readChunk(rel)) { if (it && it.id) byId.set(it.id, it); }
    }
  }
  const items = Array.from(byId.values());
  itemCache = { rev: state.rev, items };
  syncCacheDirty = false;
  return items;
}
// 2.3.2 流式遍历某款游戏的同步条目：逐块解压、用完即弃，不把 10 万级条目常驻内存
function forEachGameItem(gameId, fn) {
  const jobs = Object.values(state.jobs);
  for (const job of jobs) {
    if (!job || job.gameId !== gameId || !Array.isArray(job.chunks)) continue;
    for (const rel of job.chunks) {
      const arr = readChunk(rel);
      for (const it of arr) { if (it && it.id) fn(it); }
    }
  }
}
// 按 id 精确查找冷/热同步条目：详情页不能只查热索引，否则同步进来的非热门 Mod 点开会 404
function findAnyItem(id) {
  if (!id) return null;
  for (const job of Object.values(state.jobs)) {
    if (!job || !Array.isArray(job.chunks)) continue;
    for (const rel of job.chunks) {
      const arr = readChunk(rel);
      for (const it of arr) { if (it && it.id === id) return it; }
    }
  }
  return null;
}
let gameFullCache = new Map();
function loadGameFullItems(gameId) {
  const hit = gameFullCache.get(gameId);
  if (hit && hit.rev === state.rev) { gameFullCache.delete(gameId); gameFullCache.set(gameId, hit); return hit.items; }
  const byId = new Map();
  for (const job of Object.values(state.jobs)) {
    if (!job || job.gameId !== gameId || !Array.isArray(job.chunks)) continue;
    for (const rel of job.chunks) {
      let arr = chunkCache.get(rel);
      if (!arr) { arr = readChunk(rel); if (chunkCache.size < 40) chunkCache.set(rel, arr); }
      for (const it of arr) { if (it && it.id) byId.set(it.id, it); }
    }
  }
  const items = Array.from(byId.values());
  gameFullCache.set(gameId, { rev: state.rev, items });
  while (gameFullCache.size > 1) { const k = gameFullCache.keys().next().value; if (k === gameId) break; gameFullCache.delete(k); }
  return items;
}
function hotScore(it) { return (Number(it.downloads) || 0) + (Number(it.stars) || 0) * 30; }
function hotPath(gameId) { return path.join(HOT_DIR, safeId(gameId) + '.json'); }
function hotBuildBlocked() { return (pumping || state.active || (state.queue && state.queue.length > 0)) && !!readJson(HOT_INDEX, null); }
function ensureHotIndex(force) {
  const idx = force ? null : readJson(HOT_INDEX, null);
  if (idx && idx.rev === state.rev && idx.perGame === HOT_PER_GAME) {
    let ok = true;
    for (const g of Object.keys(idx.games || {})) if (!fs.existsSync(hotPath(g))) { ok = false; break; }
    if (ok) return idx;
  }
  // 同步进行中且已有可用热索引时，先继续用上一版，避免边同步边重建拖慢界面
  if (!force && hotBuildBlocked()) { try { return JSON.parse(fs.readFileSync(HOT_INDEX, 'utf8')); } catch {} }
  // 2.3.2 低内存重建：按游戏逐个读取分块并立即释放，内存峰值从全库 32 万条降到单款游戏
  const relsByGame = new Map();
  for (const job of Object.values(state.jobs)) {
    if (!job || !Array.isArray(job.chunks) || !job.chunks.length) continue;
    const g = job.gameId || 'gta6';
    if (!relsByGame.has(g)) relsByGame.set(g, []);
    for (const rel of job.chunks) relsByGame.get(g).push(rel);
  }
  // 2.3.2 低内存重建：按游戏逐块扫描，只保留 id 集合与 Top-N 最小堆，不再把单款游戏 12 万条完整对象同时驻留
  const games = {}; const counts = {}; const stamp = now(); let totalAll = 0;
  for (const [g, rels] of relsByGame.entries()) {
    const seen = new Set();
    const heap = []; // 小顶堆：堆顶是当前 Top-N 中最差的一条
    const worse = (a, b) => a.score < b.score || (a.score === b.score && String(a.it.updatedAt || '').localeCompare(String(b.it.updatedAt || '')) < 0);
    const heapPush = row => {
      if (heap.length < HOT_PER_GAME) {
        heap.push(row); let i = heap.length - 1;
        while (i > 0) { const p = (i - 1) >> 1; if (worse(heap[i], heap[p])) { const t = heap[i]; heap[i] = heap[p]; heap[p] = t; i = p; } else break; }
        return;
      }
      if (!worse(heap[0], row)) return;
      heap[0] = row; let i = 0; const n = heap.length;
      while (true) { const l = i * 2 + 1, r = l + 1; let w = i; if (l < n && worse(heap[l], heap[w])) w = l; if (r < n && worse(heap[r], heap[w])) w = r; if (w === i) break; const t = heap[i]; heap[i] = heap[w]; heap[w] = t; i = w; }
    };
    for (const rel of rels) {
      const arr = readChunk(rel);
      for (const it of arr) {
        if (!it || !it.id || seen.has(it.id)) continue;
        seen.add(it.id);
        heapPush({ it, score: hotScore(it) });
      }
    }
    const total = seen.size; counts[g] = total; totalAll += total;
    heap.sort((a, b) => b.score - a.score || String(b.it.updatedAt || '').localeCompare(String(a.it.updatedAt || '')));
    const picked = heap.slice(0, HOT_PER_GAME).map(x => x.it);
    try { writeJson(hotPath(g), { gameId: g, total, builtAt: stamp, items: picked }); } catch {}
    games[g] = { total, hot: picked.length };
  }
  const next = { rev: state.rev, perGame: HOT_PER_GAME, builtAt: stamp, total: totalAll, games };
  writeJson(HOT_INDEX, next); writeJson(COUNTS_FILE, { rev: state.rev, builtAt: stamp, total: totalAll, counts });
  return next;
}
let hotItemsCache = { key: '', items: [] };
function loadHotItems() {
  const idx = ensureHotIndex(false);
  const key = String(idx.rev) + '|' + (idx.builtAt || '');
  if (hotItemsCache.key === key) return hotItemsCache.items;
  const items = [];
  for (const g of Object.keys(idx.games || {})) {
    const doc = readJson(hotPath(g), null);
    if (doc && Array.isArray(doc.items)) { for (const it of doc.items) { it.gameId = it.gameId || g; items.push(it); } }
  }
  hotItemsCache = { key, items };
  return items;
}
function hotStats() { const idx = readJson(HOT_INDEX, { total: 0, games: {}, builtAt: '' }); return { totalCatalog: idx.total || 0, hot: Object.values(idx.games || {}).reduce((s, x) => s + (x.hot || 0), 0), games: Object.keys(idx.games || {}).length, builtAt: idx.builtAt || '', rev: idx.rev || 0, perGame: idx.perGame || HOT_PER_GAME }; }
function cachedGameCounts() {
  const c = readJson(COUNTS_FILE, null);
  if (c && c.counts) return c;
  const counts = {};
  for (const job of Object.values(state.jobs)) { if (job && job.gameId) counts[job.gameId] = (counts[job.gameId] || 0) + (job.offline ? 0 : Number(job.count) || 0); }
  return { counts, total: Object.values(counts).reduce((a, b) => a + b, 0), approx: true };
}
function invalidate() { syncCacheDirty = true; itemCache = { rev: -1, items: [] }; chunkCache.clear(); gameFullCache.clear(); hotItemsCache = { key: '', items: [] }; }

/* ---------- 2.3.1 缓存维护：统计 / 压缩去重 / 清理旧版本 ---------- */
function dirStats(dir) {
  let bytes = 0, files = 0, gz = 0, raw = 0;
  try { for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); const st = fs.statSync(p); if (st.isDirectory()) { const s = dirStats(p); bytes += s.bytes; files += s.files; gz += s.gz; raw += s.raw; } else { bytes += st.size; files++; if (f.endsWith('.gz')) gz++; else raw++; } } } catch {}
  return { bytes, files, gz, raw };
}
function maintenanceStats() {
  const items = dirStats(ITEMS_DIR); const cache = dirStats(CACHE_DIR); const hot = dirStats(HOT_DIR); const off = dirStats(OFFLINE_DIR);
  let referenced = 0;
  for (const job of Object.values(state.jobs)) referenced += Array.isArray(job.chunks) ? job.chunks.length : 0;
  const idx = readJson(HOT_INDEX, null);
  return { ok: true, items, cache, hot, offline: off, totalBytes: items.bytes + cache.bytes + hot.bytes + off.bytes, referencedChunks: referenced, unreferencedChunks: Math.max(0, items.files - referenced), hotIndex: idx ? { rev: idx.rev, builtAt: idx.builtAt, total: idx.total, hot: Object.values(idx.games || {}).reduce((s, x) => s + (x.hot || 0), 0) } : null, lastMaintenanceAt: state.lastMaintenanceAt || '', lastCompaction: state.lastCompaction || null };
}
function compactCache() {
  const t0 = Date.now(); const before = dirStats(ITEMS_DIR).bytes;
  let converted = 0, bytesSaved = 0, orphans = 0; const referenced = new Set();
  for (const job of Object.values(state.jobs)) {
    if (!job || !Array.isArray(job.chunks)) continue;
    const nextChunks = [];
    for (let rel of job.chunks) {
      let abs = path.join(ITEMS_DIR, ...String(rel).split('/'));
      if (rel.endsWith('.json') && fs.existsSync(abs)) {
        try {
          const raw = fs.readFileSync(abs); const gzName = rel + '.gz';
          const gzAbs = path.join(ITEMS_DIR, ...gzName.split('/'));
          const packed = zlib.gzipSync(raw, { level: 6 });
          if (packed.length < raw.length) { fs.writeFileSync(gzAbs, packed); fs.unlinkSync(abs); bytesSaved += raw.length - packed.length; rel = gzName; converted++; }
        } catch {}
      } else if (!fs.existsSync(abs) && fs.existsSync(abs + '.gz')) rel = rel + '.gz';
      if (fs.existsSync(path.join(ITEMS_DIR, ...rel.split('/')))) nextChunks.push(rel);
      chunkCache.delete(rel);
    }
    job.chunks = nextChunks; referenced.add(path.resolve(ITEMS_DIR) + path.sep);
  }
  // 清理没有被任何任务引用的孤立分块/临时文件
  const keep = new Set();
  for (const job of Object.values(state.jobs)) for (const rel of (job.chunks || [])) keep.add(path.normalize(path.join(ITEMS_DIR, ...rel.split('/'))));
  const walk = dir => { let out = []; try { for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); let st; try { st = fs.statSync(p); } catch { continue; } if (st.isDirectory()) out = out.concat(walk(p)); else out.push(p); } } catch {} return out; };
  for (const p of walk(ITEMS_DIR)) {
    if (!keep.has(path.normalize(p))) { try { fs.rmSync(p, { force: true }); orphans++; } catch {} }
  }
  // 清理空目录
  const prune = dir => { try { for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); if (fs.statSync(p).isDirectory()) { prune(p); if (fs.readdirSync(p).length === 0) fs.rmdirSync(p); } } } catch {} };
  prune(ITEMS_DIR);
  const after = dirStats(ITEMS_DIR).bytes;
  state.lastMaintenanceAt = now(); state.lastCompaction = { at: state.lastMaintenanceAt, converted, orphans, beforeBytes: before, afterBytes: after, durationMs: Date.now() - t0 };
  saveState(); invalidate();
  return { ok: true, converted, orphansRemoved: orphans, beforeBytes: before, afterBytes: after, savedBytes: Math.max(0, before - after), durationMs: Date.now() - t0 };
}

/* ---------- 2.3.1 离线目录包：导出 .jsonl.gz / 导入即用 ---------- */
function offlineList() {
  const out = [];
  try { for (const f of fs.readdirSync(OFFLINE_DIR)) { if (!/\.jsonl\.gz$/.test(f)) continue; const st = fs.statSync(path.join(OFFLINE_DIR, f)); out.push({ name: f, bytes: st.size, mtime: st.mtime.toISOString() }); } } catch {}
  return out.sort((a, b) => b.mtime.localeCompare(a.mtime));
}
function exportOfflinePackage() {
  // 2.3.2 流式导出：按分块读取 + 只保留 id 去重集合，避免把 32 万条完整对象同时留在内存
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const name = 'xi-mod-catalog-' + stamp + '.jsonl.gz'; const file = path.join(OFFLINE_DIR, name);
  try { fs.mkdirSync(OFFLINE_DIR, { recursive: true }); } catch {}
  const gz = zlib.createGzip({ level: 6 }); const out = fs.createWriteStream(file);
  const c = cachedGameCounts(); const estimate = c && !c.approx ? Number(c.total) || 0 : 0;
  return new Promise((resolve, reject) => {
    let failed = false; const fail = e => { if (failed) return; failed = true; try { out.destroy(); } catch {} reject(e); };
    out.on('error', fail); gz.on('error', fail);
    out.on('finish', () => { try { const bytes = fs.statSync(file).size; resolve({ ok: true, name, path: file, bytes, count: exported, createdAt: now() }); } catch (e) { reject(e); } });
    let exported = 0;
    gz.pipe(out);
    gz.write(JSON.stringify({ kind: 'xi-mod-offline-catalog', version: 1, createdAt: now(), count: estimate, app: 'XI MOD 2.3.2' }) + '\n');
    (async () => {
      try {
        const seen = new Set();
        for (const job of Object.values(state.jobs)) {
          if (!job || job.offline || !Array.isArray(job.chunks) || !job.chunks.length) continue;
          for (const rel of job.chunks) {
            const arr = readChunk(rel);
            for (const it of arr) {
              if (!it || !it.id || seen.has(it.id)) continue;
              seen.add(it.id); exported++;
              if (!gz.write(JSON.stringify(it) + '\n')) await new Promise(r => gz.once('drain', r));
            }
          }
        }
        gz.end();
      } catch (e) { fail(e); }
    })();
  });
}
async function importOfflinePackage(nameOrPath) {
  let file = String(nameOrPath || '').trim();
  if (!file) throw new Error('缺少离线目录包路径或文件名');
  if (!path.isAbsolute(file)) file = path.join(OFFLINE_DIR, path.basename(file));
  if (!fs.existsSync(file)) throw new Error('找不到离线目录包：' + file);
  // 2.3.2 流式导入：边解压边按游戏落盘到临时 JSONL，再分批 gzip 成分块，避免整包读入内存
  const tmpDir = path.join(DATA_DIR, '.tmp-import-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7));
  fs.mkdirSync(tmpDir, { recursive: true });
  const streams = new Map(); const gameInfo = new Map(); let header = null; let first = true; let total = 0;
  const closeStreams = async () => { for (const ws of streams.values()) { await new Promise(res => { try { if (ws.writableEnded) return res(); ws.end(() => res()); } catch { res(); } }); } };
  try {
    const rs = fs.createReadStream(file);
    const gunzip = zlib.createGunzip();
    let readErr = null;
    rs.on('error', e => { readErr = e; try { gunzip.destroy(e); } catch {} });
    gunzip.on('error', e => { if (!readErr) readErr = e; });
    const input = rs.pipe(gunzip);
    const rl = require('readline').createInterface({ input, crlfDelay: Infinity });
    let validHeader = false;
    try {
      for await (const line of rl) {
        if (!line.trim()) continue;
        if (first) {
          first = false;
          try { header = JSON.parse(line); } catch {}
          if (!header || header.kind !== 'xi-mod-offline-catalog') throw new Error('不是 XI MOD 离线目录包（缺少文件头）');
          validHeader = true; continue;
        }
        let it = null; try { it = JSON.parse(line); } catch { continue; }
        if (!it || !it.id) continue;
        const orig = String(it.gameId || 'gta6'); const g = safeId(orig);
        if (!gameInfo.has(g)) gameInfo.set(g, { gameId: orig, count: 0 });
        let ws = streams.get(g);
        if (!ws) { ws = fs.createWriteStream(path.join(tmpDir, g + '.jsonl'), { flags: 'a', encoding: 'utf8' }); streams.set(g, ws); }
        const payload = JSON.stringify(it) + '\n';
        if (!ws.write(payload)) await new Promise(r => ws.once('drain', r));
        gameInfo.get(g).count++;
      }
    } finally { try { rl.close(); } catch {} try { rs.destroy(); } catch {} try { gunzip.destroy(); } catch {} await closeStreams(); }
    if (readErr) throw new Error('离线目录包读取失败：' + (readErr.message || readErr));
    if (!validHeader) throw new Error('离线目录包为空');
    if (!gameInfo.size) throw new Error('离线目录包里没有可导入的条目');
    // 解析成功后再移除旧离线包数据，避免坏文件清掉已有导入
    for (const [key, job] of Object.entries(state.jobs)) if (job && job.source === 'offline') { try { fs.rmSync(chunkDir(job.gameId, 'offline'), { recursive: true, force: true }); } catch {} delete state.jobs[key]; }
    for (const [g, info] of gameInfo.entries()) {
      const job = newJob(info.gameId, 'offline'); job.status = 'done'; job.matchedId = 'offline'; job.matchedName = '离线目录包'; job.note = '从 ' + path.basename(nameOrPath) + ' 导入'; job.offline = true; job.totalAvailable = info.count; job.pageSize = 500;
      const dir = chunkDir(info.gameId, 'offline'); fs.mkdirSync(dir, { recursive: true });
      let slice = []; let off = 0;
      const flush = () => {
        if (!slice.length) return;
        const rel = path.join(safeId(info.gameId), 'offline', String(off).padStart(10, '0') + '.json.gz').replace(/\\/g, '/');
        const abs = path.join(ITEMS_DIR, ...rel.split('/')); fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, zlib.gzipSync(Buffer.from(JSON.stringify(slice), 'utf8'), { level: 6 }));
        job.chunks.push(rel); job.count += slice.length; total += slice.length; off += slice.length; slice = [];
      };
      const trl = require('readline').createInterface({ input: fs.createReadStream(path.join(tmpDir, g + '.jsonl'), { encoding: 'utf8' }), crlfDelay: Infinity });
      for await (const line of trl) {
        if (!line.trim()) continue;
        try { const it = JSON.parse(line); if (!it || !it.id) continue; slice.push(it); if (slice.length >= 500) flush(); } catch {}
      }
      flush();
      job.nextOffset = job.count; job.finishedAt = now(); job.updatedAt = now();
      state.jobs[jobKey(info.gameId, 'offline')] = job;
    }
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
  state.rev++; state.lastOfflineImport = { at: now(), file: path.basename(file), count: total, games: gameInfo.size };
  // 离线条目覆盖进来后强制下次按游戏流式重建热索引与计数
  try { writeJson(COUNTS_FILE, { rev: state.rev, builtAt: now(), total: cachedGameCounts().total || 0, counts: cachedGameCounts().counts || {}, approx: true }); } catch {}
  saveState(); invalidate();
  return { ok: true, imported: total, games: gameInfo.size, file: path.basename(file), items: total, count: total };
}

/* ------------------------------------------------------------------ */
/* 适配器：统一接口 resolve(game) / fetchPage(target, offset, ctx)      */
/* ------------------------------------------------------------------ */

/* ---------- Nexus Mods ---------- */
const nexus = {
  key: 'nexus', label: 'Nexus Mods', pageSize: 50, concurrency: 3,
  needsKey() { return false; },
  async resolve(game) {
    const src = game.sources || {};
    if (Object.prototype.hasOwnProperty.call(src, 'nexus') && src.nexus === null) return { skip: '该游戏在来源配置中标记为没有 Nexus 分区' };
    let domain = src.nexus || NEXUS.domainFor(game.id) || '';
    let name = game.name || '';
    if (!domain) {
      const cands = [...new Set([game.name, game.short, (game.name || '').replace(/[™®:]/g, '').trim()].filter(x => x && x.length >= 3))];
      for (const q of cands) {
        try {
          const g = await nexusGql('query($q:String!){games(filter:{name:[{value:$q,op:EQUALS}]},count:5,offset:0){nodes{id name domainName modCount}}}', { q });
          const hit = (g.games && g.games.nodes || []).filter(x => x.domainName).sort((a, b) => (b.modCount || 0) - (a.modCount || 0))[0];
          if (hit) { domain = hit.domainName; name = hit.name || name; break; }
        } catch {}
      }
    }
    if (!domain) return { skip: 'Nexus 未找到与该游戏名称匹配的分区' };
    return { id: domain, name, label: name + ' · ' + domain };
  },
  async fetchPage(target, offset) {
    const adultFilter = settings().showAdult18 === true ? '' : 'adultContent:[{value:false}],';
    const q = `query($g:String!,$n:Int!,$o:Int!){mods(filter:{gameDomainName:[{value:$g}],${adultFilter}status:[{value:"published"}]},sort:{endorsements:{direction:DESC}},offset:$o,count:$n){totalCount nodes{modId uid name summary author downloads endorsements version updatedAt createdAt pictureUrl thumbnailUrl category status adultContent game{domainName name}}}}`;
    const data = await nexusGql(q, { g: target.id, n: 50, o: offset });
    const box = data.mods || {}; const nodes = box.nodes || [];
    const items = nodes.filter(m => m && m.modId).map(m => ({
      id: `nexus:${target.id}:${Number(m.modId)}`, gameId: '', source: 'nexus', sourceLabel: 'Nexus Mods',
      title: m.name || ('Mod #' + m.modId), author: m.author || '', summary: clip(decodeEnt(m.summary || ''), 900),
      category: m.category || 'Miscellaneous', section: m.category || '', categories: m.category ? [m.category] : [],
      url: `https://www.nexusmods.com/${target.id}/mods/${m.modId}`, cover: m.thumbnailUrl || m.pictureUrl || '',
      stars: Number(m.endorsements) || 0, downloads: Number(m.downloads) || 0, views: 0,
      updatedAt: m.updatedAt || '', datePublished: m.createdAt || '', version: m.version || '', size: '', directDownload: '',
      gameName: (m.game && m.game.name) || target.name || '', nexusDomain: target.id, nexusModId: Number(m.modId), nexusUid: m.uid || '',
      adult: m.adultContent === true,
    }));
    const total = Number(box.totalCount) || 0;
    return { items, total, nextCursor: offset + 50, done: nodes.length === 0 || offset + 50 >= total };
  },
};
async function nexusGql(query, variables) {
  const r = await fetch(NEXUS.ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': UA }, body: JSON.stringify({ query, variables: variables || {} }), signal: AbortSignal.timeout(22000) });
  const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
  if (!j) throw new Error('Nexus 返回非 JSON（HTTP ' + r.status + '）');
  if (j.errors && j.errors.length) throw new Error(j.errors[0].message || 'Nexus GraphQL 错误');
  return j.data || {};
}

/* ---------- Modrinth ---------- */
const modrinth = {
  key: 'modrinth', label: 'Modrinth', pageSize: 100, concurrency: 2,
  needsKey() { return false; },
  async resolve(game) {
    const id = String(game.id || ''); const nm = norm(game.name + ' ' + (game.short || ''));
    const explicit = (game.sources || {}).modrinth;
    if (explicit && String(explicit).toLowerCase() !== 'minecraft' && explicit !== true) return { id: String(explicit), name: String(explicit), label: String(explicit) };
    if (id === 'minecraft' || nm.includes('minecraft') || explicit === 'minecraft' || explicit === true) return { id: 'minecraft', name: 'Minecraft', label: 'Minecraft · 全站 Mod 目录' };
    return { skip: 'Modrinth 当前公开目录以 Minecraft Mod 为主，该游戏没有对应分区' };
  },
  async fetchPage(target, offset) {
    const facets = JSON.stringify([['project_type:mod']]);
    const url = `https://api.modrinth.com/v2/search?limit=100&index=downloads&offset=${offset}&facets=${encodeURIComponent(facets)}`;
    const j = await httpJson(url, { headers: { 'User-Agent': UA } });
    const hits = Array.isArray(j.hits) ? j.hits : [];
    const items = hits.map(h => {
      const cats = Array.from(new Set([...(h.display_categories || []), ...(h.categories || [])].filter(Boolean)));
      const loaderCats = (h.categories || []).filter(c => !(h.display_categories || []).includes(c));
      const pid = h.project_id;
      return {
        id: `mr:${pid}`, gameId: '', source: 'modrinth', sourceLabel: 'Modrinth',
        title: h.title || pid, author: h.author || '', summary: clip(h.description || '', 900),
        category: cats[0] || 'Minecraft', section: loaderCats[0] || cats[0] || '', categories: cats,
        url: `https://modrinth.com/mod/${h.slug || pid}`, cover: h.icon_url || '',
        stars: Number(h.follows) || 0, downloads: Number(h.downloads) || 0, views: 0,
        updatedAt: h.date_modified || '', datePublished: h.date_published || '', version: Array.isArray(h.versions) && h.versions.length ? h.versions[h.versions.length - 1] : '',
        size: '', directDownload: '', gameName: 'Minecraft', projectId: pid, follows: Number(h.follows) || 0,
      };
    });
    const total = Number(j.total_hits) || 0;
    return { items, total, nextCursor: offset + 100, done: hits.length === 0 || offset + 100 >= total };
  },
};

/* ---------- Thunderstore ---------- */
const thunderstore = {
  key: 'thunderstore', label: 'Thunderstore', pageSize: 100000, concurrency: 1,
  needsKey() { return false; },
  async communities(force) {
    let doc = force ? null : readJson(TS_CACHE, null);
    if (!doc || !Array.isArray(doc.communities) || Date.now() - (doc.fetchedAt || 0) > 7 * 24 * 3600 * 1000 || doc.partial) {
      const map = new Map(); let url = 'https://thunderstore.io/api/experimental/community/'; let pages = 0;
      while (url && pages < 30) {
        const j = await httpJson(url, { headers: { 'User-Agent': UA }, timeout: 20000 });
        const list = Array.isArray(j) ? j : (j.results || j.communities || []);
        for (const c of list) {
          const id = c.identifier || c.slug || c.name;
          if (id && !map.has(id)) map.set(id, { identifier: id, name: c.name || id, discord_url: c.discord_url || '' });
        }
        const next = !Array.isArray(j) && j.pagination && j.pagination.next_link ? j.pagination.next_link : '';
        if (!next || next === url) break;
        url = next; pages++;
      }
      doc = { fetchedAt: Date.now(), partial: false, communities: Array.from(map.values()) };
      writeJson(TS_CACHE, doc);
    }
    return doc.communities;
  },
  async resolve(game) {
    const explicit = (game.sources || {}).thunderstore;
    if (explicit && typeof explicit === 'string') return { id: explicit, name: game.name, label: explicit };
    let cs; try { cs = await this.communities(false); } catch (e) { throw e; }
    const wanted = [game.name, game.short, game.id].filter(Boolean).map(norm);
    let best = null, bestScore = 0;
    for (const c of cs) {
      const vals = [c.identifier, c.name].filter(Boolean).map(norm);
      for (const v of vals) {
        if (!v) continue;
        for (const w of wanted) {
          if (!w) continue;
          let score = 0;
          if (v === w) score = 1;
          else if (v.length >= 5 && (w.includes(v) || v.includes(w))) score = Math.min(v.length, w.length) / Math.max(v.length, w.length);
          if (score > bestScore) { bestScore = score; best = c; }
        }
      }
    }
    if (best && bestScore >= 0.72) return { id: best.identifier, name: best.name, label: best.name + ' · ' + best.identifier };
    return { skip: 'Thunderstore 没有与这款游戏同名的社区分区' };
  },
  async fetchPage(target, offset) {
    if (offset > 0) return { items: [], total: 0, nextCursor: offset, done: true };
    const arr = await httpJson(`https://thunderstore.io/c/${encodeURIComponent(target.id)}/api/v1/package/`, { timeout: 30000 });
    const list = Array.isArray(arr) ? arr : (arr.packages || []);
    const items = list.map(p => {
      const vers = Array.isArray(p.versions) ? p.versions : [];
      const latest = p.latest || vers[0] || {};
      const owner = p.owner || (p.full_name || '').split('-')[0] || ''; const name = p.name || (p.full_name || '').split('-').slice(1).join('-') || p.full_name || 'Package';
      const full = p.full_name || (owner + '-' + name);
      const totalDownloads = Number(p.total_downloads) > 0 ? Number(p.total_downloads) : vers.reduce((a, v) => a + (Number(v && v.downloads) || 0), 0);
      const latestDate = latest.date_created || p.date_updated || '';
      return {
        id: 'ts:' + String(full).toLowerCase(), gameId: '', source: 'thunderstore', sourceLabel: 'Thunderstore',
        title: name, author: owner, summary: clip(decodeEnt(latest.description || p.description || ('Thunderstore package · ' + full)), 900),
        category: 'Thunderstore', section: target.id, categories: [], url: p.package_url || `https://thunderstore.io/c/${target.id}/p/${owner}/${name}/`,
        cover: latest.icon || '', stars: Number(p.rating_score) || 0, downloads: totalDownloads, views: 0,
        updatedAt: latestDate, datePublished: p.date_created || '', version: latest.version_number || '',
        size: latest.file_size ? String(latest.file_size) : '', directDownload: latest.download_url || '', gameName: gameNameForTarget('thunderstore', target.id), packageName: full,
      };
    });
    return { items, total: items.length, nextCursor: 100000, done: true };
  },
};

/* ---------- GameBanana ---------- */
const GB_MODELS = new Set(['Mod', 'Model', 'Sound', 'Script', 'Spray', 'Skin', 'Texture', 'Map', 'Tool']);
const gamebanana = {
  key: 'gamebanana', label: 'GameBanana', pageSize: 50, concurrency: 2,
  needsKey() { return false; },
  async loadIndex(force) {
    let doc = force ? null : readJson(GB_CACHE, null);
    if (!doc || !Array.isArray(doc.games) || Date.now() - (doc.fetchedAt || 0) > 30 * 24 * 3600 * 1000) {
      const seed = readJson(GB_SEED, null);
      if (seed && Array.isArray(seed.games) && seed.games.length && !force) doc = { fetchedAt: Date.now(), games: seed.games, source: 'seed' };
    }
    if (!doc) {
      const first = await httpJson('https://gamebanana.com/apiv11/Game/Index?_nPage=1&_nPerpage=15');
      const meta = first._aMetadata || {}; const per = Number(meta._nPerpage) || 15; const total = Number(meta._nRecordCount) || 4946;
      const pages = Math.min(500, Math.ceil(total / per));
      const map = new Map(); (first._aRecords || []).forEach(g => map.set(g._idRow, { id: g._idRow, name: g._sName || '' }));
      let next = 2; const workers = Array.from({ length: 6 }, async () => {
        while (next <= pages) {
          const page = next++;
          try { const j = await httpJson(`https://gamebanana.com/apiv11/Game/Index?_nPage=${page}&_nPerpage=${per}`, { timeout: 15000 }); (j._aRecords || []).forEach(g => map.set(g._idRow, { id: g._idRow, name: g._sName || '' })); }
          catch {}
          if (page % 10 === 0) await sleep(120);
        }
      });
      await Promise.all(workers);
      doc = { fetchedAt: Date.now(), games: Array.from(map.values()), source: 'live' };
      writeJson(GB_CACHE, doc);
    }
    return doc.games;
  },
  async resolve(game) {
    const explicit = (game.sources || {}).gamebanana;
    if (explicit && /^\d+$/.test(String(explicit))) return { id: String(explicit), name: game.name, label: game.name + ' · #' + explicit };
    // 少数名称与 GameBanana 分区名不一致，直接使用已核验的真实分区 ID
    if (game.id === 'minecraft' || norm(game.name) === 'minecraft') return { id: '4507', name: 'Minecraft: Java Edition', label: 'Minecraft: Java Edition · #4507（已核验）' };
    if (game.id === 'pubg' || /^pubg/i.test(game.name || '')) return { id: '6062', name: "PLAYERUNKNOWN'S BATTLEGROUNDS", label: "PLAYERUNKNOWN'S BATTLEGROUNDS · #6062（已核验）" };
    let list = []; try { list = await this.loadIndex(false); } catch (e) { /* fall through to slug */ }
    const wanted = [game.name, game.short, game.id].filter(Boolean);
    let best = null, bestScore = 0;
    for (const g of list) {
      for (const w of wanted) {
        const score = titleMatchScore(g.name, w);
        if (score > bestScore) { bestScore = score; best = g; }
      }
    }
    if (best && bestScore >= 0.66) return { id: String(best.id), name: best.name, label: best.name + ' · #' + best.id };
    // 兼容 slug 直接命中
    try {
      const slug = slugify(game.short || game.name);
      const r = await httpReq('https://gamebanana.com/games/' + encodeURIComponent(slug), { accept: 'text/html' });
      const m = /\/games\/(\d+)/.exec(r.text || '');
      if (m) return { id: m[1], name: game.name, label: game.name + ' · 网页匹配 #' + m[1] };
    } catch {}
    return { skip: 'GameBanana 游戏总表里没有匹配到这款游戏' };
  },
  async fetchPage(target, offset) {
    const page = Math.floor(offset / 50) + 1;
    const j = await httpJson(`https://gamebanana.com/apiv11/Game/${encodeURIComponent(target.id)}/Subfeed?_nPage=${page}&_nPerpage=50&_sSort=default`, { timeout: 25000 });
    const meta = j._aMetadata || {}; const total = Number(meta._nRecordCount) || 0; const recs = Array.isArray(j._aRecords) ? j._aRecords : [];
    const items = recs.filter(r => r && r._idRow && (!r._sModelName || GB_MODELS.has(r._sModelName))).map(r => {
      const game = r._aGame || {}; const cat = (r._aRootCategory && r._aRootCategory._sName) || '';
      const tags = Array.isArray(r._aTags) ? r._aTags.map(t => t && t._sName).filter(Boolean) : [];
      const imgs = (r._aPreviewMedia && r._aPreviewMedia._aImages) || [];
      const img = imgs.find(x => x && x._sType === 'screenshot') || imgs[0];
      let cover = '';
      if (img) { const base = img._sBaseUrl || img._sFile220 || ''; const f = img._sFile || ''; cover = (base && f && !/^https?:/i.test(f)) ? (base.replace(/\/$/, '') + '/' + f) : (img._sFile220 || base || f); }
      const ts = Number(r._tsDateModified || r._tsDateAdded) || 0;
      const pub = Number(r._tsDateAdded) || 0;
      return {
        id: 'gb:' + r._idRow, gameId: '', source: 'gamebanana', sourceLabel: 'GameBanana',
        title: decodeEnt(r._sName || ('Submission #' + r._idRow)), author: (r._aSubmitter && r._aSubmitter._sName) || '',
        summary: clip(decodeEnt([r._sName, cat, tags.join(' '), r._sModelName].filter(Boolean).join(' · ')), 900),
        category: cat || r._sModelName || 'GameBanana', section: r._sModelName || cat || '',
        categories: [r._sModelName, ...tags].filter(Boolean).slice(0, 12), url: r._sProfileUrl || `https://gamebanana.com/mods/${r._idRow}`,
        cover, stars: Number(r._nLikeCount) || 0, downloads: Number(r._nDownloadCount) || 0, views: Number(r._nViewCount) || 0,
        updatedAt: ts ? new Date(ts * 1000).toISOString() : '', datePublished: pub ? new Date(pub * 1000).toISOString() : '',
        version: r._sVersion || '', size: '', directDownload: '', gameName: game._sName || target.name || '', bananachainId: r._idRow,
      };
    });
    const done = !!meta._bIsComplete || recs.length === 0 || (total > 0 && offset + 50 >= total);
    return { items, total, nextCursor: offset + 50, done };
  },
};

/* ---------- GTA6MOD 中文社区（gta6mod.cc / 毛豆6中文网） ---------- */
const gta6mod = {
  key: 'gta6mod', label: 'GTA6MOD 中文社区', pageSize: 100000, concurrency: 1,
  needsKey() { return false; },
  async resolve(game) {
    if (!game || game.id !== 'gta6') return { skip: 'GTA6MOD 中文社区只收录 GTA6（罪恶都市）模组' };
    return { id: 'gta6', name: 'GTA6MOD 中文社区', label: 'gta6mod.cc · 毛豆6中文网（GTA6 中文 Mod 社区）' };
  },
  async fetchPage(target, offset) {
    if (offset > 0) return { items: [], total: 0, nextCursor: offset, done: true };
    const r = await G6M.fetchList();
    const items = r.items.map(it => Object.assign({}, it, { gameId: 'gta6', gameName: 'GTA VI' }));
    return { items, total: items.length, nextCursor: items.length, done: true, note: 'gta6mod.cc 中文社区 · 共 ' + items.length + ' 条' };
  },
};

/* ---------- GitHub（公开仓库） ---------- */
const github = {
  key: 'github', label: 'GitHub', pageSize: 100, concurrency: 1,
  needsKey() { return false; },
  async resolve(game) {
    const explicit = (game.sources || {}).githubQuery || (typeof (game.sources || {}).github === 'string' ? (game.sources || {}).github : '');
    const rawName = String(game.name || game.id || '').replace(/[™®]/g, '').replace(/"/g, '').trim();
    const q = explicit || `"${rawName}" mod`;
    return { id: q, name: game.name, label: q };
  },
  delayMs() { const s = settings(); const ov = Number(state.rateLimits.github); return ov > 0 ? ov : (s.githubToken ? 250 : 6600); },
  async fetchPage(target, offset) {
    const page = Math.floor(offset / 100) + 1;
    const s = settings(); const headers = { 'Accept': 'application/vnd.github+json' }; if (s.githubToken) headers.Authorization = 'Bearer ' + s.githubToken;
    const j = await httpJson(`https://api.github.com/search/repositories?q=${encodeURIComponent(target.id)}&sort=stars&order=desc&per_page=100&page=${page}`, { headers, timeout: 22000 });
    const repos = Array.isArray(j.items) ? j.items : [];
    const items = repos.map(r => ({
      id: 'gh:' + String(r.full_name || '').toLowerCase(), gameId: '', source: 'github', sourceLabel: 'GitHub',
      title: r.name || r.full_name, author: (r.owner && r.owner.login) || String(r.full_name || '').split('/')[0] || '',
      summary: clip(r.description || '', 900), category: 'GitHub', section: r.language || '', categories: Array.isArray(r.topics) ? r.topics.slice(0, 10) : [],
      url: r.html_url || '', cover: '', stars: Number(r.stargazers_count) || 0, downloads: 0, views: 0,
      updatedAt: r.pushed_at || r.updated_at || '', datePublished: r.created_at || '', version: '', size: r.size ? String(r.size) + ' KB' : '',
      directDownload: '', repo: r.full_name || '', language: r.language || '', forks: Number(r.forks_count) || 0, license: r.license && r.license.spdx_id || '',
    }));
    const total = Number(j.total_count) || 0; const cap = s.githubToken ? 1000 : 300;
    const next = offset + 100;
    return { items, total: Math.min(total, cap), nextCursor: next, done: repos.length === 0 || next >= Math.min(total, cap), note: total > cap ? `GitHub 公开检索同步前 ${cap} 个高星仓库（${s.githubToken ? '已配置 Token，上限 1000' : '匿名接口每次续传 300 个，可在设置填写 GitHub Token 扩到 1000'}）` : '' };
  },
};

/* ---------- CurseForge（需要个人 API Key） ---------- */
const curse = {
  key: 'curse', label: 'CurseForge', pageSize: 50, concurrency: 2, keyField: 'curseApiKey',
  needsKey() { return !settings().curseApiKey; },
  async resolve(game) {
    const src = game.sources || {};
    if (src.curse && /^\d+$/.test(String(src.curse))) return { id: String(src.curse), name: game.name, label: game.name + ' · gameId ' + src.curse };
    if (game.id === 'minecraft' || /minecraft/i.test(game.name)) return { id: '432', name: 'Minecraft', label: 'Minecraft · gameId 432' };
    let best = null;
    try {
      const key = settings().curseApiKey;
      const j = await httpJson('https://api.curseforge.com/v1/games?index=0&pageSize=50&gameId=' + encodeURIComponent(game.id), { headers: { 'x-api-key': key } }).catch(() => null);
      const arr = (j && j.data) || [];
      for (const g of arr) { const v = norm(g.name || ''); const w = norm(game.name || ''); if (v && w && (v === w || v.includes(w) || w.includes(v))) best = g; }
    } catch {}
    if (best) return { id: String(best.id), name: best.name, label: best.name + ' · gameId ' + best.id };
    return { skip: 'CurseForge 没有匹配到该游戏分区（可在游戏清单 sources.curse 指定 CurseForge gameId）' };
  },
  async fetchPage(target, offset) {
    const key = settings().curseApiKey;
    const j = await httpJson(`https://api.curseforge.com/v1/mods/search?gameId=${encodeURIComponent(target.id)}&pageSize=50&index=${offset}&sortField=2&sortOrder=desc`, { headers: { 'x-api-key': key } });
    const mods = Array.isArray(j.data) ? j.data : [];
    const items = mods.map(m => {
      const lf = (m.latestFiles || [])[0] || {};
      const cat = (m.categories || [])[0] || {};
      return {
        id: 'cf:' + m.id, gameId: '', source: 'curse', sourceLabel: 'CurseForge', title: m.name || ('Mod #' + m.id),
        author: (m.authors && m.authors[0] && m.authors[0].name) || '', summary: clip(decodeEnt(m.summary || ''), 900),
        category: cat.name || 'CurseForge', section: cat.name || '', categories: (m.categories || []).map(c => c.name).filter(Boolean).slice(0, 10),
        url: (m.links && m.links.websiteUrl) || ('https://www.curseforge.com/minecraft/mc-mods/' + (m.slug || m.id)),
        cover: (m.logo && (m.logo.thumbnailUrl || m.logo.url)) || '', stars: 0, downloads: Number(m.downloadCount) || 0, views: 0,
        updatedAt: m.dateModified || '', datePublished: m.dateCreated || '', version: lf.displayName || lf.fileName || '',
        size: lf.fileLength ? String(lf.fileLength) : '', directDownload: lf.downloadUrl || '', gameName: target.name || '',
      };
    });
    const total = Number(j.pagination && j.pagination.totalCount) || items.length;
    return { items, total, nextCursor: offset + 50, done: mods.length === 0 || offset + 50 >= total };
  },
};

/* ---------- ModDB（网页索引；Cloudflare 拦截时如实标 blocked） ---------- */
const moddb = {
  key: 'moddb', label: 'ModDB', pageSize: 20, concurrency: 1, keyField: '',
  needsKey() { return false; },
  async resolve(game) {
    const src = game.sources || {};
    const slug = src.moddb || slugify(game.name) || slugify(game.short) || slugify(game.id) || 'unknown';
    return { id: slug, name: game.name, label: 'moddb.com/games/' + slug };
  },
  async fetchPage(target, offset) {
    const page = Math.floor(offset / 20) + 1;
    const url = `https://www.moddb.com/games/${encodeURIComponent(target.id)}/mods/page/${page}`;
    const r = await httpReq(url, { accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8', timeout: 15000 });
    const html = r.text || '';
    if (/<title[^>]*>\s*(Just a moment|Attention Required)/i.test(html) || (/cf-chl|challenge-platform/i.test(html) && !/class="row clearfix/i.test(html))) {
      const e = new Error('HTTP 403（Cloudflare 人机验证拦截）'); e.httpStatus = 403; throw e;
    }
    const seen = new Set(); const items = [];
    const re = /<a[^>]+href="(\/games\/[^"\/]+\/mods\/([^"\/?#]+))"[^>]*>([\s\S]*?)<\/a>/gi; let m;
    while ((m = re.exec(html))) {
      const href = m[1]; if (seen.has(href) || /\/downloads|\/page\//i.test(href)) continue; seen.add(href);
      const title = decodeEnt(m[3]) || m[2];
      if (!title || title.length < 2) continue;
      items.push({ id: 'moddb:' + target.id + ':' + m[2].toLowerCase(), gameId: '', source: 'moddb', sourceLabel: 'ModDB', title, author: '', summary: 'ModDB 社区 Mod', category: 'ModDB', section: '', categories: [], url: 'https://www.moddb.com' + href, cover: '', stars: 0, downloads: 0, views: 0, updatedAt: '', datePublished: '', version: '', size: '', directDownload: '', gameName: target.name || '' });
    }
    const more = /rel="next"|page\/\d+/i.test(html) && items.length > 0;
    return { items, total: 0, nextCursor: offset + 20, done: !more && items.length === 0 || (items.length === 0) || (items.length < 20 && !more) };
  },
};

/* ---------- mod.io（需要 API Key） ---------- */
const modio = {
  key: 'modio', label: 'mod.io', pageSize: 100, concurrency: 1, keyField: 'modioApiKey',
  needsKey() { return !settings().modioApiKey; },
  async resolve(game) {
    const key = settings().modioApiKey;
    const j = await httpJson(`https://api.mod.io/v1/games?api_key=${encodeURIComponent(key)}&_limit=100&name=${encodeURIComponent(game.name)}`, { timeout: 18000 });
    const arr = Array.isArray(j.data) ? j.data : [];
    const w = norm(game.name); let best = null;
    for (const g of arr) { const v = norm(g.name); if (v && w && (v === w || v.includes(w) || w.includes(v))) { best = g; break; } }
    if (best) return { id: String(best.id), name: best.name, label: best.name + ' · mod.io #' + best.id };
    return { skip: 'mod.io 没有匹配到该游戏的游戏空间' };
  },
  async fetchPage(target, offset) {
    const key = settings().modioApiKey;
    const j = await httpJson(`https://api.mod.io/v1/games/${encodeURIComponent(target.id)}/mods?api_key=${encodeURIComponent(key)}&_limit=100&_offset=${offset}`, { timeout: 20000 });
    const arr = Array.isArray(j.data) ? j.data : [];
    const items = arr.map(m => ({
      id: 'modio:' + m.id, gameId: '', source: 'modio', sourceLabel: 'mod.io', title: m.name || ('Mod #' + m.id),
      author: (m.submitted_by && (m.submitted_by.username || m.submitted_by.name)) || '', summary: clip(decodeEnt(m.summary || ''), 900),
      category: 'mod.io', section: '', categories: [], url: m.profile_url || ('https://mod.io/mods/' + m.id),
      cover: (m.logo && (m.logo.thumb_640x360 || m.logo.original)) || '', stars: 0,
      downloads: Number(m.stats && m.stats.downloads_total) || 0, views: 0, updatedAt: m.date_updated || '', datePublished: m.date_added || '',
      version: (m.modfile && m.modfile.version) || '', size: (m.modfile && m.modfile.filesize) ? String(m.modfile.filesize) : '',
      directDownload: (m.modfile && m.modfile.download && m.modfile.download.binary_url) || '', gameName: target.name || '',
    }));
    const total = Number(j.result_count) || items.length;
    return { items, total, nextCursor: offset + 100, done: arr.length === 0 || offset + 100 >= total };
  },
};

/* ---------- Steam 工坊（IPublishedFileService · 需要免费 Steam Web API Key） ---------- */
const steamStoreAppCache = new Map();
const steamWorkshopCheckCache = new Map();
async function steamStoreSearchAppId(game) {
  const q = String((game && (game.name || game.short)) || '').trim();
  if (!q) return '';
  const ck = q.toLowerCase();
  if (steamStoreAppCache.has(ck)) return steamStoreAppCache.get(ck);
  let appid = '';
  try {
    const j = await httpJson(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=schinese&cc=CN`, { timeout: 16000 });
    const arr = Array.isArray(j.items) ? j.items : [];
    const want = norm(q);
    let best = null, bestScore = 0;
    for (const it of arr) {
      const v = norm(it.name || '');
      if (!v || !/^\d+$/.test(String(it.id || ''))) continue;
      let score = 0;
      if (v === want) score = 3;
      else if (v && (v.includes(want) || want.includes(v))) score = 2;
      if (String(it.type || '').toLowerCase() === 'app' || it.id) score += 0.5;
      if (score > bestScore) { best = it; bestScore = score; }
    }
    if (best) appid = String(best.id);
  } catch {}
  if (appid) steamStoreAppCache.set(ck, appid);
  return appid;
}
async function steamWorkshopAvailability(appid) {
  if (!appid) return { checked: false, hasWorkshop: false };
  const key = String(appid);
  if (steamWorkshopCheckCache.has(key)) return steamWorkshopCheckCache.get(key);
  let out = { checked: false, hasWorkshop: false, name: '' };
  try {
    const j = await httpJson(`https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(key)}&l=schinese`, { timeout: 16000 });
    const d = j && j[key] && j[key].data;
    if (d) {
      const cats = Array.isArray(d.categories) ? d.categories : [];
      const hasWorkshop = cats.some(c => Number(c.id) === 30 || /创意工坊|workshop/i.test(String(c.description || '')));
      out = { checked: true, hasWorkshop, name: d.name || '' };
    }
  } catch {}
  if (out.checked) steamWorkshopCheckCache.set(key, out);
  return out;
}
const steam = {
  key: 'steam', label: 'Steam 创意工坊', pageSize: 100, concurrency: 1, keyField: 'steamWebApiKey',
  needsKey() { return !steamApiKey(); },
  async precheck(game) {
    // 没有工坊分区的游戏直接标为不支持，避免一直显示“待接入 / 需 Key”误导用户
    const appid = String((game && (game.steamAppId || (game.sources && game.sources.steam))) || await steamStoreSearchAppId(game) || '');
    if (!appid) return null;
    const avail = await steamWorkshopAvailability(appid);
    if (avail.checked && !avail.hasWorkshop) return { skip: `该游戏在 Steam 没有开启创意工坊（AppID ${appid}）` };
    return null;
  },
  async resolve(game) {
    let appid = game.steamAppId || (game.sources && game.sources.steam);
    if (!appid) appid = await steamStoreSearchAppId(game);
    if (!appid) return { skip: 'Steam 商店没有找到与该游戏名称匹配的 AppID' };
    const avail = await steamWorkshopAvailability(appid);
    if (avail.checked && !avail.hasWorkshop) return { skip: `该游戏在 Steam 没有开启创意工坊（AppID ${appid}）` };
    return { id: String(appid), name: game.name, label: game.name + ' · AppID ' + appid, hasWorkshop: true };
  },
  async fetchPage(target, offset) {
    const key = steamApiKey();
    const page = Math.floor(offset / 100) + 1;
    const url = `https://api.steampowered.com/IPublishedFileService/QueryFiles/v1/?key=${encodeURIComponent(key)}&appid=${encodeURIComponent(target.id)}&query_type=0&page=${page}&numperpage=100&return_short_description=true&return_metadata=true&return_previews=true&return_tags=true&return_vote_data=true&return_lifetime_subscriptions=true`;
    let j;
    try {
      j = await httpJson(url, { timeout: 22000 });
    } catch (e) {
      if (e && (e.httpStatus === 401 || e.httpStatus === 403)) throw new Error('Steam Web API Key 无效或无权限（HTTP ' + e.httpStatus + '）。请在「设置 → 站点与账号」填写免费申请的 Steam Web API Key');
      throw e;
    }
    const res = j.response || {}; const arr = Array.isArray(res.publishedfiledetails) ? res.publishedfiledetails : [];
    const creatorIds = [...new Set(arr.map(d => String(d.creator || '')).filter(id => /^\d{17}$/.test(id)))];
    let profiles = {};
    if (creatorIds.length) {
      try {
        const pj = await httpJson(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${encodeURIComponent(key)}&steamids=${creatorIds.slice(0, 100).join(',')}`, { timeout: 12000 });
        for (const p of ((pj.response || {}).players || [])) if (p.steamid) profiles[String(p.steamid)] = p.personaname || '';
      } catch {}
    }
    const items = arr.map(d => ({
      id: 'steam:' + target.id + ':' + d.publishedfileid, gameId: '', source: 'steam', sourceLabel: 'Steam 创意工坊', title: d.title || ('Workshop #' + d.publishedfileid),
      author: profiles[String(d.creator || '')] || '',
      summary: clip(decodeEnt(d.short_description || d.file_description || ''), 900),
      category: 'Steam 创意工坊', section: '', categories: (Array.isArray(d.tags) ? d.tags.map(t => t && (t.display_name || t.tag)).filter(Boolean) : []).slice(0, 10),
      url: 'https://steamcommunity.com/sharedfiles/filedetails/?id=' + d.publishedfileid,
      cover: d.preview_url || (Array.isArray(d.previews) && d.previews[0] && (d.previews[0].url || d.previews[0].full_path)) || '',
      stars: Number(d.vote_data && d.vote_data.score) || 0, downloads: Number(d.lifetime_subscriptions) || 0, views: Number(d.views) || 0,
      updatedAt: isoFromUnix(d.time_updated), datePublished: isoFromUnix(d.time_created), version: '', size: d.file_size ? String(d.file_size) : '', directDownload: '', gameName: target.name || '',
    }));
    const total = Number(res.total) || items.length;
    return { items, total, nextCursor: offset + 100, done: arr.length === 0 || offset + 100 >= total };
  },
};

const ADAPTERS = { nexus, modrinth, thunderstore, gamebanana, gta6mod, github, curse, moddb, modio, steam };
function gameNameForTarget(source, id) {
  if (source === 'thunderstore') { try { const g = CTX.getGames().find(x => x.id === 'balatro' || (x.sources && x.sources.thunderstore === id)); return g ? g.name : id; } catch { return id; } }
  return id;
}

/* ------------------------------------------------------------------ */
/* 同步执行器                                                            */
/* ------------------------------------------------------------------ */
let pumping = false;
let currentAbort = false;
let forceSet = new Set();
let manualChain = Promise.resolve();
function refreshQueue() { state.queue = Array.from(new Set(state.queue.filter(Boolean))); }

function queueGame(gameId, opts = {}) {
  if (!gameId) return { ok: false };
  currentAbort = false;
  if (opts.force) forceSet.add(gameId);
  if (!opts.sources && !opts.force && state.queue.includes(gameId)) return { ok: true, queued: true, already: true };
  if (!state.queue.includes(gameId)) state.queue.push(gameId);
  saveState();
  setTimeout(() => { pump().catch(() => {}); }, 30);
  return { ok: true, queued: true };
}
function queueAll(opts = {}) {
  currentAbort = false;
  const games = CTX.getGames() || [];
  for (const g of games) { if (opts.force) forceSet.add(g.id); if (!state.queue.includes(g.id)) state.queue.push(g.id); }
  saveState(); setTimeout(() => { pump().catch(() => {}); }, 30);
  return { ok: true, queued: state.queue.length };
}
function startAsync(gameId, opts = {}) {
  if (!gameId) return queueAll(opts);
  currentAbort = false;
  state.queue = state.queue.filter(g => g !== gameId); saveState();
  if (opts.force) forceSet.add(gameId);
  manualChain = manualChain.then(async () => {
    state.active = { gameId, source: (opts.sources && opts.sources[0]) || 'all', status: 'syncing' }; saveState();
    try { await syncGameNow(gameId, Object.assign({}, opts, { force: !!opts.force })); }
    catch (e) { state.lastError = String(e && e.message || e); }
    finally { forceSet.delete(gameId); state.active = null; saveState(); }
  });
  return { ok: true, scheduled: true, gameId, sources: opts.sources && opts.sources.length ? opts.sources : SYNC_ORDER, force: !!opts.force };
}
function onGameAdded(game) { if (!game || !game.id) return; return queueGame(game.id, { force: false }); }
function cancelAll() { currentAbort = true; state.queue = []; saveState(); return { ok: true }; }

function publicJob(job) {
  if (!job) return null;
  let etaMs = 0;
  if (job.status === 'syncing' && job.startedAt && job.count > 0) {
    const elapsed = Math.max(0, Date.now() - (Date.parse(job.startedAt) || Date.now()));
    const per = elapsed / job.count;
    const remaining = Math.max(0, (Number(job.totalAvailable) || 0) - (Number(job.nextOffset) || 0));
    etaMs = remaining > 0 ? Math.round(per * remaining) : 0;
  }
  return { gameId: job.gameId, source: job.source, status: job.status, matchedId: job.matchedId, matchedName: job.matchedName, note: job.note || '', totalAvailable: job.totalAvailable || 0, count: job.count || 0, nextOffset: job.nextOffset || 0, pageSize: job.pageSize || 0, chunks: (job.chunks || []).length, startedAt: job.startedAt || '', finishedAt: job.finishedAt || '', updatedAt: job.updatedAt || '', error: job.error || '', durationMs: job.durationMs || 0, etaMs, offline: !!job.offline };
}
function queueEtaMs() {
  let total = 0;
  for (const gameId of state.queue || []) {
    for (const d of SOURCE_DEFS) {
      if (state.pausedSources[d.key]) continue;
      const job = getJob(gameId, d.key);
      const ad = ADAPTERS[d.key];
      if (ad && ad.needsKey && ad.needsKey()) continue;
      if (!shouldRefresh(job, false)) continue;
      const st = state.sourceStats[d.key] || {};
      const avg = Number(st.avgDurationMs) || 15000;
      if (job && job.status === 'partial' && job.totalAvailable > 0 && job.count > 0) {
        const remain = Math.max(0, job.totalAvailable - job.nextOffset);
        const per = (Number(st.avgPerItemMs) || 20) || (avg / Math.max(1, job.count));
        total += Math.round(remain * per);
      } else total += avg;
    }
  }
  if (state.active && state.active.startedAt) { const j = getJob(state.active.gameId, state.active.source); total += publicJob(j) ? publicJob(j).etaMs : 0; }
  return total;
}
function statusSummary() {
  const jobs = Object.values(state.jobs).map(publicJob);
  const sources = {};
  for (const d of SOURCE_DEFS) sources[d.key] = { key: d.key, label: d.label, access: d.access, count: 0, jobs: 0, done: 0, syncing: 0, needs_key: 0, blocked: 0, error: 0, unsupported: 0, partial: 0, paused: !!state.pausedSources[d.key], rateMs: Number(state.rateLimits[d.key]) || 0, concurrency: Number(state.concurrency[d.key]) || ADAPTERS[d.key].concurrency || 1 };
  const gameMap = {};
  for (const j of jobs) {
    const s = sources[j.source]; if (s) { s.jobs++; if (j.status === 'done') s.done++; else if (j.status === 'syncing') s.syncing++; else if (j.status === 'needs_key') s.needs_key++; else if (j.status === 'blocked') s.blocked++; else if (j.status === 'error') s.error++; else if (j.status === 'unsupported') s.unsupported++; else if (j.status === 'partial') s.partial++; s.count += j.count || 0; }
    if (!gameMap[j.gameId]) gameMap[j.gameId] = { gameId: j.gameId, total: 0, bySource: {}, jobs: {} };
    gameMap[j.gameId].bySource[j.source] = j.count || 0; gameMap[j.gameId].jobs[j.source] = j; gameMap[j.gameId].total += j.offline ? 0 : (j.count || 0);
  }
  // 2.3.2 不再为了统计数字加载全部 32 万条分块（原来会在每次重启后的首次轮询里吃掉数百 MB 内存并阻塞事件循环）
  const cc = cachedGameCounts();
  const cachedItems = (cc && !cc.approx && Number.isFinite(Number(cc.total))) ? Number(cc.total) : Object.values(state.jobs).reduce((sum, j) => sum + (j && !j.offline ? Number(j.count) || 0 : 0), 0);
  return { ok: true, running: pumping, active: state.active ? publicJob(getJob(state.active.gameId, state.active.source) || publicJob(state.active)) : null, queue: state.queue.slice(), queueEtaMs: queueEtaMs(), rev: state.rev, jobs, sources: Object.values(sources), games: Object.values(gameMap), totalCached: cachedItems, cachedItems, pausedSources: Object.keys(state.pausedSources).filter(k => state.pausedSources[k]), rateLimits: state.rateLimits, stats: state.sourceStats || {}, hot: hotStats(), lastMaintenanceAt: state.lastMaintenanceAt || '', lastCompaction: state.lastCompaction || null, lastOfflineImport: state.lastOfflineImport || null };
}
function publicMatrix(gameId) {
  const out = {};
  for (const d of SOURCE_DEFS) out[d.key] = publicJob(getJob(gameId, d.key));
  return out;
}

function shouldRefresh(job, force) {
  if (force || !job) return true;
  if (job.status === 'done' && job.count > 0) {
    const t = Date.parse(job.finishedAt || job.updatedAt || 0) || 0;
    return Date.now() - t > 7 * 24 * 3600 * 1000;
  }
  if (job.status === 'needs_key') return !ADAPTERS[job.source].needsKey();
  return ['partial', 'blocked', 'error', 'idle', 'syncing'].includes(job.status);
}

async function syncSource(game, sourceKey, opts = {}) {
  const adapter = ADAPTERS[sourceKey]; if (!adapter) return null;
  const key = jobKey(game.id, sourceKey);
  let job = state.jobs[key];
  const force = !!opts.force || !!opts.onlyOfflineReset;
  const onlySource = opts.sources && opts.sources.length && !opts.sources.includes(sourceKey);
  if (onlySource) return job;
  if (state.pausedSources[sourceKey] && !opts.resume) { if (job) { job.note = (job.note ? job.note + ' · ' : '') + '该来源已暂停同步'; } return job; }
  if (!shouldRefresh(job, force) && !opts.resume) return job;
  if (typeof adapter.precheck === 'function') {
    let pre = null;
    try { pre = await adapter.precheck(game, opts); } catch {}
    if (pre && pre.skip) {
      if (!job) job = newJob(game.id, sourceKey);
      Object.assign(job, { status: 'unsupported', note: pre.skip, error: '', finishedAt: now(), durationMs: 0, updatedAt: now() });
      state.jobs[key] = job; saveState(); return job;
    }
  }
  if (adapter.needsKey && adapter.needsKey()) {
    if (!job) job = newJob(game.id, sourceKey);
    if (!opts.force && job.status === 'needs_key') return job;
    Object.assign(job, { status: 'needs_key', note: adapter.keyField ? '需要配置 ' + adapter.keyField : '需要配置来源 API Key', error: '', updatedAt: now() });
    state.jobs[key] = job; saveState(); return job;
  }
  if (!job) job = newJob(game.id, sourceKey);
  if (force || job.status === 'done' || job.status === 'blocked' || job.status === 'error' || job.status === 'needs_key' || job.status === 'unsupported') {
    clearChunks(game.id, sourceKey); Object.assign(job, { status: 'syncing', matchedId: '', matchedName: '', note: '', totalAvailable: 0, count: 0, nextOffset: 0, chunks: [], error: '', startedAt: now(), finishedAt: '', durationMs: 0 });
  } else {
    job.status = 'syncing'; job.error = ''; job.startedAt = job.startedAt || now();
  }
  state.jobs[key] = job; saveState();
  const t0 = Date.now();
  try {
    let target = { id: job.matchedId, name: job.matchedName, label: job.matchedName, _resolved: !!job.matchedId };
    if (!target._resolved) {
      const r = await adapter.resolve(game, opts);
      if (r && r.skip) {
        Object.assign(job, { status: 'unsupported', note: r.skip, finishedAt: now(), durationMs: Date.now() - t0, updatedAt: now() });
        saveState(); return job;
      }
      target = Object.assign({}, r, { _resolved: true });
      job.matchedId = String(target.id || ''); job.matchedName = target.name || target.label || job.matchedId; job.note = target.label || '';
    }
    job.pageSize = adapter.pageSize || 50;
    const cap = Number(opts.maxItems) > 0 ? Number(opts.maxItems) : 0;
    let cursor = Number(job.nextOffset) || 0;
    let guard = 0;
    let limited = false;
    const rateMs = Number(state.rateLimits[sourceKey]) || 0;
    const parallel = rateMs > 0 ? 1 : Math.max(1, Math.min(4, Number(state.concurrency[sourceKey]) || Number(adapter.concurrency) || 1));
    let totalKnown = job.totalAvailable || 0;
    while (!currentAbort && guard++ < 20000) {
      if (state.pausedSources[sourceKey]) { job.status = 'partial'; job.note = (job.note ? job.note + ' · ' : '') + '已暂停，可从断点继续'; job.updatedAt = now(); job.durationMs = Date.now() - t0; saveState(); return job; }
      if (cap && job.count >= cap) { job.note = (job.note ? job.note + ' · ' : '') + `本次测试/限制同步 ${job.count} 条`; limited = true; break; }
      const offsets = [];
      for (let i = 0; i < parallel; i++) {
        if (totalKnown && cursor + i * job.pageSize >= totalKnown) break;
        offsets.push(cursor + i * job.pageSize);
      }
      if (!offsets.length) break;
      let results;
      if (parallel > 1) {
        results = await Promise.all(offsets.map(async off => {
          try { return { off, res: await adapter.fetchPage(target, off, { settings: settings(), game }) }; }
          catch (e) { return { off, err: e }; }
        }));
      } else {
        const d = Math.max(adapter.delayMs ? adapter.delayMs(offsets[0], { settings: settings(), game }) : 0, rateMs);
        if (d > 0) await sleep(d);
        try { results = [{ off: offsets[0], res: await adapter.fetchPage(target, offsets[0], { settings: settings(), game }) }]; }
        catch (e) { results = [{ off: offsets[0], err: e }]; }
      }
      // 单个分页失败时重试一次；仍失败则保留断点
      for (const r of results) {
        if (!r.err) continue;
        await sleep(r.err && r.err.httpStatus === 429 ? 3500 : 700);
        try { r.res = await adapter.fetchPage(target, r.off, { settings: settings(), game }); r.err = null; } catch (e) { r.err = e; }
      }
      results.sort((a, b) => a.off - b.off);
      let failed = null, progressed = false, done = false, stopAfter = null;
      for (const r of results) {
        if (r.err) { failed = r; break; }
        const res = r.res || {}; let items = Array.isArray(res.items) ? res.items.map(it => Object.assign({}, it, { gameId: game.id })) : [];
        if (cap) { const remain = Math.max(0, cap - job.count); if (items.length > remain) { items = items.slice(0, remain); limited = true; } else if (items.length && job.count + items.length >= cap) limited = true; }
        if (items.length) { appendChunk(job, r.off, items); progressed = true; }
        if (Number(res.total) > 0) { totalKnown = Number(res.total); job.totalAvailable = totalKnown; }
        if (res.note) job.note = res.note;
        if (limited) { stopAfter = r.off; break; }
        if (res.done) { done = true; stopAfter = r.off; break; }
        const next = Number(res.nextCursor) > r.off ? Number(res.nextCursor) : r.off + job.pageSize;
        if (next > cursor) cursor = next;
      }
      if (failed) {
        const fmsg = failed.err.message || String(failed.err);
        const rateLimited = failed.err.httpStatus === 429 || /rate limit|secondary rate|HTTP 429/i.test(fmsg);
        job.status = rateLimited ? 'partial' : (job.count > 0 ? 'partial' : (failed.err.httpStatus === 403 ? 'blocked' : 'error'));
        job.error = fmsg; job.nextOffset = failed.off; job.updatedAt = now(); job.durationMs = Date.now() - t0; saveState();
        // GitHub 匿名搜索限速：保留断点，65 秒后自动续传（每 10 分钟只自动续一次）
        if (sourceKey === 'github' && rateLimited && !opts._autoResume && (!job.autoResumeAt || Date.now() - job.autoResumeAt > 10 * 60 * 1000)) {
          job.autoResumeAt = Date.now(); job.note = (job.note ? job.note + ' · ' : '') + 'GitHub 限速，65 秒后自动从断点续传'; saveState();
          setTimeout(() => { const gm = (CTX.getGames() || []).find(g => g.id === game.id); if (gm && !state.pausedSources.github) syncSource(gm, 'github', { resume: true, _autoResume: true }).catch(() => {}); }, 65000);
        }
        return job;
      }
      if (done) break;
      if (results.length && results.every(x => x.res && Array.isArray(x.res.items) && x.res.items.length === 0)) break;
      if (!progressed && !done) {
        // 某些来源返回空页但 nextCursor 前进，继续推进；若完全没推进则停止防止死循环
        const maxNext = Math.max(...results.map(x => Number(x.res && x.res.nextCursor) || (x.off + job.pageSize)));
        if (maxNext <= cursor) break;
        cursor = maxNext;
      } else if (totalKnown && cursor >= totalKnown) break;
      job.nextOffset = cursor; job.updatedAt = now(); saveState();
      await sleep(90);
    }
    job.status = limited ? 'partial' : 'done'; job.finishedAt = now(); job.updatedAt = now(); job.durationMs = Date.now() - t0; if (limited) cursor = Math.max(cursor, (stopAfter != null ? stopAfter : 0) + job.pageSize); job.nextOffset = cursor;
    if (limited && totalKnown) job.note = (job.note ? job.note + ' · ' : '') + '达到本次条目上限，可继续同步剩余部分';
    if (job.status === 'done' && job.count === 0 && !job.error) job.note = (job.note ? job.note + ' · ' : '') + (job.totalAvailable === 0 ? '该来源当前没有这款游戏的公开 Mod' : '该来源未返回可收录条目');
    updateSourceStats(sourceKey, job.durationMs, job.count);
    saveState(); return job;
  } catch (e) {
    const msg = e && e.message ? e.message : String(e);
    job.status = /超时|timeout/i.test(msg) ? (job.count > 0 ? 'partial' : 'blocked') : (/HTTP 403/.test(msg) ? 'blocked' : (job.count > 0 ? 'partial' : 'error'));
    job.error = msg; job.finishedAt = now(); job.updatedAt = now(); job.durationMs = Date.now() - t0; updateSourceStats(sourceKey, job.durationMs, job.count); saveState(); return job;
  }
}
function updateSourceStats(sourceKey, durationMs, count) {
  const prev = state.sourceStats[sourceKey] || { samples: 0, avgDurationMs: 0, avgPerItemMs: 0 };
  const samples = Math.min(50, (prev.samples || 0) + 1);
  const avgDurationMs = Math.round(((Number(prev.avgDurationMs) || 0) * (samples - 1) + (Number(durationMs) || 0)) / samples);
  const perNow = count > 0 && durationMs > 0 ? durationMs / count : 0;
  const avgPerItemMs = perNow > 0 ? Math.round(((Number(prev.avgPerItemMs) || perNow) * (samples - 1) + perNow) / samples) : (Number(prev.avgPerItemMs) || 0);
  state.sourceStats[sourceKey] = { samples, avgDurationMs, avgPerItemMs, lastDurationMs: Number(durationMs) || 0, lastCount: Number(count) || 0, lastAt: now() };
}
function setSourceControl(source, patch) {
  if (!ADAPTERS[source]) throw new Error('未知来源：' + source);
  patch = patch || {};
  const wasPaused = !!state.pausedSources[source];
  if (Object.prototype.hasOwnProperty.call(patch, 'paused')) { if (patch.paused) state.pausedSources[source] = true; else delete state.pausedSources[source]; }
  if (Object.prototype.hasOwnProperty.call(patch, 'rateMs')) { const n = Number(patch.rateMs); if (Number.isFinite(n) && n >= 0) { if (n > 0) state.rateLimits[source] = Math.min(60000, Math.round(n)); else delete state.rateLimits[source]; } }
  if (Object.prototype.hasOwnProperty.call(patch, 'concurrency')) { const n = Number(patch.concurrency); if (Number.isFinite(n) && n >= 1) state.concurrency[source] = Math.min(4, Math.round(n)); }
  saveState();
  let requeued = 0;
  if (wasPaused && !state.pausedSources[source]) {
    currentAbort = false;
    for (const job of Object.values(state.jobs)) {
      if (!job || job.source !== source) continue;
      if (['partial', 'error', 'blocked', 'syncing', 'idle'].includes(job.status) && !state.queue.includes(job.gameId)) { state.queue.push(job.gameId); requeued++; }
    }
    if (requeued) { saveState(); setTimeout(() => { pump().catch(() => {}); }, 50); }
  }
  return { ok: true, source, paused: !!state.pausedSources[source], rateMs: Number(state.rateLimits[source]) || 0, concurrency: Number(state.concurrency[source]) || ADAPTERS[source].concurrency || 1, requeued };
}

async function syncGameNow(gameId, opts = {}) {
  const games = CTX.getGames() || []; const game = games.find(g => g.id === gameId);
  if (!game) throw new Error('游戏不在库中：' + gameId);
  const sources = opts.sources && opts.sources.length ? opts.sources.filter(s => ADAPTERS[s]) : SYNC_ORDER;
  const jobs = [];
  for (const s of sources) {
    if (currentAbort) break;
    state.active = { gameId, source: s, status: 'syncing' }; saveState();
    const j = await syncSource(game, s, opts);
    if (j) jobs.push(publicJob(j));
  }
  state.active = null; saveState();
  return { ok: true, gameId, jobs };
}

async function pump() {
  if (pumping) return; pumping = true; currentAbort = false;
  try {
    while (!currentAbort && state.queue.length) {
      const gameId = state.queue.shift(); saveState();
      const games = CTX.getGames() || []; const game = games.find(g => g.id === gameId);
      if (!game) continue;
      const force = forceSet.has(gameId);
      for (const source of SYNC_ORDER) {
        if (currentAbort) break;
        if (state.pausedSources[source]) continue;
        state.active = { gameId, source, status: 'syncing' };
        const j = await syncSource(game, source, { force, resume: false });
        if (j) { state.active = j.status === 'syncing' ? { gameId, source, status: 'syncing' } : null; }
        state.active = null; saveState();
        await sleep(30);
      }
      forceSet.delete(gameId);
    }
  } finally { pumping = false; state.active = null; saveState(); }
}

function startAuto() {
  const s = settings(); if (s.autoSyncCatalog === false) return { ok: true, disabled: true };
  if (pumping) return { ok: true, running: true, queue: state.queue.slice() };
  if (state.queue.length) { setTimeout(() => { pump().catch(() => {}); }, 800); return { ok: true, running: true, resumed: state.queue.length, queue: state.queue.slice() }; }
  const games = CTX.getGames() || []; let queued = 0;
  for (const g of games) {
    const needs = SYNC_ORDER.some(src => shouldRefresh(getJob(g.id, src), false));
    if (needs && !state.queue.includes(g.id)) { state.queue.push(g.id); queued++; }
  }
  if (queued) { saveState(); setTimeout(() => { pump().catch(() => {}); }, 1500); }
  // 每周自动压缩一次旧缓存（只在空闲时执行；失败不影响同步）
  const mt = setTimeout(() => {
    try {
      const last = Date.parse(state.lastMaintenanceAt || 0) || 0;
      if (!pumping && !state.active && !state.queue.length && Date.now() - last > 7 * 24 * 3600 * 1000) compactCache();
    } catch {}
  }, 12000); if (mt && mt.unref) mt.unref();
  return { ok: true, queued };
}
function resetJob(gameId, source) {
  const adv = ADAPTERS[source]; if (!adv) throw new Error('未知来源');
  const key = jobKey(gameId, source);
  if (state.jobs[key] && state.jobs[key].chunks) clearChunks(gameId, source);
  delete state.jobs[key]; invalidate(); state.rev++; saveState(); return { ok: true };
}

module.exports = {
  SOURCE_DEFS, SYNC_ORDER, ADAPTERS, configure,
  syncGameNow, queueGame, queueAll, startAsync, onGameAdded, cancelAll, startAuto, pulse: () => pump(),
  statusSummary, publicMatrix, getJob, loadSyncItems, invalidate, resetJob,
  loadHotItems, loadGameFullItems, forEachGameItem, findAnyItem, ensureHotIndex, hotStats, cachedGameCounts,
  setSourceControl, maintenanceStats, compactCache, exportOfflinePackage, importOfflinePackage, offlineList,
  _state: () => state, _path: DATA_DIR, _safeId: safeId, _norm: norm, _readChunk: readChunk,
};