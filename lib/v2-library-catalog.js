'use strict';
/* 多游戏库内 Mod 目录：GTA VI 全量目录 + 多站 seed + 全站实时同步缓存 */
const fs = require('fs');
const path = require('path');
const CATALOG = require('./catalog');
const TAX = require('./v2-taxonomy');
const NEXUS = require('./v2-nexus');
const SYNC = require('./v2-source-sync');
const SEARCH_AI = require('./v2-search-ai');
const SEARCH_TRANS = require('./v2-search-translate');
const G6M = require('./v2-gta6mod');

const ROOT = path.join(__dirname, '..');
const SEED_FILE = path.join(ROOT, 'catalog', 'library-mods.seed.json');
const GB_FILE = path.join(ROOT, 'catalog', 'gamebanana-mods.seed.json');
const LIVE_FILE = path.join(ROOT, 'data', 'v2', 'library-catalog-live.json');
let seedCache = null;
let liveCache = null;
let gbCache = null;
let nexusCache = null;
let g6mCache = null;
let cacheVersion = 0;
let mergedCache = { key: '', items: [] };
let mergedCaches = new Map();
let classifiedCache = { key: '', items: [] };
let classifiedCaches = new Map();
/* 2.3.25：18+ 内容由设置 showAdult18 控制；关闭时已缓存的成人条目也不展示。 */
let SETTINGS_GETTER = () => ({});
function configure(ctx) { if (ctx && typeof ctx.getSettings === 'function') SETTINGS_GETTER = ctx.getSettings; }
function adultAllowed() { try { return !!(SETTINGS_GETTER() || {}).showAdult18; } catch { return false; } }

function readJson(f, fb) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fb; } }
function loadSeed() {
  if (seedCache) return seedCache;
  const doc = readJson(SEED_FILE, { items: [], byGame: {} });
  seedCache = doc;
  return doc;
}
function loadLive() {
  if (liveCache) return liveCache;
  liveCache = readJson(LIVE_FILE, { items: [] });
  return liveCache;
}
function loadGameBanana() {
  if (gbCache) return gbCache;
  gbCache = readJson(GB_FILE, { items: [] });
  return gbCache;
}
function loadG6M() {
  if (g6mCache) return g6mCache;
  try { g6mCache = G6M.loadSeed(); } catch { g6mCache = { items: [] }; }
  if (!g6mCache || !Array.isArray(g6mCache.items)) g6mCache = { items: [] };
  return g6mCache;
}
function loadNexus() {
  if (nexusCache) return nexusCache;
  nexusCache = NEXUS.loadBest();
  return nexusCache;
}
function saveLive(doc) { liveCache = doc; try { fs.mkdirSync(path.dirname(LIVE_FILE), { recursive: true }); fs.writeFileSync(LIVE_FILE, JSON.stringify(doc), 'utf8'); } catch {} }
function gtaItems() {
  const cat = CATALOG.loadCatalog();
  return (Array.isArray(cat.items) ? cat.items : []).map(x => Object.assign({}, x, { gameId: 'gta6' }));
}
function catalogCacheKey() { let rev = 0; try { rev = SYNC._state().rev || 0; } catch {} return cacheVersion + '|' + rev + '|' + (adultAllowed() ? 'adult-on' : 'adult-off'); }
function allItems(gameId) {
  const gid = String(gameId || '');
  const key = catalogCacheKey() + '|' + gid;
  if (mergedCaches.has(key)) return mergedCaches.get(key).items;
  const seed = loadSeed();
  const live = loadLive();
  const map = new Map();
  const add = arr => arr.forEach(it => { if (it && it.id && !map.has(it.id)) map.set(it.id, it); });
  const put = arr => arr.forEach(it => { if (it && it.id) map.set(it.id, it); });
  add(gtaItems());
  add(Array.isArray(seed.items) ? seed.items : []);
  add(Array.isArray(loadGameBanana().items) ? loadGameBanana().items : []);
  add(Array.isArray(loadG6M().items) ? loadG6M().items : []);
  const nx = loadNexus();
  add(Array.isArray(nx.items) ? nx.items : []);
  add(Array.isArray(live.items) ? live.items : []);
  // 2.3.1 冷热分层：全游戏视图只加载每游戏热索引（默认 Top 360）；指定游戏时按需加载该游戏全量分块
  try { put(SYNC.loadHotItems()); } catch {}
  if (gid) { try { put(SYNC.loadGameFullItems(gid)); } catch {} }
  let items = Array.from(map.values());
  if (!adultAllowed()) items = items.filter(it => it && it.adult !== true && it.adultContent !== true);
  // 2.3.2 缩小目录缓存驻留：全游戏视图保留 2 个最近缓存，减少大游戏全量条目的重复驻留
  mergedCaches.set(key, { items });
  while (mergedCaches.size > 2) { const k = mergedCaches.keys().next().value; if (k === key) break; mergedCaches.delete(k); }
  mergedCache = { key, items };
  return items;
}
function norm(s) { return String(s || '').toLowerCase().replace(/&[a-z0-9#]+;/gi, ' ').replace(/[^a-z0-9\u4e00-\u9fa5]+/g, ''); }
function normKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function isInstalled(item, installedKeys) {
  if (!installedKeys || !installedKeys.length) return false;
  const t = normKey(item.title || item.name); if (t.length < 4) return false;
  return installedKeys.some(k => k && k.length >= 4 && (k.includes(t) || t.includes(k)));
}
function decodeEnt(s) { return String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
function githubCoverUrl(it) {
  const repo = String((it && (it.repo || ((it.owner && it.title) ? (it.owner + '/' + it.title) : ''))) || '').trim();
  if (!repo) return '';
  const qs = new URLSearchParams();
  qs.set('repo', repo);
  qs.set('name', String(it.title || repo.split('/')[1] || repo));
  qs.set('owner', String(it.owner || repo.split('/')[0] || ''));
  qs.set('stars', String(Number(it.stars) || 0));
  qs.set('forks', String(Number(it.forks) || 0));
  qs.set('lang', String(it.language || ''));
  qs.set('desc', String(it.summary || it.rawDescription || '').slice(0, 220));
  return '/api/v2/gh-cover.svg?' + qs.toString();
}
function decorate(it, favSet, installedKeys) {
  const coverRaw = it.coverFull || it.cover || '';
  const base = it.catGroup ? Object.assign({}, it) : TAX.annotate(it);
  delete base._hay; delete base._hot; delete base._doc;
  const isGithub = String(it.source || '').toLowerCase() === 'github';
  const ghCover = isGithub ? githubCoverUrl(it) : '';
  return Object.assign({}, base, {
    summaryClean: decodeEnt(it.summary || it.rawDescription || ''),
    favorite: favSet.has(it.id), installed: isInstalled(it, installedKeys),
    hasCover: !!(ghCover || coverRaw), coverUrl: ghCover || (coverRaw ? '/api/v2/img?u=' + encodeURIComponent(coverRaw) : ''),
    coverFallback: (base.catGroupLabel || it.category || 'MOD').slice(0, 2),
  });
}
function classifiedItems(gameId) {
  const gid = String(gameId || '');
  const key = catalogCacheKey() + '|' + gid;
  if (classifiedCaches.has(key)) return classifiedCaches.get(key).items;
  const arr = allItems(gid).map(it => {
    const t = TAX.classify(it);
    const row = Object.assign({}, it, { catGroup: t.group, catGroupLabel: t.groupLabel, catTags: t.tags });
    row._hay = norm(`${it.title || ''} ${it.author || ''} ${it.summary || ''} ${it.category || ''} ${it.section || ''} ${t.groupLabel || ''} ${(t.tags || []).join(' ')} ${it.gameId || ''} ${it.id || ''} ${it.repo || ''}`);
    row._doc = SEARCH_AI.prepareDoc(it, row);
    row._hot = (Number(it.downloads) || 0) + (Number(it.stars) || 0) * 30;
    return row;
  });
  classifiedCaches.set(key, { items: arr });
  classifiedCache = { key, items: arr };
  while (classifiedCaches.size > 2) { const k = classifiedCaches.keys().next().value; if (k === key) break; classifiedCaches.delete(k); }
  return arr;
}
function sourcePriority(it) {
  const s = String((it && it.source) || '').toLowerCase();
  if (s === 'libertycity') return 0;   /* LibertyCity 社区资源排在最前 */
  if (s === 'github') return 2;        /* GitHub 开源仓库排在各 Mod 社区之后 */
  return 1;
}
function compareItems(a, b, sort) {
  if (sort === 'new') return String(b.updatedAt || b.datePublished || '').localeCompare(String(a.updatedAt || a.datePublished || ''));
  if (sort === 'name') return String(a.title || '').localeCompare(String(b.title || ''), 'zh');
  if (sort === 'stars') return (Number(b.stars) || 0) - (Number(a.stars) || 0) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
  if (sort === 'downloads') return (Number(b.downloads) || 0) - (Number(a.downloads) || 0) || (Number(b.stars) || 0) - (Number(a.stars) || 0);
  /* 最热门：LibertyCity 等成体系的 Mod 社区排在 GitHub 开源仓库前面，避免高星 GitHub 项目霸屏 */
  if (!sort || sort === 'hot') { const pa = sourcePriority(a), pb = sourcePriority(b); if (pa !== pb) return pa - pb; }
  const ha = a._hot != null ? a._hot : (Number(a.downloads) || 0) + (Number(a.stars) || 0) * 30;
  const hb = b._hot != null ? b._hot : (Number(b.downloads) || 0) + (Number(b.stars) || 0) * 30;
  return hb - ha || String(b.updatedAt || b.datePublished || '').localeCompare(String(a.updatedAt || a.datePublished || ''));
}
function sortItems(items, sort) {
  return items.slice().sort((a, b) => compareItems(a, b, sort));
}
function searchMeta(analysis, tr, list, activeOverride) {
  const active = activeOverride != null ? activeOverride : !!(analysis && analysis.active);
  const trInfo = (tr && tr.changed) ? { original: tr.original, translated: tr.translated, translationSource: tr.source || 'local', translationError: tr.error || '' } : {};
  if (!active) return Object.assign({ active: false }, trInfo);
  return Object.assign({
    active: true,
    q: analysis.q,
    summary: analysis.summary || '',
    concepts: (analysis.concepts || []).map(c => ({ key: c.key, label: c.label })),
    expanded: (analysis.expanded || []).slice(0, 8),
    adultIntent: !!analysis.adultIntent,
    relaxed: !!analysis.relaxed,
  }, trInfo);
}
function buildAnalyses(q, searchTranslation) {
  const tr = searchTranslation && typeof searchTranslation === 'object' ? searchTranslation : SEARCH_TRANS.localTranslate(q);
  const primaryQ = (tr && tr.translated) ? String(tr.translated).trim() : String(q || '').trim();
  const origQ = (tr && tr.original) ? String(tr.original).trim() : String(q || '').trim();
  const list = [];
  if (primaryQ) list.push(SEARCH_AI.analyzeQuery(primaryQ, { relaxed: !!(tr && tr.changed) }));
  if (origQ && origQ.toLowerCase() !== primaryQ.toLowerCase()) {
    const o = SEARCH_AI.analyzeQuery(origQ, { relaxed: false });
    if (o && o.active) list.push(o);
  }
  const active = list.some(a => a.active);
  const primary = list[0] || SEARCH_AI.analyzeQuery('');
  return { tr, list, active, primary };
}
function gameCounts() {
  let c = SYNC.cachedGameCounts();
  if (c && c.approx) { try { SYNC.loadHotItems(); c = SYNC.cachedGameCounts(); } catch {} }
  if (c && c.counts && !c.approx) return c.counts;
  const out = {};
  for (const it of allItems()) { const g = it.gameId || 'gta6'; out[g] = (out[g] || 0) + 1; }
  return out;
}
function totalCatalogCount() {
  try { const c = SYNC.cachedGameCounts(); if (c && !c.approx) return c.total || 0; } catch {}
  return allItems().length;
}
// 基础目录（不含同步缓存）：gta6 全量目录 + 多站 seed + 实时缓存
function baseItemsOnly() {
  const map = new Map();
  const add = arr => arr.forEach(it => { if (it && it.id && !map.has(it.id)) map.set(it.id, it); });
  add(gtaItems());
  add(Array.isArray(loadSeed().items) ? loadSeed().items : []);
  add(Array.isArray(loadGameBanana().items) ? loadGameBanana().items : []);
  add(Array.isArray(loadG6M().items) ? loadG6M().items : []);
  const nx = loadNexus();
  add(Array.isArray(nx.items) ? nx.items : []);
  add(Array.isArray(loadLive().items) ? loadLive().items : []);
  return map;
}

// 2.3.2：大游戏（Skyrim 12 万+、Minecraft 8 万+）流式查询。
// 不再把整款游戏的全量条目复制成 classifiedItems（原峰值 800MB~1.2GB），
// 而是逐块解压、即时计算分面、仅保留当前页需要的 Top-K 条目。
function queryStreamingGame(opts) {
  const game = String(opts.game || '');
  const favIds = Array.isArray(opts.favorites) ? opts.favorites : (readJson(path.join(ROOT, 'data', 'v2', 'favorites.json'), { ids: [] }).ids || []);
  const favSet = new Set(favIds);
  const installedKeys = Array.isArray(opts.installedNames) ? opts.installedNames.map(normKey).filter(Boolean) : [];
  const q = String(opts.q || '').trim();
  const built = buildAnalyses(q, opts.searchTranslation);
  const analysis = built.primary; const analyses = built.list; const qActive = built.active; const tr = built.tr;
  const source = String(opts.source || 'all').toLowerCase();
  const group = String(opts.group || opts.catGroup || 'all').toLowerCase();
  const tag = String(opts.tag || 'all');
  const category = String(opts.category || 'all'); const section = String(opts.section || 'all');
  const onlyFav = opts.favorite === '1' || opts.favorite === 'true'; const onlyInstalled = opts.installed === '1' || opts.installed === 'true';
  const onlyCover = opts.cover === '1' || opts.cover === 'true'; const onlyDirect = opts.direct === '1' || opts.direct === 'true';
  const qTokens = []; // 旧版分词保留占位，实际匹配改用 SEARCH_AI
  const sort = opts.sort || 'hot';
  const pageSize = Math.max(12, Math.min(120, Number(opts.pageSize) || 48));
  const page = Math.max(1, Number(opts.page) || 1);
  const start = (page - 1) * pageSize;
  const topK = start + pageSize;

  const groupCounts = {}, tagCounts = {}, sourceCounts = {}, categoryCounts = {}, sectionCounts = {}, gameFacet = {};
  let totalMatches = 0, totalAll = 0, currentGameFacet = 0;

  const cmp = (a, b) => {
    if (qActive && b.rel !== a.rel) return b.rel - a.rel;
    if (sort === 'new') return b.upd.localeCompare(a.upd);
    if (sort === 'name') return String(a.it.title || '').localeCompare(String(b.it.title || ''), 'zh');
    if (sort === 'stars') return (Number(b.it.stars) || 0) - (Number(a.it.stars) || 0) || b.upd.localeCompare(a.upd);
    if (sort === 'downloads') return (Number(b.it.downloads) || 0) - (Number(a.it.downloads) || 0) || (Number(b.it.stars) || 0) - (Number(a.it.stars) || 0);
    { const pa = sourcePriority(a.it), pb = sourcePriority(b.it); if (pa !== pb) return pa - pb; }
    return b.hot - a.hot || b.upd.localeCompare(a.upd);
  };
  const heap = [];
  function heapPush(row) {
    if (heap.length >= topK) {
      if (cmp(row, heap[0]) >= 0) return; // 不如当前最差条目，直接丢弃
      heap[0] = row;
      let i = 0;
      const n = heap.length;
      while (true) {
        const l = i * 2 + 1, r = l + 1; let worst = i;
        if (l < n && cmp(heap[l], heap[worst]) > 0) worst = l;
        if (r < n && cmp(heap[r], heap[worst]) > 0) worst = r;
        if (worst === i) break;
        const t = heap[i]; heap[i] = heap[worst]; heap[worst] = t; i = worst;
      }
      return;
    }
    heap.push(row);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (cmp(heap[i], heap[p]) > 0) { const t = heap[i]; heap[i] = heap[p]; heap[p] = t; i = p; } else break;
    }
  }

  function consider(it) {
    if (!adultAllowed() && (it.adult === true || it.adultContent === true)) return;
    totalAll++;
    const gid = it.gameId || 'gta6';
    if (gid !== game) return;
    const hasCat = !!it.catGroup;
    const tc = hasCat ? null : TAX.classify(it);
    const gc = hasCat ? it.catGroup : tc.group;
    const gl = hasCat ? (it.catGroupLabel || '') : (tc.groupLabel || '');
    const tags = hasCat ? (Array.isArray(it.catTags) ? it.catTags : (tc && tc.tags) || []) : (tc.tags || []);
    const cats = Array.isArray(it.categories) ? it.categories.join(' ') : '';
    const itemCategory = it.category || '其他';
    const sectionVal = it.section || '';
    let rel = 1;
    if (qActive) {
      const ann = Object.assign({}, it, { catGroup: gc, catGroupLabel: gl, catTags: tags, category: itemCategory, section: sectionVal });
      const doc = SEARCH_AI.prepareDoc(it, ann);
      rel = 0;
      for (const an of analyses) { const sc = SEARCH_AI.scoreDoc(doc, an); if (sc > rel) rel = sc; }
      if (!rel) return;
    }
    const src = String(it.source || 'other').toLowerCase();
    const matchSourceOk = !source || source === 'all' || src === source;
    const matchGroupOk = !group || group === 'all' || gc === group;
    const matchTagOk = !tag || tag === 'all' || tags.includes(tag);
    const coverOk = !onlyCover || !!(it.coverFull || it.cover);
    const directOk = !onlyDirect || !!(it.directDownload && it.directDownload !== 'True');
    const favOk = !onlyFav || favSet.has(it.id);
    const instOk = !onlyInstalled || isInstalled(it, installedKeys);
    const matchMiscOk = favOk && instOk && coverOk && directOk;

    if (matchSourceOk && matchMiscOk && matchTagOk) {
      groupCounts[gc] = (groupCounts[gc] || 0) + 1;
      categoryCounts[itemCategory] = (categoryCounts[itemCategory] || 0) + 1;
      if (matchGroupOk) {
        for (const t of tags) tagCounts[t] = (tagCounts[t] || 0) + 1;
        if (sectionVal) sectionCounts[sectionVal] = (sectionCounts[sectionVal] || 0) + 1;
      }
    }
    if (matchMiscOk && matchGroupOk && matchTagOk) sourceCounts[src] = (sourceCounts[src] || 0) + 1;
    if (matchSourceOk && matchMiscOk && matchGroupOk && matchTagOk) currentGameFacet++;

    if (!(matchSourceOk && matchMiscOk && matchGroupOk && matchTagOk)) return;
    if (category && category !== 'all' && String(it.category || '') !== category) return;
    if (section && section !== 'all' && String(it.section || '') !== section) return;
    totalMatches++;
    heapPush({ it, gc, gl, tags, rel, hot: (Number(it.downloads) || 0) + (Number(it.stars) || 0) * 30, upd: String(it.updatedAt || it.datePublished || '') });
  }

  // 同步全量条目流式扫描（不常驻），并记录 id 以便让同步条目覆盖 base 同 id 条目
  const syncSeen = new Set();
  const baseMap = baseItemsOnly();
  for (const id of Array.from(baseMap.keys())) { const it = baseMap.get(id); if ((it.gameId || 'gta6') !== game) baseMap.delete(id); }
  try {
    SYNC.forEachGameItem(game, it => {
      if (!it || !it.id || syncSeen.has(it.id)) return;
      syncSeen.add(it.id);
      if (baseMap.has(it.id)) baseMap.delete(it.id);
      consider(it);
    });
  } catch {}
  for (const it of baseMap.values()) consider(it);

  // 其它游戏的侧栏计数保持原逻辑（基于热索引，条目量很小），当前游戏用流式精确计数覆盖
  try {
    const hotRows = classifiedItems('');
    for (const r of hotRows) {
      const g = r.gameId || 'gta6'; if (g === game) continue;
      const rSource = String(r.source || '').toLowerCase();
      if (source && source !== 'all' && rSource !== source) continue;
      if (group && group !== 'all' && r.catGroup !== group) continue;
      if (tag && tag !== 'all' && !(r.catTags || []).includes(tag)) continue;
      if (onlyFav && !favSet.has(r.id)) continue;
      if (onlyInstalled && !isInstalled(r, installedKeys)) continue;
      if (onlyCover && !(r.coverFull || r.cover)) continue;
      if (onlyDirect && !(r.directDownload && r.directDownload !== 'True')) continue;
      if (qActive) {
        const rd = r._doc || (r._doc = SEARCH_AI.prepareDoc(r));
        let bestScore = 0;
        for (const an of analyses) { const sc = SEARCH_AI.scoreDoc(rd, an); if (sc > bestScore) bestScore = sc; }
        if (bestScore <= 0) continue;
      }
      gameFacet[g] = (gameFacet[g] || 0) + 1;
    }
  } catch {}
  gameFacet[game] = currentGameFacet;

  heap.sort(cmp);
  const pageRows = heap.slice(start, start + pageSize);
  const pageItems = pageRows.map(row => decorate(Object.assign({}, row.it, { catGroup: row.gc, catGroupLabel: row.gl, catTags: row.tags }), favSet, installedKeys));
  return {
    ok: true, items: pageItems, total: totalMatches, totalAll, page, pageSize,
    hasMore: start + pageItems.length < totalMatches, query: q, source, group: group || 'all', tag: tag || 'all', category, section,
    sort, game,
    favorites: favIds, favoriteCount: favIds.length,
    facets: { groups: groupCounts, tags: tagCounts, sources: sourceCounts, categories: categoryCounts, sections: sectionCounts, favorite: favIds.length },
    gameFacet,
    taxonomy: TAX.GROUPS,
    fetchedAt: loadGameBanana().generatedAt || loadSeed().generatedAt || '', totalCatalog: totalAll, fullCatalogTotal: totalCatalogCount(), hot: true, streamed: true,
    search: searchMeta(analysis, tr, analyses, qActive),
    notice: (!totalMatches && game && q) ? 'NO_MATCH' : '',
  };
}

function query(opts) {
  opts = opts || {};
  const game = String(opts.game || '');
  // 2.3.2：大游戏走流式查询，避免整款游戏 10 万级条目常驻内存
  if (game) {
    let syncCount = 0;
    try { const c = SYNC.cachedGameCounts(); syncCount = (c && c.counts && Number(c.counts[game])) || 0; } catch {}
    if (syncCount > 2000) {
      try { return queryStreamingGame(opts); } catch (e) { try { console.error('[query-stream]', e && e.message || e); } catch {} }
    }
  }
  const all = classifiedItems(game);
  const favIds = Array.isArray(opts.favorites) ? opts.favorites : (readJson(path.join(ROOT, 'data', 'v2', 'favorites.json'), { ids: [] }).ids || []);
  const favSet = new Set(favIds);
  const installedKeys = Array.isArray(opts.installedNames) ? opts.installedNames.map(normKey).filter(Boolean) : [];
  const q = String(opts.q || '').trim();
  const built = buildAnalyses(q, opts.searchTranslation);
  const analysis = built.primary; const analyses = built.list; const qActive = built.active; const tr = built.tr;
  const source = String(opts.source || 'all').toLowerCase();
  const group = String(opts.group || opts.catGroup || 'all').toLowerCase();
  const tag = String(opts.tag || 'all');
  const category = String(opts.category || 'all'); const section = String(opts.section || 'all');
  const onlyFav = opts.favorite === '1' || opts.favorite === 'true'; const onlyInstalled = opts.installed === '1' || opts.installed === 'true';
  const onlyCover = opts.cover === '1' || opts.cover === 'true'; const onlyDirect = opts.direct === '1' || opts.direct === 'true';
  const qTokens = [];
  const relCache = new Map();
  const relOf = it => {
    if (!qActive) return 1;
    if (relCache.has(it)) return relCache.get(it);
    const doc = it._doc || (it._doc = SEARCH_AI.prepareDoc(it));
    let score = 0;
    for (const an of analyses) { const sc = SEARCH_AI.scoreDoc(doc, an); if (sc > score) score = sc; }
    relCache.set(it, score);
    return score;
  };
  const matchQ = it => !qActive || relOf(it) > 0;
  const matchGame = it => !game || (it.gameId || 'gta6') === game;
  const matchSource = it => !source || source === 'all' || String(it.source || '').toLowerCase() === source;
  const matchGroup = it => !group || group === 'all' || it.catGroup === group;
  const matchTag = it => !tag || tag === 'all' || (it.catTags || []).includes(tag);
  const matchMisc = it => (!onlyFav || favSet.has(it.id)) && (!onlyInstalled || isInstalled(it, installedKeys)) && (!onlyCover || !!(it.coverFull || it.cover)) && (!onlyDirect || !!(it.directDownload && it.directDownload !== 'True')) && matchQ(it);

  // 条目：全部条件叠加
  let items = all.filter(it => matchGame(it) && matchSource(it) && matchMisc(it) && matchGroup(it) && matchTag(it));
  if (category && category !== 'all') items = items.filter(it => String(it.category || '') === category);
  if (section && section !== 'all') items = items.filter(it => String(it.section || '') === section);
  const sorted = qActive
    ? items.slice().sort((a, b) => (relOf(b) - relOf(a)) || compareItems(a, b, opts.sort || 'hot'))
    : sortItems(items, opts.sort || 'hot');
  let finalSorted = sorted;
  // 全部游戏视图的「跨游戏精选」：每个游戏先按热度排，再轮转穿插，避免下载量最大的 Minecraft 淹没其它游戏
  if (!qActive && (!opts.sort || opts.sort === 'hot') && !game) {
    const buckets = new Map();
    for (const it of sorted) { const g = it.gameId || 'gta6'; if (!buckets.has(g)) buckets.set(g, []); buckets.get(g).push(it); }
    const arr = []; let added = true;
    while (added) { added = false; for (const g of ['gta6', ...Array.from(buckets.keys()).filter(k => k !== 'gta6')]) { const b = buckets.get(g); if (b && b.length) { arr.push(b.shift()); added = true; } } }
    finalSorted = arr;
  }

  // 分面统计：每个维度统计时不受自身维度筛选影响，保证可以切换到其它选项
  const groupCounts = {}, tagCounts = {}, sourceCounts = {}, categoryCounts = {}, sectionCounts = {};
  const scopeForGroups = all.filter(it => matchGame(it) && matchSource(it) && matchMisc(it) && matchTag(it));
  for (const it of scopeForGroups) {
    groupCounts[it.catGroup] = (groupCounts[it.catGroup] || 0) + 1;
    const c = it.category || '其他'; categoryCounts[c] = (categoryCounts[c] || 0) + 1;
  }
  for (const it of scopeForGroups.filter(it => matchGroup(it))) for (const t of (it.catTags || [])) tagCounts[t] = (tagCounts[t] || 0) + 1;
  const scopeForSources = all.filter(it => matchGame(it) && matchMisc(it) && matchGroup(it) && matchTag(it));
  for (const it of scopeForSources) { const s = String(it.source || 'other').toLowerCase(); sourceCounts[s] = (sourceCounts[s] || 0) + 1; }
  const scopeForGames = all.filter(it => matchSource(it) && matchMisc(it) && matchGroup(it) && matchTag(it));
  const gameFacet = {};
  for (const it of scopeForGames) { const g = it.gameId || 'gta6'; gameFacet[g] = (gameFacet[g] || 0) + 1; }
  for (const it of scopeForGroups.filter(it => matchGroup(it))) { const sec = it.section || ''; if (sec) sectionCounts[sec] = (sectionCounts[sec] || 0) + 1; }

  const pageSize = Math.max(12, Math.min(120, Number(opts.pageSize) || 48));
  const page = Math.max(1, Number(opts.page) || 1);
  const start = (page - 1) * pageSize;
  const pageItems = finalSorted.slice(start, start + pageSize).map(it => decorate(it, favSet, installedKeys));
  return {
    ok: true, items: pageItems, total: finalSorted.length, totalAll: all.length, page, pageSize,
    hasMore: start + pageItems.length < finalSorted.length, query: q, source, group: group || 'all', tag: tag || 'all', category, section,
    sort: opts.sort || 'hot', game,
    favorites: favIds, favoriteCount: favIds.length,
    facets: { groups: groupCounts, tags: tagCounts, sources: sourceCounts, categories: categoryCounts, sections: sectionCounts, favorite: favIds.length },
    gameFacet,
    taxonomy: TAX.GROUPS,
    fetchedAt: loadGameBanana().generatedAt || loadSeed().generatedAt || '', totalCatalog: all.length, fullCatalogTotal: totalCatalogCount(), hot: true,
    search: searchMeta(analysis, tr, analyses, qActive),
    notice: (!finalSorted.length && game && q) ? 'NO_MATCH' : '',
  };
}
function findItem(id) {
  const hit = allItems().find(x => x.id === id);
  if (hit) return hit;
  try { return SYNC.findAnyItem(id); } catch { return null; }
}
function invalidate() { seedCache = null; liveCache = null; gbCache = null; g6mCache = null; nexusCache = null; cacheVersion++; mergedCaches.clear(); classifiedCaches.clear(); mergedCache = { key: '', items: [] }; classifiedCache = { key: '', items: [] }; }
function gameItems(gameId) { return allItems(gameId).filter(it => (it.gameId || 'gta6') === gameId); }
function liveStats() { const live = loadLive(); return { count: (live.items || []).length, updatedAt: live.updatedAt || '' }; }

module.exports = { configure, allItems, classifiedItems, query, findItem, gameCounts, gameItems, invalidate, liveStats, totalCatalogCount, githubCoverUrl, _seedFile: SEED_FILE };