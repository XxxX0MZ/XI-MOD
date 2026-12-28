'use strict';
const fs = require('fs');
const path = require('path');
const U = require('./util');
const S = require('./store');

const SEED_FILE = path.join(S.dirs.root, 'catalog', 'gta6-catalog.seed.json');
const DATA_FILE = path.join(S.dirs.data, 'catalog', 'gta6-catalog.json');
const LC_BASE = 'https://libertycity.net/files/gta-6/';
const CAT_LABEL = { graphics: '画质', vehicles: '载具', gameplay: '玩法', phone: '手机 / UI', tools: '工具', trainers: '修改器', other: '其他' };

let mem = null;
let refreshing = null;
let progress = { running: false, done: 0, total: 0, phase: '' };

function classifyLc(section, title) {
  const t = ((title || '') + ' ' + (section || '')).toLowerCase();
  if (/trainer|mod[\s-]?menu|cheat|god[\s-]?mode|noclip|修改器/.test(t)) return '修改器';
  if (/car\b|cars\b|vehicle|bike|truck|boat|helicopter|plane|livery|paint|wheel|honda|civic|porsche|ferrari|lambo|bmw|audi|mustang|supra/.test(t)) return '载具';
  if (/graphic|visual|weather|texture|reflection|shader|reshade|light|vfx|rain|deadsync|blur|film/.test(t)) return '画质';
  if (/tattoo|hair|cloth|outfit|skin|character|face|body|barber|wardrobe|makeup|mask/.test(t)) return '手机 / UI';
  if (/phone|ui\b|hud|app\b|map|save|tool|editor|program|manager|launcher/.test(t)) return '工具';
  if (/script|mission|job|weapon|combat|heist|survival|activity|gameplay|mechanic|minigame|business|property|radio/.test(t)) return '玩法';
  const sec = String(section || '').toLowerCase();
  if (/scripts?/.test(sec)) return '玩法';
  if (/cars?|vehicles?|bikes?/.test(sec)) return '载具';
  if (/skins?|characters?|tattoo|clothes/.test(sec)) return '手机 / UI';
  if (/tools?|programs?|saves?/.test(sec)) return '工具';
  return '其他';
}

function cleanDesc(raw) {
  let s = String(raw || '').replace(/\s+/g, ' ').trim();
  const parts = s.split('...').map(x => x.trim()).filter(Boolean);
  if (parts.length > 1) s = parts.reduce((a, b) => (b.length > a.length ? b : a), '');
  if (s.length > 360) s = s.slice(0, 357) + '…';
  return s;
}
function fmtBytes(label) {
  const m = String(label || '').match(/([\d.]+)\s*Bytes?/i);
  if (m) return U.formatSize(Number(m[1]) || 0);
  return String(label || '');
}
function parseStats(html) {
  const blocks = html.split(/<div class="fileblock\b/).slice(1);
  return blocks.map(b => {
    const url = (b.match(/href="(https?:\/\/libertycity\.net\/files\/gta-6\/\d+-[^"]+\.html)"/) || [])[1] || '';
    const dl = b.match(/Downloads:\s*<\/span>\s*<div class="p_value">\s*([^<]+?)\s*<\/div>/);
    const comments = b.match(/Comments:\s*<\/span>\s*<div class="p_value">\s*([^<]+?)\s*<\/div>/);
    const num = (s) => Number(String(s || '').replace(/[^\d]/g, '')) || 0;
    return { url, downloads: num(dl && dl[1]), comments: num(comments && comments[1]) };
  });
}
function parseLcPage(html, pageNo) {
  const m = html.match(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!m) throw new Error('列表页缺少结构化数据');
  let j;
  try { j = JSON.parse(m[1]); } catch { throw new Error('列表页 JSON-LD 解析失败'); }
  const parts = Array.isArray(j.hasPart) ? j.hasPart : [];
  const stats = parseStats(html);
  /* LibertyCity 对访客也会返回 18+ 条目，但会在图片区加 adult_blocked 类，点开只弹年龄确认。
     用文件卡片里的 adult_blocked 识别成人条目，交给 showAdult18 统一过滤与打标。 */
  const adultUrls = new Set();
  for (const block of html.split(/<div class="fileblock\b/).slice(1)) {
    if (!/adult_blocked/.test(block)) continue;
    const bm = block.match(/href="(https?:\/\/libertycity\.net\/files\/gta-6\/\d+-[^"]+\.html)"/);
    if (bm) adultUrls.add(bm[1]);
  }
  const items = [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]; const st = stats[i] || {};
    let url = p.downloadUrl || st.url || '';
    if (!url || !/libertycity\.net\/files\/gta-6\/\d+/.test(url)) continue;
    const idMatch = url.match(/files\/gta-6\/(\d+)/);
    const id = idMatch ? idMatch[1] : String(items.length + 1);
    const section = String(p.category || '').replace(/^GTA\s*6\s*\/\s*/i, '').replace(/\s*\/\s*/g, ' / ').trim();
    const title = String(p.name || '').trim();
    let cover = String(p.image || '').trim();
    if (!cover && st.url) {
      const b = html.slice(html.indexOf(st.url) - 1500, html.indexOf(st.url) + 2500);
      const cm = b.match(/data-src="(https:\/\/files\.libertycity\.net\/[^"]+)"/);
      if (cm) cover = cm[1];
    }
    const desc = cleanDesc(p.description);
    const adult = adultUrls.has(url);
    items.push({
      id: 'lc:' + id, source: 'libertycity', sourceLabel: 'LibertyCity', sourceHost: 'libertycity.net',
      repo: '', owner: '', title, version: '', author: (p.author && p.author.name) || (p.provider && p.provider.name) || '',
      summary: desc || `${section || 'GTA6 Mod'} — 点击在内置浏览器中查看详情并下载`,
      rawDescription: desc, category: classifyLc(section, title), section,
      url, cover, coverFull: cover, stars: 0, forks: 0, updatedAt: p.datePublished || '', datePublished: p.datePublished || '',
      size: fmtBytes(p.fileSize), downloads: st.downloads || 0, comments: st.comments || 0,
      adult, adultContent: adult,
      pageNo: pageNo || 1, directDownload: false, cta: '在内置浏览器中打开并下载', browserOnly: true,
    });
  }
  return { items, jsonLd: j };
}

async function fetchHtml(url, tries = 3) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await U.httpText(url, { timeout: 22000, accept: 'text/html,application/xhtml+xml' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text;
    } catch (e) { lastErr = e; await U.sleep(600 + i * 900); }
  }
  throw lastErr || new Error('请求失败');
}
function maxPageFromHtml(html) {
  let max = 1;
  for (const m of html.matchAll(/\/files\/gta-6\/page(\d+)\//g)) max = Math.max(max, Number(m[1]) || 1);
  return max;
}

async function fetchLcAll(onProgress) {
  const first = await fetchHtml(LC_BASE);
  const maxPage = Math.max(1, maxPageFromHtml(first));
  progress = { running: true, done: 1, total: maxPage, phase: 'libertycity' };
  if (onProgress) onProgress(progress);
  const parsedFirst = parseLcPage(first, 1);
  const map = new Map();
  for (const it of parsedFirst.items) map.set(it.id, it);
  let next = 2;
  async function worker() {
    while (next <= maxPage) {
      const page = next++;
      try {
        const html = await fetchHtml(`${LC_BASE}page${page}/`);
        const parsed = parseLcPage(html, page);
        for (const it of parsed.items) map.set(it.id, it);
      } catch (e) {
        // One page failing should not abort the whole catalog.
        S.logLine('catalog.log', `LC page ${page} failed: ${e.message || e}`);
      } finally {
        progress.done++;
        if (onProgress) onProgress(progress);
      }
    }
  }
  const workers = await Promise.all(Array.from({ length: 5 }, () => worker()));
  void workers;
  return { items: [...map.values()], pages: maxPage, title: parsedFirst.jsonLd && parsedFirst.jsonLd.name || 'GTA 6 Mods and Files' };
}

function classifyGithubRepo(it) {
  const text = ((it.name || '') + ' ' + (it.description || '') + ' ' + (it.topics || []).join(' ')).toLowerCase();
  if (/trainer|mod[\s-]?menu|cheat|god[\s-]?mode|noclip|vicehook|vice menu|修改器/i.test(text)) return '修改器';
  if (/reflect|graphic|visual|weather|texture|shader|render|look|water|light/.test(text)) return '画质';
  if (/vehicle|car\b|cars\b|bike|driv|handling|garage/.test(text)) return '载具';
  if (/editor|character|photo|wardrobe|outfit|hair|style|mirror/.test(text)) return '手机 / UI';
  if (/phone|ui|hud|app\b|menu/.test(text)) return '手机 / UI';
  if (/race|mission|save|combat|weapon|exhaust|gameplay|property|business|lethal|rpc|discord/.test(text)) return '玩法';
  if (/tool|manager|loader|launcher/.test(text)) return '工具';
  return '其他';
}
async function fetchGithubCatalog() {
  const cfg = S.getConfig();
  const headers = { 'Accept': 'application/vnd.github+json', 'User-Agent': 'ViceMod/1.0', 'X-GitHub-Api-Version': '2022-11-28' };
  if (cfg.githubToken) headers['Authorization'] = 'Bearer ' + cfg.githubToken;
  const q = 'GTA6 in:name,description,readme';
  const url = 'https://api.github.com/search/repositories?q=' + encodeURIComponent(q) + '&sort=stars&order=desc&per_page=100';
  progress.phase = 'github';
  try {
    const r = await U.httpText(url, { headers, timeout: 22000, accept: 'application/vnd.github+json' });
    if (!r.ok) throw new Error('GitHub HTTP ' + r.status);
    const j = JSON.parse(r.text);
    const items = (j.items || []).map(it => {
      const desc = String(it.description || '').trim();
      const cat = classifyGithubRepo(it);
      const owner = (it.owner && it.owner.login) || String(it.full_name || '').split('/')[0];
      return {
        id: 'gh:' + it.full_name, source: 'github', sourceLabel: 'GitHub', sourceHost: 'github.com',
        repo: it.full_name, owner, title: it.name, version: '', author: owner,
        summary: desc || `${it.full_name} 的 GitHub 仓库`, rawDescription: desc, category: cat, section: cat,
        url: it.html_url, cover: `https://opengraph.githubassets.com/1/${it.full_name}`,
        stars: it.stargazers_count || 0, forks: it.forks_count || 0, downloads: 0, comments: 0,
        updatedAt: it.pushed_at || it.updated_at || '', datePublished: '',
        language: it.language || '', topics: it.topics || [], defaultBranch: it.default_branch || 'main',
        directDownload: true, cta: '一键下载并启用',
      };
    }).filter(it => !/awesome-|awesome list|reverse engineering|keygen|crack/i.test(it.title + ' ' + it.summary));
    return items;
  } catch (e) {
    S.logLine('catalog.log', 'GitHub catalog fetch failed: ' + (e.message || e));
    return [];
  }
}

async function buildCatalog(onProgress) {
  const errors = [];
  let lc = { items: [], pages: 0 };
  try { lc = await fetchLcAll(onProgress); } catch (e) { errors.push('LibertyCity：' + (e.message || e)); }
  let gh = [];
  try { gh = await fetchGithubCatalog(); } catch (e) { errors.push('GitHub：' + (e.message || e)); }
  const map = new Map();
  for (const it of lc.items) map.set(it.id, it);
  for (const it of gh) map.set(it.id, it);
  const items = [...map.values()];
  // Basic dedupe by normalized title + URL id collisions across sources handled above.
  const catalog = {
    ok: true, version: 2, fetchedAt: U.nowIso(), total: items.length,
    sources: {
      libertycity: { label: 'LibertyCity', total: lc.items.length, pages: lc.pages, url: LC_BASE, refreshedAt: U.nowIso() },
      github: { label: 'GitHub', total: gh.length, refreshedAt: U.nowIso() },
    },
    errors, items,
  };
  progress.running = false; progress.phase = 'done'; progress.total = lc.pages; progress.done = lc.pages;
  if (onProgress) onProgress(progress);
  return catalog;
}

function readCatalogFile(file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (j && Array.isArray(j.items) && j.items.length) return j;
  } catch {}
  return null;
}
function saveCatalog(catalog) {
  try { U.ensureDir(path.dirname(DATA_FILE)); U.writeJson(DATA_FILE, catalog); } catch (e) { S.logLine('catalog.log', 'save data failed: ' + (e.message || e)); }
  mem = catalog;
  return catalog;
}
function loadCatalog() {
  if (mem) return mem;
  mem = readCatalogFile(DATA_FILE) || readCatalogFile(SEED_FILE) || { ok: true, version: 0, fetchedAt: '', total: 0, sources: {}, errors: ['尚未建立全量目录'], items: [] };
  return mem;
}
async function refreshCatalog({ saveSeed = false } = {}) {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const cat = await buildCatalog();
      if (cat.items.length) {
        saveCatalog(cat);
        if (saveSeed) { try { U.ensureDir(path.dirname(SEED_FILE)); U.writeJson(SEED_FILE, cat); } catch {} }
      }
      return cat;
    } finally {
      refreshing = null;
      progress.running = false;
    }
  })();
  return refreshing;
}
function ensureBackgroundRefresh() {
  const cat = loadCatalog();
  const age = cat.fetchedAt ? Date.now() - new Date(cat.fetchedAt).getTime() : Infinity;
  if (age > 24 * 3600 * 1000 && !refreshing) {
    refreshCatalog().catch(() => {});
  }
}
function catalogStatus() {
  const cat = loadCatalog();
  return {
    ok: true, ready: cat.items.length > 0, total: cat.total || cat.items.length, fetchedAt: cat.fetchedAt || '',
    sources: { ...(cat.sources || {}), nexus: { label: 'Nexus Mods', total: 0, available: false, url: 'https://www.nexusmods.com/' } }, errors: cat.errors || [], refreshing: !!refreshing || progress.running,
    progress: { ...progress }, seed: fs.existsSync(SEED_FILE),
  };
}
function normSearch(s) { return String(s || '').toLowerCase().replace(/[\s_\-–—]+/g, ' '); }
function queryCatalog({ q = '', category = 'all', sort = 'hot', page = 1, pageSize = 30, source = 'all', ids = null } = {}) {
  const cat = loadCatalog();
  let items = Array.isArray(cat.items) ? cat.items : [];
  const src = String(source || 'all').toLowerCase();
  const SOURCE_LABELS = { all: '全部来源', libertycity: 'LibertyCity', github: 'GitHub', nexus: 'N网（Nexus Mods）', web: '网页聚合' };
  let notice = '';
  if (Array.isArray(ids)) items = items.filter(it => ids.includes(it.id));
  if (src === 'nexus') { items = []; notice = 'NEXUS_NO_GTA6'; }
  else if (src !== 'all' && src !== 'web') items = items.filter(it => String(it.source || '').toLowerCase() === src);
  const qn = normSearch(q).trim();
  if (qn) {
    const tokens = qn.split(' ').filter(Boolean);
    items = items.filter(it => {
      const hay = normSearch([it.title, it.summary, it.author, it.section, it.category, it.repo, it.sourceLabel].join(' '));
      return tokens.every(t => hay.includes(t));
    });
  }
  if (category && category !== 'all') {
    const label = CAT_LABEL[category] || category;
    items = items.filter(it => it.category === label
      || (category === 'phone' && /手机|phone|ui\b|hud|编辑器|editor|角色|外观|app|tattoo|hair|outfit|skin/i.test(it.title + ' ' + it.summary + ' ' + (it.section || '')))
      || (category === 'trainers' && /trainer|mod[\s-]?menu|修改器|作弊|菜单|cheat|god[\s-]?mode|noclip|vicehook|kerosene|vimenu|menyoo/i.test(it.title + ' ' + it.summary))
      || (category === 'other' && !['画质', '载具', '玩法', '手机 / UI', '工具', '修改器'].includes(it.category)));
  }
  if (sort === 'new') items = items.slice().sort((a, b) => String(b.updatedAt || b.datePublished || '').localeCompare(String(a.updatedAt || a.datePublished || '')));
  else if (sort === 'name') items = items.slice().sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
  else items = items.slice().sort((a, b) => ((b.downloads || 0) + (b.stars || 0) * 30) - ((a.downloads || 0) + (a.stars || 0) * 30));
  const total = items.length;
  if (!notice && src === 'github' && total === 0 && !qn && category === 'all') notice = 'GITHUB_NO_GTA6';
  const ps = Math.max(12, Math.min(60, Number(pageSize) || 30));
  const pg = Math.max(1, Number(page) || 1);
  const start = (pg - 1) * ps;
  const sliced = items.slice(start, start + ps);
  return {
    ok: true, items: sliced, total, page: pg, pageSize: ps, hasMore: start + sliced.length < total,
    totalAll: cat.total || (cat.items || []).length, fetchedAt: cat.fetchedAt || '', sources: { ...(cat.sources || {}), nexus: { label: 'Nexus Mods', total: 0, available: false, url: 'https://www.nexusmods.com/' } }, errors: cat.errors || [],
    source: src, sourceLabel: SOURCE_LABELS[src] || '全部来源', notice,
  };
}


const liveIndex = new Map(); // id -> live card (for preview/favorites within this server run)
let liveAt = 0;
function normalizeLiveCard(it) {
  const card = { ...it };
  card.downloads = card.downloads || 0; card.comments = card.comments || 0;
  card.sourceLabel = card.sourceLabel || (card.source === 'github' ? 'GitHub' : card.sourceHost || '网页聚合');
  card.cover = card.cover || '';
  if (card.id) liveIndex.set(card.id, card);
  if (card.id) card.id = String(card.id);
  return card;
}
async function queryCatalogLive(opts = {}) {
  const q = String(opts.q || '').trim();
  const category = opts.category || 'all';
  const sort = opts.sort || 'hot';
  const page = Math.max(1, Number(opts.page) || 1);
  const pageSize = Math.max(12, Math.min(60, Number(opts.pageSize) || 30));
  const source = String(opts.source || 'all').toLowerCase();
  const ids = Array.isArray(opts.ids) ? opts.ids : null;
  const base = queryCatalog({ ...opts, page: 1, pageSize: 100000, source: ids ? 'all' : (source === 'github' || source === 'web' ? 'all' : source) });
  let items = base.items || [];
  let notice = base.notice || '';
  const liveErrors = [];
  let liveCounts = { github: 0, web: 0 };
  const D = require('./discovery');
  const cfg = S.getConfig();
  const wantGithub = !ids && (source === 'github' || source === 'all');
  const wantWeb = !ids && (source === 'web' || (source === 'all' && (q.length > 0 || category !== 'all')));
  if (wantGithub) {
    try {
      const r = await D.searchGithub(q, category === 'all' ? '' : category, sort);
      const live = (r.items || []).map(normalizeLiveCard);
      liveCounts.github = live.length;
      // For dedicated live sources, drop local catalog items so only live results are shown.
      if (source === 'github' || source === 'web') { items = []; notice = ''; }
      for (const it of live) {
        if (!items.some(x => x.url === it.url || x.id === it.id)) items.push(it);
      }
      if (source === 'all' && !liveErrors.length) notice = '';
    } catch (e) { liveErrors.push('GitHub 搜索：' + (e.message || e)); }
  }
  if (wantWeb) {
    try {
      const web = (await D.searchWeb(q, category === 'all' ? '' : category)).map(normalizeLiveCard);
      if (source === 'web') { items = []; notice = ''; }
      liveCounts.web = web.length;
      for (const it of web) {
        if (!items.some(x => x.url === it.url || x.id === it.id)) items.push(it);
      }
    } catch (e) { liveErrors.push('网页聚合：' + (e.message || e)); }
  }
  if (ids) {
    items = ids.map(id => (base.items || []).find(x => x.id === id) || liveIndex.get(id)).filter(Boolean);
  }
  if (source === 'web' && !items.length && !liveErrors.length && !q) notice = 'WEB_NO_RESULT';
  if (source === 'github' && !items.length && !liveErrors.length) notice = 'GITHUB_NO_GTA6';
  if (source === 'all') {
    if (sort === 'new') items.sort((a, b) => String(b.updatedAt || b.datePublished || '').localeCompare(String(a.updatedAt || a.datePublished || '')));
    else if (sort === 'name') items.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    else items.sort((a, b) => ((b.downloads || 0) + (b.stars || 0) * 30) - ((a.downloads || 0) + (a.stars || 0) * 30));
  }
  if (source === 'github' || source === 'web') {
    if (sort === 'name') items.sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
    else if (sort === 'new') items.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    else items.sort((a, b) => ((b.stars || 0) + (b.downloads || 0)) - ((a.stars || 0) + (a.downloads || 0)));
  }
  const total = items.length;
  const start = (page - 1) * pageSize;
  const sliced = items.slice(start, start + pageSize);
  liveAt = Date.now();
  const totalAll = (base.totalAll || 0) + (source === 'all' ? liveCounts.github : 0) + (source === 'all' ? liveCounts.web : 0);
  return {
    ...base, items: sliced, total, page, pageSize, hasMore: start + sliced.length < total,
    totalAll: source === 'all' ? totalAll : total, notice, liveCounts, liveErrors, liveAt,
    source, sourceLabel: base.sourceLabel,
    sources: {
      ...(base.sources || {}),
      githubLive: { label: 'GitHub 实时搜索', total: liveCounts.github, enabled: wantGithub, url: 'https://github.com/search' },
      webLive: { label: '网页聚合', total: liveCounts.web, enabled: wantWeb },
      nexus: { label: 'Nexus Mods', total: 0, available: false, url: 'https://www.nexusmods.com/' },
    },
    status: catalogStatus(),
  };
}

module.exports = {
  CAT_LABEL, SEED_FILE, DATA_FILE, loadCatalog, refreshCatalog, buildCatalog, ensureBackgroundRefresh,
  catalogStatus, queryCatalog, queryCatalogLive, parseLcPage, classifyLc, maxPageFromHtml,
};