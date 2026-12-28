'use strict';
/*
 * Nexus Mods 官方 GraphQL 通道（匿名可读公开目录，无需 API Key）
 * - 不在网页端硬爬 Cloudflare；直接调用 api.nexusmods.com/v2/graphql 的公开 mods 查询
 * - 只取公开、已发布、非成人内容；写入本地缓存后由 Mod Atlas 统一检索
 * - 同时供「全网搜索」与「来源连通性诊断」复用
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SEED_FILE = path.join(ROOT, 'catalog', 'nexus-mods.seed.json');
const LIVE_FILE = path.join(ROOT, 'data', 'v2', 'nexus-live.json');
const ENDPOINT = 'https://api.nexusmods.com/v2/graphql';

/* 2.3.25：18+ 内容是否纳入目录由设置 showAdult18 决定；未开启时只取非成人内容，并在前端明确提示。 */
let SETTINGS_GETTER = () => ({});
function configure(ctx) { if (ctx && typeof ctx.getSettings === 'function') SETTINGS_GETTER = ctx.getSettings; }
function includeAdult(opts) {
  if (opts && opts.includeAdult != null) return !!opts.includeAdult;
  try { return !!(SETTINGS_GETTER() || {}).showAdult18; } catch { return false; }
}

/* 库内 18 款游戏 → Nexus 页面域名（已用官方 games 查询逐一核实） */
const GAME_DOMAINS = {
  gta6: '',
  cyberpunk: 'cyberpunk2077',
  elden: 'eldenring',
  minecraft: 'minecraft',
  rdr2: 'reddeadredemption2',
  skyrim: 'skyrimspecialedition',
  stardew: 'stardewvalley',
  bg3: 'baldursgate3',
  mass_effect: 'masseffectlegendaryedition',
  gow: 'godofwarragnarok',
  witcher: 'witcher3',
  wukong: 'blackmythwukong',
  phantom_blade_zero: 'phantombladezero',
  balatro: 'balatro',
  battlefield1: 'battlefield1',
  battlefield6: 'battlefield6',
  pubg: 'pubg',
  valorant: 'valorant',
};

const MOD_FIELDS = `modId uid name summary author downloads endorsements version updatedAt createdAt pictureUrl thumbnailUrl category status adultContent game{ domainName name }`;

async function gql(query, variables, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 18000);
  try {
    const r = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'VI-MOD/2.2 (+local mod manager)' },
      body: JSON.stringify({ query, variables: variables || {} }),
      signal: ctrl.signal,
    });
    const text = await r.text();
    let j = null; try { j = JSON.parse(text); } catch {}
    if (!j) throw new Error('Nexus 返回非 JSON（HTTP ' + r.status + '）');
    if (j.errors && j.errors.length) throw new Error(j.errors[0].message || 'Nexus GraphQL 错误');
    return j.data || {};
  } finally { clearTimeout(timer); }
}

async function queryMods(domain, opts) {
  opts = opts || {};
  const sortKey = opts.sort || 'endorsements';
  const count = Math.max(1, Math.min(50, Number(opts.count) || 24));
  const adultFilter = includeAdult(opts) ? '' : 'adultContent:[{value:false}],';
  const q = `query($g:String!,$sort:[ModsSort!]!,$n:Int!){
    mods(filter:{gameDomainName:[{value:$g}],${adultFilter}status:[{value:"published"}]},sort:$sort,offset:0,count:$n){
      totalCount nodes{ ${MOD_FIELDS} }
    }
  }`;
  const variables = { g: domain, sort: { [sortKey]: { direction: 'DESC' } }, n: count };
  if (opts.q) {
    /* 名称过滤器跨版本不稳定：先取一批热门结果，再在本地按名称/简介/作者/分类过滤 */
    const data = await gql(q, { g: domain, sort: variables.sort, n: Math.min(50, Math.max(count, 36)) });
    const needle = String(opts.q).toLowerCase();
    const nodes = (data.mods && data.mods.nodes) || [];
    return { totalCount: data.mods ? data.mods.totalCount : 0, nodes: nodes.filter(m => `${m.name || ''} ${m.summary || ''} ${m.author || ''} ${m.category || ''}`.toLowerCase().includes(needle)).slice(0, count) };
  }
  const data = await gql(q, variables);
  return { totalCount: data.mods ? data.mods.totalCount : 0, nodes: (data.mods && data.mods.nodes) || [] };
}

function nodeToItem(gameId, domain, m) {
  const modId = Number(m.modId);
  const url = `https://www.nexusmods.com/${domain}/mods/${modId}`;
  return {
    id: `nexus:${domain}:${modId}`,
    gameId,
    source: 'nexus',
    sourceLabel: 'Nexus Mods',
    title: m.name || ('Mod #' + modId),
    author: m.author || '',
    summary: m.summary || '',
    category: m.category || 'Miscellaneous',
    section: m.category || '',
    categories: m.category ? [m.category] : [],
    url,
    cover: m.thumbnailUrl || m.pictureUrl || '',
    stars: Number(m.endorsements) || 0,
    downloads: Number(m.downloads) || 0,
    views: 0,
    updatedAt: m.updatedAt || '',
    datePublished: m.createdAt || '',
    version: m.version || '',
    size: '',
    directDownload: '',
    gameName: (m.game && m.game.name) || '',
    nexusDomain: domain,
    nexusModId: modId,
    nexusUid: m.uid || '',
    adult: m.adultContent === true,
  };
}

function domainFor(gameId) { return GAME_DOMAINS[gameId] || ''; }

async function fetchGame(gameId, opts) {
  opts = opts || {};
  const domain = domainFor(gameId);
  if (!domain) return { gameId, domain: '', total: 0, items: [], note: 'Nexus 暂无该游戏分区' };
  const topN = Math.max(1, Math.min(36, Number(opts.top) || 24));
  const recentN = Math.max(0, Math.min(16, Number(opts.recent) == null ? 8 : opts.recent));
  const map = new Map();
  const top = await queryMods(domain, { sort: 'endorsements', count: topN, includeAdult: opts.includeAdult });
  (top.nodes || []).forEach(m => map.set(Number(m.modId), m));
  if (recentN > 0) {
    try {
      const recent = await queryMods(domain, { sort: 'updatedAt', count: recentN, includeAdult: opts.includeAdult });
      (recent.nodes || []).forEach(m => { if (!map.has(Number(m.modId))) map.set(Number(m.modId), m); });
    } catch {}
  }
  const items = [...map.values()].map(m => nodeToItem(gameId, domain, m));
  return { gameId, domain, total: top.totalCount || items.length, items };
}

function readSeed() {
  try { return JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')); } catch { return null; }
}
function readLive() {
  try { return JSON.parse(fs.readFileSync(LIVE_FILE, 'utf8')); } catch { return null; }
}
function loadBest() {
  const live = readLive();
  if (live && Array.isArray(live.items) && live.items.length) return live;
  const seed = readSeed();
  return seed && Array.isArray(seed.items) ? seed : { items: [], byGame: {}, generatedAt: '' };
}

async function fetchAll(opts) {
  opts = opts || {};
  const gameIds = opts.games && opts.games.length ? opts.games : Object.keys(GAME_DOMAINS).filter(g => GAME_DOMAINS[g]);
  const top = opts.top || 24; const recent = opts.recent == null ? 8 : opts.recent;
  const byGame = {}; const items = []; const errors = []; let totalAvailable = 0;
  const concurrency = Math.max(1, Math.min(4, Number(opts.concurrency) || 3));
  let idx = 0;
  async function worker() {
    while (idx < gameIds.length) {
      const gid = gameIds[idx++];
      try {
        const r = await fetchGame(gid, { top, recent, includeAdult: opts.includeAdult });
        byGame[gid] = { domain: r.domain, total: r.total, count: r.items.length };
        totalAvailable += r.total || 0;
        r.items.forEach(it => items.push(it));
      } catch (e) {
        byGame[gid] = { domain: domainFor(gid), total: 0, count: 0, error: String(e && e.message || e) };
        errors.push({ gameId: gid, error: String(e && e.message || e) });
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  return {
    generatedAt: new Date().toISOString(),
    source: 'nexus',
    endpoint: ENDPOINT,
    note: includeAdult(opts) ? 'Nexus Mods 官方 GraphQL 匿名公开目录：已按设置纳入 published 的 18+ 条目；部分内容仍需要登录站点账号并在 Nexus 偏好设置里开启成人内容后才可完整查看。' : 'Nexus Mods 官方 GraphQL 匿名公开目录：默认只收录 published 且非成人内容；18+ 内容需要在 XI MOD 中允许显示，并可能需要 Nexus 账号设置。',
    count: items.length,
    totalAvailable,
    byGame,
    errors,
    items,
  };
}

async function refresh(opts) {
  const doc = await fetchAll(opts || {});
  try { fs.mkdirSync(path.dirname(LIVE_FILE), { recursive: true }); fs.writeFileSync(LIVE_FILE, JSON.stringify(doc), 'utf8'); } catch {}
  if (opts && opts.writeSeed) { try { fs.writeFileSync(SEED_FILE, JSON.stringify(doc), 'utf8'); } catch {} }
  return doc;
}

/* 内置浏览器原生详情：Nexus 网页受 Cloudflare 保护（匿名直连会 403），
   改用官方 GraphQL 公开接口读取 Mod 详情与文件列表，不抓网页。 */
async function fetchModDetail(domain, modId, opts) {
  opts = opts || {};
  const d = String(domain || '').trim().toLowerCase();
  const mid = String(modId || '').trim();
  if (!/^[a-z0-9_-]+$/i.test(d) || !/^\d+$/.test(mid)) throw new Error('Nexus 链接格式不正确');
  const gdata = await gql('query($d:String!){game(domainName:$d){id name domainName}}', { d }, opts.timeoutMs || 12000);
  const game = gdata && gdata.game;
  if (!game || !game.id) throw new Error('Nexus 未找到该游戏分区：' + d);
  const qMod = `query($g:ID!,$m:ID!){mod(gameId:$g,modId:$m){modId name summary author version description pictureUrl thumbnailUrl downloads endorsements category updatedAt createdAt adultContent status directDownloadEnabled fileSize}}`;
  const qFiles = `query($g:ID!,$m:ID!){modFiles(gameId:$g,modId:$m){fileId name version category description size sizeInBytes uri totalDownloads uniqueDownloads date primary scannedV2}}`;
  const [md, mf] = await Promise.all([
    gql(qMod, { g: String(game.id), m: mid }, opts.timeoutMs || 15000),
    gql(qFiles, { g: String(game.id), m: mid }, opts.timeoutMs || 15000).catch(() => ({})),
  ]);
  const mod = md && md.mod;
  if (!mod) return null;
  return {
    domain: game.domainName || d,
    gameId: String(game.id),
    gameName: game.name || '',
    url: `https://www.nexusmods.com/${game.domainName || d}/mods/${mod.modId || mid}`,
    mod: Object.assign({ modId: mod.modId || Number(mid), description: String(mod.description || '') }, mod),
    files: (mf && mf.modFiles) || [],
  };
}

async function fetchGameModList(domain, opts) {
  opts = opts || {};
  const gdata = await gql('query($d:String!){game(domainName:$d){id name domainName}}', { d: domain }, opts.timeoutMs || 12000);
  const game = gdata && gdata.game;
  if (!game || !game.id) return null;
  const r = await queryMods(domain, { sort: opts.sort || 'endorsements', count: Math.max(1, Math.min(36, Number(opts.count) || 24)), q: opts.q || '' });
  return { domain: game.domainName || domain, gameId: String(game.id), gameName: game.name || '', total: r.totalCount || 0, nodes: r.nodes || [] };
}

async function liveSearch(q, domain, count) {
  if (!domain) return { total: 0, items: [] };
  const r = await queryMods(domain, { sort: 'endorsements', count: count || 20, q: q || '' });
  const gid = Object.keys(GAME_DOMAINS).find(k => GAME_DOMAINS[k] === domain) || 'gta6';
  return { total: r.totalCount || 0, items: (r.nodes || []).map(m => nodeToItem(gid, domain, m)) };
}

module.exports = { GAME_DOMAINS, ENDPOINT, SEED_FILE, LIVE_FILE, configure, domainFor, queryMods, fetchGame, fetchAll, refresh, liveSearch, readSeed, readLive, loadBest, fetchModDetail, fetchGameModList };