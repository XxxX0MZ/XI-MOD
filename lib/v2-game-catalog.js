'use strict';
/**
 * XI MOD 2.3.4 · 添加游戏搜索目录
 * - 内置 / 自定义 / 已移除游戏：真实封面、类型、年份、安装状态
 * - GameBanana 公开游戏总表（catalog/gamebanana-games.seed.json）：仅名称与分区 ID，不伪造封面/类型/下载量
 * - Steam 在线搜索：复用现有官方商店搜索，返回真实官方竖版封面、类型、年份与开发商
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const GB_SEED = path.join(ROOT, 'catalog', 'gamebanana-games.seed.json');
const PAGE_SIZE_DEFAULT = 24;
const MAX_PAGE_SIZE = 48;

let gbCache = null;
function normText(s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
function normKey(s) { return normText(s).replace(/[^a-z0-9]+/g, ''); }

function loadGameBanana() {
  if (gbCache) return gbCache;
  const raw = (() => { try { return JSON.parse(fs.readFileSync(GB_SEED, 'utf8')); } catch { return null; } })();
  const seenId = new Set();
  const seenName = new Set();
  const out = [];
  for (const g of (raw && Array.isArray(raw.games) ? raw.games : [])) {
    const id = String(g && g.id != null ? g.id : '').trim();
    const name = String(g && g.name ? g.name : '').trim();
    if (!id || !name || seenId.has(id)) continue;
    const nk = normKey(name);
    if (!nk || seenName.has(nk)) continue;
    seenId.add(id); seenName.add(nk);
    out.push({ id, name, norm: normText(name), key: nk });
  }
  gbCache = out;
  return gbCache;
}

function matchScore(item, q, tokens) {
  if (!q) return 1;
  const qn = normText(q);
  const name = normText(item.name);
  const short = normText(item.short);
  const extra = normText([(item.genres || []).join(' '), item.year || '', item.tagline || '', item.gbId || '', item.steamAppId || ''].join(' '));
  const hay = name + ' ' + short + ' ' + extra;
  if (name === qn || short === qn) return 120;
  const prefix = (name.startsWith(qn) ? 100 : 0) || (short.startsWith(qn) ? 98 : 0);
  if (prefix) return prefix;
  const wordPrefix = new RegExp('(^|[^a-z0-9])' + qn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(name) ? 86 : 0;
  if (wordPrefix) return wordPrefix;
  if (name.includes(qn) || short.includes(qn)) return 72;
  if (tokens.length && tokens.every(t => hay.includes(t))) return 56;
  if (extra.includes(qn)) return 40;
  return 0;
}

async function findSteamInstallDir(appid) {
  const id = String(appid || '').replace(/[^0-9]/g, '');
  if (!id) return '';
  const drives = ['C:', 'D:', 'E:', 'F:', 'G:', 'H:', 'I:', 'J:'];
  const roots = new Set();
  const addRoot = (p) => { if (p) roots.add(path.resolve(p)); };
  for (const d of drives) {
    for (const rel of ['Steam\\steamapps', 'SteamLibrary\\steamapps', 'Program Files (x86)\\Steam\\steamapps', 'Program Files\\Steam\\steamapps', 'Games\\Steam\\steamapps', 'SteamLibrary\\Steam\\steamapps']) {
      const p = path.join(d + path.sep, rel);
      try { if (fs.existsSync(path.join(p, 'common')) || fs.existsSync(p)) addRoot(p); } catch {}
    }
  }
  // libraryfolders.vdf 里登记的其它库目录
  for (const sa of [...roots]) {
    try {
      const vdf = path.join(sa, 'libraryfolders.vdf');
      if (!fs.existsSync(vdf)) continue;
      const txt = fs.readFileSync(vdf, 'utf8');
      const re = /"path"\s+"([^"]+)"/g; let m;
      while ((m = re.exec(txt))) {
        const p = path.join(m[1].replace(/\\\\/g, '\\'), 'steamapps');
        try { if (fs.existsSync(p)) addRoot(p); } catch {}
      }
    } catch {}
  }
  for (const sa of roots) {
    try {
      const mf = path.join(sa, 'appmanifest_' + id + '.acf');
      if (!fs.existsSync(mf)) continue;
      const txt = fs.readFileSync(mf, 'utf8');
      const md = /"installdir"\s+"([^"]+)"/.exec(txt);
      if (!md) continue;
      const dir = path.join(sa, 'common', md[1]);
      try { if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) return dir; } catch {}
    } catch {}
  }
  return '';
}

function sortItems(list, sort) {
  const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'en', { sensitivity: 'base', numeric: true });
  const arr = list.slice();
  if (sort === 'name') arr.sort(byName);
  else if (sort === 'name_desc') arr.sort((a, b) => byName(b, a));
  else if (sort === 'year') arr.sort((a, b) => (parseInt(b.year, 10) || 0) - (parseInt(a.year, 10) || 0) || byName(a, b));
  else arr.sort((a, b) => {
    if ((b._score || 0) !== (a._score || 0)) return (b._score || 0) - (a._score || 0);
    if (!!b.installed !== !!a.installed) return Number(!!b.installed) - Number(!!a.installed);
    if (!!b.inLibrary !== !!a.inLibrary) return Number(!!b.inLibrary) - Number(!!a.inLibrary);
    if (!!a.hidden !== !!b.hidden) return Number(!!a.hidden) - Number(!!b.hidden);
    return byName(a, b);
  });
  return arr;
}

function countStatusAndGenres(list) {
  const status = { all: list.length, library: 0, installed: 0, notlib: 0, hidden: 0 };
  const gmap = new Map();
  for (const it of list) {
    if (it.hidden) status.hidden++;
    if (it.inLibrary) status.library++;
    if (it.installed && it.inLibrary) status.installed++;
    if (!it.inLibrary && !it.hidden) status.notlib++;
    for (const g of (it.genres || [])) {
      const name = String(g || '').trim(); if (!name) continue;
      gmap.set(name, (gmap.get(name) || 0) + 1);
    }
  }
  const genres = [...gmap.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh'));
  return { status, genres };
}

function applyStatusGenre(list, status, genre) {
  let out = list;
  if (status === 'library') out = out.filter(x => x.inLibrary);
  else if (status === 'installed') out = out.filter(x => x.installed && x.inLibrary);
  else if (status === 'notlib') out = out.filter(x => !x.inLibrary && !x.hidden);
  else if (status === 'hidden') out = out.filter(x => x.hidden);
  if (genre) out = out.filter(x => (x.genres || []).includes(genre));
  return out;
}

function pageResult(ctx, base, opts) {
  const total0 = base.length;
  const scored = base.map(it => {
    const score = matchScore(it, opts.q, opts.tokens);
    return score > 0 ? { ...it, _score: it._score != null ? it._score + score : score } : null;
  }).filter(Boolean);
  const facetsBase = opts.source === 'steam' ? scored : scored;
  const fac = countStatusAndGenres(facetsBase);
  const sourceTotals = ctx.sourceTotals || {};
  const filtered = applyStatusGenre(scored, opts.status, opts.genre);
  const sorted = sortItems(filtered, opts.sort);
  const pageSize = Math.max(6, Math.min(MAX_PAGE_SIZE, parseInt(opts.pageSize, 10) || PAGE_SIZE_DEFAULT));
  const total = sorted.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.max(1, Math.min(totalPages, parseInt(opts.page, 10) || 1));
  const items = sorted.slice((page - 1) * pageSize, page * pageSize).map(({ _score, _steamMatched, ...rest }) => rest);
  const sq = Object.assign({ attempted: false, ok: true, count: 0, merged: 0, error: '' }, opts.steamQuery || {});
  if (opts.source === 'all' && sq.attempted) {
    const visibleOnline = filtered.filter(x => x.kind === 'steam' || x.kind === 'online').length;
    sq.merged = visibleOnline;
    sq.local = Math.max(0, total - visibleOnline);
  }
  if (sourceTotals) sourceTotals.steamOnline = sq.merged || 0;
  return {
    ok: true, q: opts.q, source: opts.source, status: opts.status, genre: opts.genre, sort: opts.sort,
    page, pageSize, totalPages, total, totalAll: total0, items,
    facets: { status: fac.status, genres: fac.genres, sourceTotals: sourceTotals, steamOnline: sq.merged || 0 },
    prompt: opts.prompt || '',
    steamQuery: sq,
  };
}

function steamItemsFromResponse(res, libraryItems, scoreBase) {
  return (Array.isArray(res && res.items) ? res.items : []).map((it, i) => {
    const appid = String(it.appid || '');
    const provider = it.provider === 'cheapshark' ? 'cheapshark' : 'steam';
    const isCheap = provider === 'cheapshark';
    const numericApp = /^\d+$/.test(appid);
    const existing = numericApp ? (libraryItems || []).find(x => x.steamAppId && String(x.steamAppId) === appid) : null;
    if (existing) return { ...existing, _score: scoreBase - i, _steamMatched: true };
    const devs = Array.isArray(it.developers) ? it.developers.filter(Boolean) : [];
    return {
      key: (isCheap ? 'online:' : 'steam:') + appid, kind: (isCheap ? 'online' : 'steam'), id: (isCheap ? 'online_' : 'steam_') + appid, steamAppId: numericApp ? appid : '', existingId: '', provider,
      name: it.name || ('Steam App ' + appid), short: it.short || it.name || ('Steam App ' + appid),
      cover: it.cover || '', coverRaw: '', palette: it.palette || null,
      genres: Array.isArray(it.genres) ? it.genres : [], year: it.year || '', tagline: it.tagline || (devs.length ? devs.join(' / ') : (isCheap ? 'CheapShark 商城价格库' : 'Steam 商店游戏')),
      source: (isCheap ? 'cheapshark' : 'steam'), provider, inLibrary: false, hidden: false, installed: false, calibrated: false, modCount: 0, catalogCount: 0,
      storeUrl: it.storeUrl || (numericApp ? ('https://store.steampowered.com/app/' + appid + '/') : ''),
      developers: devs, addPayload: { short: it.short || it.name, tagline: it.tagline || '', genres: it.genres || [], year: it.year || '', cover: it.cover || '', palette: it.palette || undefined, steamAppId: numericApp ? appid : undefined, sources: isCheap ? { cheapshark: it.cheapId || appid } : { steam: appid } },
      _score: scoreBase - i, _steamMatched: false,
    };
  });
}

async function searchCatalog(params, ctx) {
  const q = String(params.q || '').trim();
  const qNorm = normText(q);
  const tokens = qNorm ? qNorm.split(/\s+/).filter(Boolean) : [];
  const source = ['all', 'library', 'gamebanana', 'steam'].includes(params.source) ? params.source : 'all';
  const status = ['all', 'library', 'installed', 'notlib', 'hidden'].includes(params.status) ? params.status : 'all';
  const genre = String(params.genre || '').trim();
  const sort = ['smart', 'name', 'name_desc', 'year'].includes(params.sort) ? params.sort : 'smart';
  const opts = { q, tokens, source, status, genre, sort, page: params.page, pageSize: params.pageSize };

  if (source === 'steam') {
    const libraryItems = ctx.libraryItems || [];
    if (!q) {
      return {
        ok: true, q: '', source: 'steam', status, genre, sort, page: 1, pageSize: PAGE_SIZE_DEFAULT, totalPages: 1, total: 0,
        totalAll: 0, items: [],
        facets: { status: { all: 0, library: 0, installed: 0, notlib: 0, hidden: 0 }, genres: [], sourceTotals: ctx.sourceTotals || {} },
        prompt: '在上方输入游戏名（如 Cyberpunk 2077、Elden Ring）或粘贴 Steam 商店链接，实时搜索 Steam 商店并直接加入游戏库。',
        steamQuery: { attempted: false, ok: true, count: 0, merged: 0, error: '' },
      };
    }
    let res;
    try { res = await ctx.steamSearch(q); }
    catch (e) { throw new Error('Steam 在线搜索失败：' + (e && e.message ? e.message : String(e))); }
    const steamItems = steamItemsFromResponse(res, libraryItems, 200);
    return pageResult(ctx, steamItems, { ...opts, source: 'steam', steamQuery: { attempted: true, ok: true, count: steamItems.length, merged: steamItems.length, error: '', provider: res.provider || 'steam', via: res.via || '', steamError: res.steamError || '' } });
  }

  const libraryItems = (ctx.libraryItems || []).map(it => ({ ...it }));
  const libGbIds = new Set(libraryItems.map(x => String((x.sources && x.sources.gamebanana) || x.gbId || '')).filter(Boolean));
  const libNames = new Map();
  for (const it of libraryItems) {
    for (const k of [normKey(it.name), normKey(it.short)].filter(Boolean)) {
      if (!libNames.has(k)) libNames.set(k, it.id);
    }
  }
  // 名称与 GameBanana 分区名不一致的已核验对应（与 lib/v2-source-sync.js 保持一致）
  const aliasMap = { 'minecraftjavaedition': 'minecraft', 'minecraft': 'minecraft', 'playerunknownsbattlegrounds': 'pubg' };
  for (const [k, id] of Object.entries(aliasMap)) if (!libNames.has(k)) libNames.set(k, id);

  const gbItems = [];
  if (source === 'all' || source === 'gamebanana') {
    for (const g of loadGameBanana()) {
      if (libGbIds.has(g.id)) continue;
      if (libNames.has(g.key)) continue; // 已在游戏库（含隐藏）里的同名游戏不重复展示
      gbItems.push({
        key: 'gb:' + g.id, kind: 'gamebanana', id: 'gb_' + g.id, gbId: g.id, existingId: '',
        name: g.name, short: g.name, cover: '', coverRaw: '', palette: null,
        genres: [], year: '', tagline: 'GameBanana 公开游戏分区 #' + g.id,
        source: 'gamebanana', inLibrary: false, hidden: false, installed: false, calibrated: false, modCount: 0, catalogCount: 0,
        addPayload: { short: g.name, tagline: 'GameBanana 目录游戏 · 按需精校', genres: [], year: '', cover: '', sources: { gamebanana: g.id } },
      });
    }
  }

  // 2.3.5：默认「全部来源」不再只搜本地 4,946 条索引。
  // 用户输入关键词时，同时实时调用 Steam 官方商店搜索并合并结果；Steam 失败则如实显示错误，不伪装成功。
  const steamQuery = { attempted: false, ok: true, count: 0, merged: 0, error: '', provider: '', via: '', steamError: '' };
  let steamItems = [];
  if (source === 'all' && q) {
    steamQuery.attempted = true;
    try {
      const res = await ctx.steamSearch(q);
      steamQuery.provider = res.provider || 'steam';
      steamQuery.via = res.via || '';
      if (res.steamError) steamQuery.steamError = res.steamError;
      const mapped = steamItemsFromResponse(res, libraryItems, 1);
      // 已在游戏库的由 libraryItems 展示；去掉在线返回里重复命中的库内条目
      steamItems = mapped.filter(it => !it._steamMatched && !libNames.has(normKey(it.name)) && !libNames.has(normKey(it.short)));
      steamQuery.count = steamItems.length;
    } catch (e) {
      steamQuery.ok = false;
      steamQuery.error = (e && e.message ? e.message : String(e)) || '未知错误';
    }
  }
  if (source === 'all') steamQuery.merged = steamItems.length;
  // 同一款游戏如果 Steam 在线结果已拿到真实封面/类型/年份/AppID，就优先展示 Steam 条目，不让 GameBanana 的占位卡重复占位
  const steamNameKeys = new Set(steamItems.flatMap(it => [normKey(it.name), normKey(it.short)]).filter(Boolean));
  const gbMerged = source === 'all' ? gbItems.filter(g => !steamNameKeys.has(normKey(g.name)) && !steamNameKeys.has(normKey(g.short))) : gbItems;

  const base = [], sourceTotals = {};
  if (source === 'all') {
    // 本地库与 Steam 条目同权重（Steam 排在同匹配度的 GameBanana 占位条目前，库内游戏再凭已安装/已入库优先）
    base.push(...libraryItems.map(it => ({ ...it, _score: 1 })), ...steamItems, ...gbMerged);
  } else if (source === 'library') base.push(...libraryItems);
  else if (source === 'gamebanana') base.push(...gbItems);
  sourceTotals.all = (ctx.sourceTotals && ctx.sourceTotals.all) || base.length;
  sourceTotals.library = libraryItems.length;
  sourceTotals.gamebanana = (ctx.sourceTotals && ctx.sourceTotals.gamebanana) || gbItems.length;
  sourceTotals.steamOnline = steamQuery.merged;
  return pageResult(ctx, base, { ...opts, source, prompt: '', steamQuery });
}

function sourceTotalsFor(libraryItems) {
  const libItems = libraryItems || [];
  const libGbIds = new Set(libItems.map(x => String((x.sources && x.sources.gamebanana) || x.gbId || '')).filter(Boolean));
  const libNames = new Set();
  for (const it of libItems) for (const k of [normKey(it.name), normKey(it.short)].filter(Boolean)) libNames.add(k);
  for (const k of ['minecraftjavaedition', 'minecraft', 'playerunknownsbattlegrounds']) libNames.add(k);
  let gbCount = 0;
  for (const g of loadGameBanana()) { if (libGbIds.has(g.id) || libNames.has(g.key)) continue; gbCount++; }
  return { all: libItems.length + gbCount, library: libItems.length, gamebanana: gbCount };
}

module.exports = { searchCatalog, findSteamInstallDir, loadGameBanana, sourceTotalsFor, PAGE_SIZE_DEFAULT };