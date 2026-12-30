'use strict';
/*
 * VI MOD 2.0.2 extensions: 库内推荐、收藏、封面色焦点、Steam 解析、对比度、图片缓存、Steam 联网搜索
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const https = require('https');
const crypto = require('crypto');
const { URL } = require('url');
const S = require('./store');
const CATALOG = require('./catalog');
const LCAT = require('./v2-library-catalog');
const TAX = require('./v2-taxonomy');

const V2_DIR = path.join(S.dirs.data, 'v2');
const IMG_CACHE_DIR = path.join(V2_DIR, 'cache', 'img');
const FAV_FILE = path.join(V2_DIR, 'favorites.json');
const COVER_PREFS_FILE = path.join(V2_DIR, 'cover-prefs.json');
const GAME_PREFS_FILE = path.join(V2_DIR, 'game-prefs.json');
const PALETTES_FILE = path.join(V2_DIR, 'palettes.json');
const LIGHTCACHE_FILE = path.join(V2_DIR, 'launcher-report.json');
[IMG_CACHE_DIR].forEach(d => { try { fs.mkdirSync(d, { recursive: true }); } catch {} });

function readJson(file, def) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return def; } }
function writeJson(file, obj) { try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(obj, null, 2), 'utf8'); } catch {} }
function nowIso() { return new Date().toISOString(); }
function sha1(s) { return crypto.createHash('sha1').update(String(s)).digest('hex'); }
function pub(obj) { return JSON.parse(JSON.stringify(obj)); }

/* ------------------------- 颜色与对比度 ------------------------- */
function normalizeHex(hex) {
  let h = String(hex || '').trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return '#' + h.toLowerCase();
}
function relLum(hex) {
  const h = normalizeHex(hex); if (!h) return 0;
  const rgb = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function contrastRatio(a, b) { const l1 = relLum(a), l2 = relLum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); }
function mix(hex, target, t) {
  const h = normalizeHex(hex) || '#ffffff', g = normalizeHex(target) || '#ffffff';
  const ch = i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - t) + parseInt(g.slice(i, i + 2), 16) * t);
  return '#' + [1, 3, 5].map(i => ch(i).toString(16).padStart(2, '0')).join('');
}
function ensureContrast(hex, against, min) {
  let c = normalizeHex(hex) || '#e8c08a'; const bgL = relLum(against);
  min = min || 4.5;
  if (contrastRatio(c, against) >= min) return c;
  // 朝更亮或更暗的方向混合，保留色相感
  const target = bgL < 0.4 ? '#ffffff' : '#000000';
  for (let i = 1; i <= 20; i++) {
    const next = mix(c, target, i / 20);
    if (contrastRatio(next, against) >= min) return next;
  }
  return target;
}
function normalizePalette(pal) {
  if (!pal) return pal;
  const fixed = { ...pal };
  const deep = normalizeHex(pal.deep) || '#0a0a0f';
  fixed.primary = ensureContrast(pal.primary, deep, 4.5);
  fixed.secondary = ensureContrast(pal.secondary, deep, 3.2);
  fixed.accent = ensureContrast(pal.accent, deep, 3.2);
  fixed.onPrimary = ensureContrast(pal.onPrimary || '#0b0b10', fixed.primary, 4.5);
  return fixed;
}
function paletteReport(pal) {
  const deep = normalizeHex(pal.deep) || '#0a0a0f';
  return {
    primaryOnDeep: +contrastRatio(pal.primary, deep).toFixed(2),
    secondaryOnDeep: +contrastRatio(pal.secondary, deep).toFixed(2),
    accentOnDeep: +contrastRatio(pal.accent, deep).toFixed(2),
    onPrimaryOnPrimary: +contrastRatio(pal.onPrimary || '#111111', pal.primary).toFixed(2),
    min: 4.5,
  };
}

/* ------------------------- 收藏 / 封面偏好 / 游戏偏好 ------------------------- */
function loadFavorites() { const v = readJson(FAV_FILE, { ids: [] }); return Array.isArray(v.ids) ? v.ids : []; }
function toggleFavorite(id) {
  id = String(id || '').trim(); if (!id) throw new Error('缺少 Mod id');
  const ids = loadFavorites(); const i = ids.indexOf(id); let on;
  if (i >= 0) { ids.splice(i, 1); on = false; } else { ids.unshift(id); on = true; }
  writeJson(FAV_FILE, { ids: ids.slice(0, 2000), updatedAt: nowIso() });
  return { ok: true, id, favorite: on, total: ids.length };
}
function loadCoverPrefs() { const v = readJson(COVER_PREFS_FILE, {}); return v && typeof v === 'object' ? v : {}; }
function saveCoverPref(gameId, prefs) {
  if (!gameId) throw new Error('缺少游戏 id');
  const all = loadCoverPrefs(); const cur = { ...(all[gameId] || {}) };
  if (prefs.pos !== undefined) {
    const p = String(prefs.pos || '50% 50%').trim();
    const m = /^(\d{1,3}(?:\.\d+)?)%\s+(\d{1,3}(?:\.\d+)?)%$/.exec(p);
    if (!m) throw new Error('焦点格式应为「50% 35%」');
    cur.pos = Math.min(100, Number(m[1])) + '% ' + Math.min(100, Number(m[2])) + '%';
  }
  if (prefs.custom !== undefined) {
    const c = String(prefs.custom || '').trim();
    if (c && !/^(https?:\/\/|\/)/i.test(c)) throw new Error('自定义封面必须是 http/https 链接或站内路径');
    if (c) cur.custom = c; else delete cur.custom;
  }
  if (prefs.zoom !== undefined) cur.zoom = Math.max(100, Math.min(180, Number(prefs.zoom) || 100));
  cur.updatedAt = nowIso();
  all[gameId] = cur; writeJson(COVER_PREFS_FILE, all);
  return { ok: true, prefs: cur };
}
function loadGamePrefs() { const v = readJson(GAME_PREFS_FILE, { favorites: [], recent: [] }); return { favorites: Array.isArray(v.favorites) ? v.favorites : [], recent: Array.isArray(v.recent) ? v.recent : [] }; }
function saveGamePrefs(v) { writeJson(GAME_PREFS_FILE, v); return v; }
function toggleGameFavorite(id) {
  id = String(id || '').trim(); if (!id) throw new Error('缺少游戏 id');
  const v = loadGamePrefs(); const i = v.favorites.indexOf(id); let on;
  if (i >= 0) { v.favorites.splice(i, 1); on = false; } else { v.favorites.unshift(id); on = true; }
  saveGamePrefs(v); return { ok: true, id, favorite: on, prefs: v };
}
function markRecent(id) {
  if (!id) return;
  const v = loadGamePrefs(); v.recent = [id, ...v.recent.filter(x => x !== id)].slice(0, 12); saveGamePrefs(v);
}
function loadPalettes() { const v = readJson(PALETTES_FILE, {}); return v && typeof v === 'object' ? v : {}; }
function savePaletteFix(id, palette) {
  const fixed = normalizePalette(palette); const all = loadPalettes(); all[id] = fixed; writeJson(PALETTES_FILE, all);
  return { ok: true, id, palette: fixed, report: paletteReport(fixed) };
}

/* ------------------------- 封面来源说明 ------------------------- */
const COVER_CREDITS = {
  gta6: { source: 'Rockstar Games 官方 GTA VI 标准版主视觉（拼贴）', license: '官方宣传素材，版权归 Rockstar Games 所有；仅用于游戏库封面展示', url: 'https://www.rockstargames.com/VI' },
  cyberpunk: { source: 'Steam 官方商店竖版封面（appid 1091500）', license: '官方商店素材，版权归 CD PROJEKT RED 所有', url: 'https://store.steampowered.com/app/1091500/' },
  elden: { source: 'Steam 官方商店竖版封面（appid 1245620）', license: '官方商店素材，版权归 FromSoftware / Bandai Namco 所有', url: 'https://store.steampowered.com/app/1245620/' },
  minecraft: { source: 'Minecraft 官方主视觉 Key Art', license: '官方宣传素材，版权归 Mojang / Microsoft 所有', url: 'https://www.minecraft.net/' },
  rdr2: { source: 'Steam 官方商店竖版封面（appid 1174180）', license: '官方商店素材，版权归 Rockstar Games 所有', url: 'https://store.steampowered.com/app/1174180/' },
  skyrim: { source: 'Steam 官方商店竖版封面（appid 489830）', license: '官方商店素材，版权归 Bethesda Softworks 所有', url: 'https://store.steampowered.com/app/489830/' },
  stardew: { source: 'Steam 官方商店竖版封面（appid 413150）', license: '官方商店素材，版权归 ConcernedApe 所有', url: 'https://store.steampowered.com/app/413150/' },
  bg3: { source: 'Steam 官方商店竖版封面（appid 1086940）', license: '官方商店素材，版权归 Larian Studios 所有', url: 'https://store.steampowered.com/app/1086940/' },
  mass_effect: { source: 'Steam 官方商店竖版封面（appid 1328670）', license: '官方商店素材，版权归 Electronic Arts / BioWare 所有', url: 'https://store.steampowered.com/app/1328670/' },
  gow: { source: 'Steam 官方商店竖版封面（appid 2322010）', license: '官方商店素材，版权归 Santa Monica Studio / PlayStation 所有', url: 'https://store.steampowered.com/app/2322010/' },
  witcher: { source: 'Steam 官方商店竖版封面（appid 292030）', license: '官方商店素材，版权归 CD PROJEKT RED 所有', url: 'https://store.steampowered.com/app/292030/' },
  wukong: { source: 'Steam 官方商店竖版封面（appid 2358720）', license: '官方商店素材，版权归 Game Science 所有', url: 'https://store.steampowered.com/app/2358720/' },
};

/* ------------------------- 图片代理缓存 ------------------------- */
function isPrivateHost(host) {
  return require('./util').isPrivateIp(String(host || '').replace(/^\[|\]$/g, ''));
}
async function safeImageUrl(raw) {
  let u;
  try { u = await require('./util').assertPublicHttpUrl(raw); } catch (e) { throw new Error(e.message || '无效图片地址'); }
  return u;
}
const imgInflight = new Map();
const imgDidFail = new Map();
async function fetchImageCached(rawUrl, maxBytes, redirects) {
  redirects = redirects || 0;
  const u = await safeImageUrl(rawUrl);
  const key = sha1(u.href);
  let metaFile = path.join(IMG_CACHE_DIR, key + '.meta.json'), dataFile = path.join(IMG_CACHE_DIR, key + '.bin');
  const meta = readJson(metaFile, null);
  if (meta && fs.existsSync(dataFile)) {
    const age = Date.now() - new Date(meta.fetchedAt || 0).getTime();
    if (age < 14 * 24 * 3600 * 1000) {
      return { file: dataFile, type: meta.type || 'image/jpeg', size: meta.size || 0, cacheHit: true };
    }
  }
  const fc = imgDidFail.get(u.href);
  if (fc && fc.until > Date.now()) throw new Error(fc.msg);
  if (imgInflight.has(u.href)) return imgInflight.get(u.href);
  const task = (async () => {
    // 用 Node 内置 fetch（undici）：直连部分 CDN 时比 https.get 更稳定，也自动解压 br/gzip
    const ctrl = new AbortController();
    const timer = setTimeout(() => { try { ctrl.abort(); } catch {} }, 20000);
    try {
      const res = await fetch(u.href, {
        redirect: 'manual', signal: ctrl.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
          'Accept': 'image/avif,image/webp,image/*,*/*;q=0.8', 'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get('location'); try { await res.body?.cancel(); } catch {}
        if (!loc) throw new Error('图片源重定向缺少 Location');
        if (redirects >= 4) throw new Error('图片源重定向次数过多');
        return await fetchImageCached(new URL(loc, u.href).href, maxBytes, redirects + 1);
      }
      if (res.status >= 400) { try { await res.body?.cancel(); } catch {} throw new Error('图片源返回 HTTP ' + res.status); }
      const type = String(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() || 'image/jpeg';
      if (!/^image\/(jpeg|jpg|png|webp|gif|avif|bmp|x-icon|vnd\.microsoft\.icon)$/i.test(type)) { try { await res.body?.cancel(); } catch {} throw new Error('来源不是受支持的图片：' + type); }
      const max = maxBytes || 12 * 1024 * 1024;
      const lenHint = Number(res.headers.get('content-length') || 0);
      if (lenHint && lenHint > max) { try { await res.body?.cancel(); } catch {} throw new Error('图片体积超过 12MB 上限'); }
      const ab = await res.arrayBuffer();
      const buf = Buffer.from(ab);
      if (buf.length > max) throw new Error('图片体积超过 12MB 上限');
      if (!buf.length) throw new Error('图片源返回空内容');
      fs.mkdirSync(IMG_CACHE_DIR, { recursive: true });
      fs.writeFileSync(dataFile, buf);
      writeJson(metaFile, { url: u.href, type, size: buf.length, fetchedAt: nowIso() });
      return { file: dataFile, type, size: buf.length, cacheHit: false };
    } catch (e) {
      if (e && e.name === 'AbortError') throw new Error('图片拉取超时（20 秒）');
      throw e;
    } finally { clearTimeout(timer); }
  })();
  imgInflight.set(u.href, task);
  try { return await task; } catch (e) { imgDidFail.set(u.href, { until: Date.now() + 10 * 60 * 1000, msg: (e && e.message) || '图片拉取失败' }); throw e; } finally { imgInflight.delete(u.href); }
}
function imgCacheStats() {
  let files = 0, bytes = 0;
  try { for (const f of fs.readdirSync(IMG_CACHE_DIR)) { if (/\.bin$/.test(f)) { files++; bytes += fs.statSync(path.join(IMG_CACHE_DIR, f)).size; } } } catch {}
  return { files, bytes };
}

/* ------------------------- 库内推荐 ------------------------- */
function norm(s) { return String(s || '').toLowerCase().replace(/&[a-z0-9#]+;/gi, ' ').replace(/[^a-z0-9\u4e00-\u9fa5]+/g, ''); }
function decodeEnt(s) { return String(s || '').replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
function normKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
function isInstalled(item, installedKeys) {
  if (!installedKeys || !installedKeys.length) return false;
  const t = normKey(item.title || item.name); if (t.length < 4) return false;
  return installedKeys.some(k => k && k.length >= 4 && (k.includes(t) || t.includes(k)));
}
function decorateItem(it, favSet, installedKeys) {
  const coverRaw = it.coverFull || it.cover || '';
  const base = TAX.annotate(it);
  const isGithub = String(it.source || '').toLowerCase() === 'github';
  const ghCover = isGithub ? LCAT.githubCoverUrl(it) : '';
  return {
    ...base,
    summaryClean: decodeEnt(it.summary || it.rawDescription || ''),
    favorite: favSet.has(it.id),
    installed: isInstalled(it, installedKeys),
    hasCover: !!(ghCover || coverRaw),
    coverUrl: ghCover || (coverRaw ? '/api/v2/img?u=' + encodeURIComponent(coverRaw) : ''),
    coverFallback: (base.catGroupLabel || it.category || 'MOD').slice(0, 2),
  };
}
function sortItems(items, sort) {
  const arr = items.slice();
  if (sort === 'new') arr.sort((a, b) => String(b.updatedAt || b.datePublished || '').localeCompare(String(a.updatedAt || a.datePublished || '')));
  else if (sort === 'name') arr.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'zh'));
  else if (sort === 'stars') arr.sort((a, b) => (Number(b.stars) || 0) - (Number(a.stars) || 0) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  else if (sort === 'downloads') arr.sort((a, b) => (Number(b.downloads) || 0) - (Number(a.downloads) || 0) || (Number(b.stars) || 0) - (Number(a.stars) || 0));
  else arr.sort((a, b) => ((Number(b.downloads) || 0) + (Number(b.stars) || 0) * 30) - ((Number(a.downloads) || 0) + (Number(a.stars) || 0) * 30) || String(b.updatedAt || b.datePublished || '').localeCompare(String(a.updatedAt || a.datePublished || '')));
  return arr;
}
function queryLibrary(opts) {
  // 所有游戏（含 GTA VI）统一走多游戏目录：这样分类、来源、游戏筛选和计数口径完全一致。
  const r = LCAT.query(Object.assign({}, opts, { favorites: loadFavorites() }));
  if (!r.items.length && r.game && !r.total && !r.query) r.notice = 'NO_LOCAL_LIBRARY';
  return r;
}function findCatalogItem(id) {
  const cat = CATALOG.loadCatalog(); const all = Array.isArray(cat.items) ? cat.items : [];
  return all.find(x => x.id === id) || LCAT.findItem(id) || null;
}

/* ------------------------- Steam 解析与联网搜索 ------------------------- */
function fetchJson(url, timeout, extraHeaders) {
  return new Promise((resolve, reject) => {
    let u; try { u = new URL(url); } catch { return reject(new Error('无效地址')); }
    const lib = u.protocol === 'http:' ? http : https;
    const headers = Object.assign({ 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Accept': 'application/json,text/plain,*/*', 'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8' }, extraHeaders || {});
    const req = lib.get(u.href, { timeout: timeout || 12000, headers }, res => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) { res.resume(); try { return resolve(fetchJson(new URL(res.headers.location, u.href).href, timeout)); } catch (e) { return reject(e); } }
      if (res.statusCode >= 400) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { reject(new Error('返回不是有效 JSON')); } });
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(new Error('请求 Steam 超时')));
    req.on('error', reject);
  });
}
function steamAppIdFromUrl(url) {
  const s = String(url || '').trim();
  if (/^\d+$/.test(s)) return s;
  const m = /store\.steampowered\.com\/app\/(\d+)/i.exec(s) || /steamcommunity\.com\/app\/(\d+)/i.exec(s) || /steamdb\.info\/app\/(\d+)/i.exec(s) || /\/app\/(\d+)/i.exec(s);
  return m ? m[1] : '';
}
function steamPaletteFromCover(appid) {
  const seeds = {
    '1091500': { primary: '#f2dc52', secondary: '#2ec9e6', accent: '#ff5a5f', deep: '#0e0d05', mid: '#1e1a0a', onPrimary: '#171302' },
    '1245620': { primary: '#d8ae62', secondary: '#46a89c', accent: '#c6783f', deep: '#0a0d08', mid: '#172014', onPrimary: '#1a1204' },
    '1174180': { primary: '#d33a2f', secondary: '#e39a2f', accent: '#e8c98c', deep: '#100605', mid: '#25100d', onPrimary: '#ffffff' },
    '489830': { primary: '#8fb6e0', secondary: '#56789f', accent: '#d6e2ef', deep: '#060a0f', mid: '#0e1722', onPrimary: '#06101c' },
    '1086940': { primary: '#cda363', secondary: '#4e93d8', accent: '#b95f4b', deep: '#08070d', mid: '#13111d', onPrimary: '#1b1305' },
  };
  return seeds[appid] || { primary: '#9db7ff', secondary: '#7ed7c1', accent: '#f2c879', deep: '#080a10', mid: '#111622', onPrimary: '#07101c' };
}
const STEAM_DETAIL_CACHE = new Map();
const STEAM_SEARCH_CACHE = new Map();
const STEAM_CACHE_TTL = 10 * 60 * 1000;
function steamCacheGet(map, key) {
  const row = map.get(key);
  if (!row) return null;
  if (Date.now() - row.at > STEAM_CACHE_TTL) { map.delete(key); return null; }
  return row.val;
}
function steamCacheSet(map, key, val) {
  if (map.size >= 160) { const first = map.keys().next().value; map.delete(first); }
  map.set(key, { at: Date.now(), val });
}
async function steamAppDetails(appid) {
  const cached = steamCacheGet(STEAM_DETAIL_CACHE, String(appid));
  if (cached) return cached;
  const j = await fetchJson('https://store.steampowered.com/api/appdetails?appids=' + encodeURIComponent(appid) + '&cc=CN&l=schinese', 4500);
  const d = j && j[appid] && j[appid].success ? j[appid].data : null;
  if (!d) throw new Error('Steam 未返回该 AppID 的商店信息（可能已下架或 AppID 无效）');
  const cover = `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appid}/library_600x900_2x.jpg`;
  const out = {
    appid: String(appid), name: d.name || ('Steam App ' + appid),
    short: d.name || ('Steam App ' + appid),
    tagline: (d.short_description || '').replace(/\s+/g, ' ').trim().slice(0, 80),
    genres: (d.genres || []).map(x => x.description).filter(Boolean).slice(0, 3),
    year: String((d.release_date && d.release_date.date) || '').slice(0, 4),
    cover, coverHeader: d.header_image || '', developers: d.developers || [], storeUrl: `https://store.steampowered.com/app/${appid}/`,
    palette: steamPaletteFromCover(String(appid)), source: 'steam',
  };
  steamCacheSet(STEAM_DETAIL_CACHE, String(appid), out);
  return out;
}
async function mapLimit(list, limit, fn) {
  const out = new Array(list.length); let idx = 0;
  async function worker() {
    while (idx < list.length) { const i = idx++; try { out[i] = await fn(list[i], i); } catch { out[i] = null; } }
  }
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, worker));
  return out;
}
async function steamSearch(q) {
  q = String(q || '').trim(); if (!q) throw new Error('请输入游戏名或粘贴 Steam 商店链接');
  const cacheKey = q.toLowerCase();
  const cached = steamCacheGet(STEAM_SEARCH_CACHE, cacheKey);
  if (cached) return cached;
  const appid = steamAppIdFromUrl(q);
  if (appid) { const one = await steamAppDetails(appid); const res = { ok: true, items: [one], via: 'link' }; steamCacheSet(STEAM_SEARCH_CACHE, cacheKey, res); return res; }
  const j = await fetchJson('https://store.steampowered.com/api/storesearch/?term=' + encodeURIComponent(q) + '&cc=CN&l=schinese', 4500);
  const raw = (j && Array.isArray(j.items) ? j.items : [])
    .filter(it => !/(official soundtrack|soundtrack|bundle|season pass|expansion|dlc|upgrade|demo|原声|捆绑|季票|扩展包)/i.test(String(it.name || '')))
    .slice(0, 10);
  // 并发补详情（每次最多 4 个），比串行等 8–10 次快很多；单条失败退回商店搜索返回的基础信息
  const items = (await mapLimit(raw, 4, async (it) => {
    try { return await steamAppDetails(it.id); }
    catch { return { appid: String(it.id), name: it.name || ('Steam App ' + it.id), short: it.name || '', tagline: '', genres: [], year: '', cover: (it.logo || it.tiny_image || '').replace(/capsule_sm_120/, 'capsule_231x87').replace(/capsule_231x87/, 'library_600x900_2x'), developers: [], storeUrl: `https://store.steampowered.com/app/${it.id}/`, palette: steamPaletteFromCover(String(it.id)), source: 'steam' }; }
  })).filter(Boolean);
  const res = { ok: true, items, via: 'search' };
  steamCacheSet(STEAM_SEARCH_CACHE, cacheKey, res);
  return res;
}

/* CheapShark：公开商城价格聚合库（Steam / Epic / GOG 等），无需 Key。
   当 Steam 商店接口在当前网络不可达或返回 0 条时作为真实搜索后备，条目会标明来源为 CheapShark，不冒充 Steam。 */
const CHEAPSHARK_CACHE = new Map();
function cheapSharkCoverFromThumb(thumb) {
  const m = /\/apps\/(\d+)\//.exec(String(thumb || ''));
  if (m) return { steamAppId: m[1], cover: `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${m[1]}/library_600x900_2x.jpg` };
  return { steamAppId: '', cover: String(thumb || '') };
}
async function cheapSharkSearch(q) {
  q = String(q || '').trim(); if (!q) throw new Error('请输入游戏名');
  const cacheKey = 'cheap:' + q.toLowerCase();
  const cached = steamCacheGet(CHEAPSHARK_CACHE, cacheKey);
  if (cached) return cached;
  const j = await fetchJson('https://www.cheapshark.com/api/1.0/games?title=' + encodeURIComponent(q) + '&limit=16', 9000, {
    'User-Agent': 'XI-MOD/2.3.9',
  });
  const rows = Array.isArray(j) ? j : [];
  const seen = new Set();
  const items = [];
  for (const row of rows) {
    const name = String(row.external || row.internalName || '').trim();
    if (!name) continue;
    // 过滤原声带、捆绑包、DLC 等非本体商品，避免把商品当游戏
    if (/(official soundtrack|soundtrack|bundle|season pass|expansion|dlc|upgrade|原声|捆绑|季票|扩展包)/i.test(name)) continue;
    const norm = name.toLowerCase(); if (seen.has(norm)) continue; seen.add(norm);
    const c = cheapSharkCoverFromThumb(row.thumb);
    items.push({
      appid: c.steamAppId || ('cheap_' + String(row.internalName || norm).replace(/[^a-z0-9]+/gi, '_')),
      name, short: name, cover: c.cover, tagline: 'CheapShark 商城价格库（Steam / Epic / GOG 等）',
      storeUrl: '', provider: 'cheapshark', cheapId: row.cheapestDealID || '',
    });
    if (items.length >= 10) break;
  }
  const res = { ok: true, items, via: 'cheapshark' };
  steamCacheSet(CHEAPSHARK_CACHE, cacheKey, res);
  return res;
}
async function onlineGameSearch(q) {
  q = String(q || '').trim(); if (!q) throw new Error('请输入游戏名或粘贴 Steam 商店链接');
  let steamErr = '';
  // 同时启动后备请求：Steam 不可达时无需再等一轮，Steam 成功则丢弃后备结果
  const fbPromise = cheapSharkSearch(q).catch(e => ({ __err: (e && e.message ? e.message : String(e)) || '未知错误' }));
  try {
    const r = await steamSearch(q);
    if (Array.isArray(r.items) && r.items.length) return { ...r, via: 'steam', provider: 'steam' };
    steamErr = 'Steam 搜索返回 0 条匹配';
  } catch (e) { steamErr = (e && e.message ? e.message : String(e)) || '未知错误'; }
  const fb = await fbPromise;
  if (fb && !fb.__err && Array.isArray(fb.items) && fb.items.length) return { ...fb, via: 'cheapshark', provider: 'cheapshark', steamError: steamErr };
  const fbErr = fb && fb.__err ? fb.__err : '没有找到匹配游戏';
  throw new Error('Steam 搜索失败（' + steamErr + '）；备用 CheapShark 也失败（' + fbErr + '）');
}

/* ------------------------- 启动器快照缓存 ------------------------- */
function loadLauncherCache() { return readJson(LIGHTCACHE_FILE, null); }
function saveLauncherCache(report) { if (report) writeJson(LIGHTCACHE_FILE, { report, savedAt: nowIso() }); }

module.exports = {
  normalizeHex, relLum, contrastRatio, normalizePalette, paletteReport, ensureContrast,
  loadFavorites, toggleFavorite, loadCoverPrefs, saveCoverPref, loadGamePrefs, saveGamePrefs, toggleGameFavorite, markRecent,
  loadPalettes, savePaletteFix, COVER_CREDITS, fetchImageCached, imgCacheStats,
  queryLibrary, findCatalogItem, decorateItem, decodeEnt, normKey,
  steamSearch, onlineGameSearch, cheapSharkSearch, steamAppIdFromUrl, loadLauncherCache, saveLauncherCache,
};
