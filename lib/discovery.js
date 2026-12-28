'use strict';
const path = require('path');
const fs = require('fs');
const U = require('./util');
const S = require('./store');
const AI = require('./ai');
const A = require('./analyzer');
const P = require('./prereqs');
const I = require('./installer');

const ghCache = new Map(); // key -> {t, data}
const CACHE_MS = 10 * 60 * 1000;
let ghLastSearch = 0;

function cacheGet(k) { const c = ghCache.get(k); if (c && Date.now() - c.t < CACHE_MS) return c.data; return null; }
function cacheSet(k, d) { ghCache.set(k, { t: Date.now(), data: d }); if (ghCache.size > 80) { const first = ghCache.keys().next().value; ghCache.delete(first); } }

function ghHeaders() {
  const cfg = S.getConfig();
  const h = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
  if (cfg.githubToken) h['Authorization'] = 'Bearer ' + cfg.githubToken;
  return h;
}
// GitHub is often refused directly on some networks. gh-proxy.com proxies API, HTML, raw files and release downloads.
const GH_MIRROR = 'https://gh-proxy.com/';
function ghMirror(url) { return GH_MIRROR + url; }
function ghReadableUrl(url) {
  const u = String(url || '');
  if (!/^https?:\/\//i.test(u)) return u;
  try {
    const host = new URL(u).hostname.toLowerCase();
    if (host === 'raw.githubusercontent.com' || host === 'github.com' || host === 'www.github.com') return ghMirror(u);
  } catch {}
  return u;
}
async function ghFetch(url, timeout = 18000) {
  const cfg = S.getConfig();
  const directFirst = !!cfg.githubToken;
  const candidates = directFirst ? [url, ghMirror(url)] : [ghMirror(url), url];
  let lastErr = null;
  for (const target of candidates) {
    try {
      const r = await U.httpText(target, { headers: ghHeaders(), accept: 'application/vnd.github+json', timeout: Math.min(timeout, 25000) });
      if (!r.ok) {
        let msg = 'GitHub 请求失败（HTTP ' + r.status + '）';
        try { const j = JSON.parse(r.text); if (j && j.message) msg += '：' + j.message; } catch {}
        if (r.status === 403 && /rate limit/i.test(r.text)) msg = 'GitHub 接口限流，已切换镜像重试失败，请稍后再试（或在设置里填 GitHub Token）。';
        const e = new Error(msg); e.status = r.status; lastErr = e; continue;
      }
      try { return JSON.parse(r.text); } catch { lastErr = new Error('GitHub 返回内容不是有效 JSON'); }
    } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('GitHub 请求失败：直连与镜像都不可用');
}

const CATEGORY_QUERIES = {
  graphics: 'graphics OR reflection OR visual OR weather OR texture',
  vehicles: 'vehicle OR car OR bike OR driving',
  gameplay: 'gameplay OR script OR mission OR trainer OR combat',
  phone: 'phone OR editor OR UI OR app',
  tools: 'tool OR editor OR manager OR loader',
  trainers: 'trainer OR mod-menu OR cheat OR spawner OR god-mode OR noclip',
};

function pickBestAsset(assets) {
  if (!Array.isArray(assets) || !assets.length) return null;
  const scored = assets.filter(a => a && a.browser_download_url && /\.(zip|7z|rar|asi|dll|luau|rpf|kawpak)$/i.test(a.name || ''))
    .filter(a => !/\.sha256$|\.sha512$|checksums?|\.sig$/i.test(a.name || ''))
    .map(a => {
      const n = (a.name || '').toLowerCase();
      let score = 0;
      if (/\.zip$/.test(n)) score += 4;
      else if (/\.(7z|rar)$/.test(n)) score += 2;
      else if (/\.asi$|\.dll$|\.luau$/.test(n)) score += 3;
      if (/windows|win64|x64|universal/.test(n)) score += 4;
      if (/modder|editor|plugin|main|release|stable/.test(n)) score += 1;
      if (/optional|tools|source|sdk|symbols|pdb|conformance|dotnet|vsix|loader/.test(n)) score -= 8;
      if (/linux|macos|darwin|android/.test(n)) score -= 9;
      score += Math.min(3, Math.log10(Math.max(1, a.size || 1)) / 2);
      return { a, score };
    }).sort((x, y) => y.score - x.score);
  return scored.length ? scored[0].a : null;
}

function classifyRepo(item) {
  const text = ((item.name || '') + ' ' + (item.description || '') + ' ' + (item.topics || []).join(' ')).toLowerCase();
  if (/trainer|mod[\s-]?menu|cheat|god[\s-]?mode|noclip|vicehook|vice menu|修改器/i.test(text)) return '修改器';
  if (/reflect|graphic|visual|weather|texture|shader|render|look|water|light/.test(text)) return '画质';
  if (/vehicle|car\b|cars\b|bike|driv|handling|garage/.test(text)) return '载具';
  if (/editor|character|photo|wardrobe|outfit|hair|style|mirror/.test(text)) return '角色 / 外观';
  if (/phone|ui|hud|app\b|menu/.test(text)) return '手机 / UI';
  if (/race|mission|save|combat|weapon|exhaust|gameplay|property|business|lethal|rpc|discord/.test(text)) return '玩法';
  if (/tool|manager|loader|launcher/.test(text)) return '工具';
  return '其他';
}

function repoToCard(item) {
  const desc = String(item.description || '').trim();
  const cat = classifyRepo(item);
  let summary = desc || (item.full_name + ' 的 GitHub 仓库');
  if (!/[\u4e00-\u9fa5]/.test(summary)) summary = cat + ' · ' + summary;
  return {
    id: 'gh:' + item.full_name,
    source: 'github', sourceLabel: 'GitHub', sourceHost: 'github.com',
    repo: item.full_name, owner: item.owner && item.owner.login || item.full_name.split('/')[0],
    title: item.name, version: '', author: item.owner && item.owner.login || '',
    summary, rawDescription: desc, category: cat,
    url: item.html_url, cover: `https://opengraph.githubassets.com/1/${item.full_name}`,
    stars: item.stargazers_count || 0, forks: item.forks_count || 0,
    updatedAt: item.pushed_at || item.updated_at || '', language: item.language || '',
    topics: item.topics || [], defaultBranch: item.default_branch || 'main',
    directDownload: true, cta: '一键下载并启用',
  };
}

function parseBingRss(xml) {
  const out = [];
  const blocks = String(xml || '').match(/<item>[\s\S]*?<\/item>/gi) || [];
  for (const b of blocks) {
    const get = (re) => { const m = re.exec(b); return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, '').trim() : ''; };
    const title = get(/<title>([\s\S]*?)<\/title>/i);
    const link = get(/<link>([\s\S]*?)<\/link>/i);
    const desc = get(/<description>([\s\S]*?)<\/description>/i);
    const date = get(/<pubDate>([\s\S]*?)<\/pubDate>/i);
    if (title && link) out.push({ title, url: link, description: desc, date });
  }
  return out;
}

function webToCard(r, idx) {
  let host = '网页';
  try { host = new URL(r.url).hostname.replace(/^www\./, ''); } catch {}
  const title = r.title.replace(/\s*[-_|].*$/, '').trim() || r.title;
  return {
    id: 'web:' + Buffer.from(r.url).toString('base64url').slice(0, 24) + ':' + idx,
    source: 'web', sourceLabel: host, sourceHost: host,
    repo: '', owner: '', title, version: '',
    author: host, summary: r.description || (r.title + ' — 打开原帖查看详情'), rawDescription: r.description || '',
    category: /画质|graphic|reflect/i.test(r.title + r.description) ? '画质' : (/车|vehicle|car/i.test(r.title + r.description) ? '载具' : '网页来源'),
    url: r.url, cover: '', stars: 0, forks: 0, updatedAt: r.date || '', language: '', topics: [],
    directDownload: false, cta: '打开原帖', webSnippet: r.description || '',
  };
}

function filterWebResults(list) {
  const seen = new Set();
  const out = [];
  const excludeHosts = /baike\.baidu\.com|ali213\.net|gamersky\.com|3dmgame\.com\/games|store\.rockstargames\.com|metacritic\.com|gta6map\.io|youtube\.com|bilibili\.com|zhihu\.com|baijiahao|sohu\.com|163\.com|qq\.com|sina\./i;
  for (const r of list) {
    let host = '';
    try { host = new URL(r.url).hostname.replace(/^www\./, ''); } catch { continue; }
    if (excludeHosts.test(host)) continue;
    if (/github\.com$/i.test(host) || /github\.com/i.test(r.url)) continue;
    const text = r.title + ' ' + r.description;
    if (!/mod|模组|补丁|插件|修改|tool|editor|plugin|archive|下载/i.test(text)) continue;
    if (seen.has(r.url)) continue;
    seen.add(r.url);
    out.push(r);
  }
  return out.slice(0, 8);
}

async function searchGithub(query, category, sort) {
  const cfg = S.getConfig();
  if (!cfg.webEnabled && cfg.githubEnabled === false) return { items: [], total: 0 };
  let q = String(query || '').trim();
  let ghQ;
  if (!q) {
    if (category && CATEGORY_QUERIES[category]) ghQ = `GTA6 (${CATEGORY_QUERIES[category]}) in:name,description,readme`;
    else ghQ = 'GTA6 VISE plugin in:name,description,readme';
  } else if (/^https?:\/\//i.test(q)) {
    return { items: [], total: 0 };
  } else {
    const catPart = category && CATEGORY_QUERIES[category] ? ` (${CATEGORY_QUERIES[category]})` : '';
    ghQ = `GTA6 ${q}${catPart} mod in:name,description,readme`;
  }
  const sortParam = sort === 'new' ? 'updated' : 'stars';
  const url = 'https://api.github.com/search/repositories?q=' + encodeURIComponent(ghQ) + '&sort=' + sortParam + '&order=desc&per_page=12';
  const key = 'gh_search:' + url;
  const c = cacheGet(key);
  let data = c;
  if (!data) {
    // be polite to GitHub search rate limit
    const wait = 1200 - (Date.now() - ghLastSearch);
    if (wait > 0) await U.sleep(Math.min(wait, 1500));
    ghLastSearch = Date.now();
    data = await ghFetch(url, 20000);
    cacheSet(key, data);
  }
  let items = (data.items || []).filter(it => {
    const text = ((it.name || '') + ' ' + (it.description || '') + ' ' + (it.topics || []).join(' ')).toLowerCase();
    if (/awesome-|awesome list|reverse engineering|mod menu|cheat|keygen|crack/.test(text)) return false;
    return true;
  });
  // For empty query / default, keep repos that look like GTA6 mods; drop obvious general launcher duplicates.
  if (!q) items = items.filter(it => /gta\s*6|gta\s*vi|vise|vicehook/i.test((it.name || '') + ' ' + (it.description || '')));
  return { items: items.map(repoToCard), total: data.total_count || 0, query: ghQ };
}

async function searchWeb(query, category) {
  const cfg = S.getConfig();
  if (cfg.webEnabled === false) return [];
  const q = String(query || '').trim();
  let bq;
  if (!q) bq = 'GTA6 mod 下载 模组 插件 2026';
  else bq = /[\u4e00-\u9fa5]/.test(q) ? `GTA6 ${q} mod 下载` : `GTA6 ${q} mod download 2026`;
  if (category === 'vehicles') bq += ' vehicle';
  if (category === 'trainers') bq += ' trainer 修改器';
  const url = 'https://www.bing.com/search?format=rss&q=' + encodeURIComponent(bq) + '&count=20';
  const key = 'bing:' + url;
  let text = cacheGet(key);
  if (!text) {
    try {
      const r = await U.httpText(url, { timeout: 16000, accept: 'application/rss+xml,text/xml,*/*' });
      if (!r.ok) return [];
      text = r.text;
      cacheSet(key, text);
    } catch { return []; }
  }
  return filterWebResults(parseBingRss(text)).map(webToCard);
}

async function discover({ q = '', source = 'all', category = 'all', sort = 'hot' } = {}) {
  const cfg = S.getConfig();
  const out = [];
  let ghTotal = 0, errors = [], queryText = '';
  const wantUrl = /^https?:\/\//i.test(String(q).trim());
  if (wantUrl) {
    // Direct URL preview card
    const card = webToCard({ title: String(q).trim(), url: String(q).trim(), description: '直接粘贴的链接：点击预览获取页面信息并寻找可下载文件。', date: '' }, 0);
    card.directUrl = true;
    return { items: [card], total: 1, errors: [], query: q, directUrl: true };
  }
  const tasks = [];
  if (source === 'all' || source === 'github') tasks.push((async () => {
    try { const r = await searchGithub(q, category === 'all' ? '' : category, sort); out.push(...r.items); ghTotal = r.total || 0; queryText = r.query || ''; }
    catch (e) { errors.push(e.message || String(e)); }
  })());
  if (source === 'all' || source === 'web') tasks.push((async () => {
    try { const r = await searchWeb(q, category === 'all' ? '' : category); out.push(...r); }
    catch (e) { errors.push(e.message || String(e)); }
  })());
  await Promise.all(tasks);
  // sort
  if (sort === 'new') out.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));
  else if (sort === 'hot') out.sort((a, b) => (b.stars || 0) - (a.stars || 0));
  else if (sort === 'name') out.sort((a, b) => String(a.title).localeCompare(String(b.title)));
  // filter by category tabs for result cards
  let items = out;
  if (category && category !== 'all') {
    const label = { graphics: '画质', vehicles: '载具', gameplay: '玩法', phone: '手机 / UI', tools: '工具', trainers: '修改器' }[category];
    const filtered = out.filter(it => it.category === label
      || (category === 'phone' && /手机|phone|ui|hud|编辑器|editor|角色|app/i.test(it.title + ' ' + it.summary))
      || (category === 'trainers' && /trainer|mod[\s-]?menu|修改器|作弊|菜单|cheat|god[\s-]?mode|noclip|vicehook|kerosene|vimenu|menyoo/i.test(it.title + ' ' + it.summary)));
    items = filtered.length ? filtered : out;
  }
  return { items: items.slice(0, 18), total: ghTotal, errors, query: queryText || q, source };
}

async function fetchGithubRepo(repo) {
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(repo || ''))) throw new Error('仓库名不合法');
  const key = 'repo:' + repo.toLowerCase();
  const c = cacheGet(key);
  if (c) return c;
  const h = ghHeaders();
  let repoData, release = null, releaseErr = '';
  try {
    const results = await Promise.all([
      ghFetch('https://api.github.com/repos/' + repo, 15000),
      ghFetch('https://api.github.com/repos/' + repo + '/releases/latest', 15000).catch(e => {
        if (e.status !== 404) releaseErr = e.message || String(e);
        return null;
      }),
    ]);
    repoData = results[0]; release = results[1];
  } catch (e) { throw e; }
  const data = { repo: repoData, release };
  cacheSet(key, data);
  return data;
}

async function fetchReadmeText(owner, name) {
  // Prefer the GitHub API (same host that already works) and decode base64.
  try {
    const j = await ghFetch('https://api.github.com/repos/' + owner + '/' + name + '/readme', 12000);
    if (j && j.content) return Buffer.from(String(j.content).replace(/\s+/g, ''), 'base64').toString('utf8');
  } catch {}
  // Fallback: raw.githubusercontent.com in parallel with a tight timeout.
  const urls = ['README.zh-CN.md', 'README.md', 'README.txt', 'readme.md'].flatMap(f => {
    const raw = `https://raw.githubusercontent.com/${owner}/${name}/HEAD/${encodeURI(f)}`;
    return [ghMirror(raw), raw];
  });
  try {
    return await Promise.any(urls.map(u => U.httpText(u, { timeout: 8000 }).then(r => {
      if (r.ok && r.text && !/^404: Not Found/i.test(r.text.trim()) && !/^\s*<!doctype html/i.test(r.text)) return r.text;
      throw new Error('no readme');
    })));
  } catch { return ''; }
}

function findReadmeImage(repo, readmeText) {
  // Use local relative image from README as a secondary gallery preview if available
  const m = /<img[^>]+src=["']([^"']+)["']/i.exec(readmeText || '') || /!\[[^\]]*\]\(([^)\s]+)\)/.exec(readmeText || '');
  if (!m) return '';
  let src = m[1].trim();
  if (/^https?:\/\//i.test(src)) return ghReadableUrl(src);
  const [owner, name] = repo.split('/');
  const branch = 'HEAD';
  src = src.replace(/^\.?\//, '');
  return ghMirror(`https://raw.githubusercontent.com/${owner}/${name}/${branch}/${encodeURI(src)}`);
}

async function previewGithub(repo) {
  const [owner, name] = String(repo || '').split('/');
  if (!owner || !name) throw new Error('仓库名不合法');
  const { repo: rd, release } = await fetchGithubRepo(repo);
  // Try README (GitHub API first, short raw fallback)
  const readmeText = await fetchReadmeText(owner, name);
  const assets = (release && Array.isArray(release.assets) ? release.assets : []).map(a => ({
    name: a.name, size: a.size, sizeLabel: U.formatSize(a.size), url: a.browser_download_url, downloads: a.download_count || 0,
  }));
  const bestAsset = pickBestAsset((release && release.assets) || []);
  const downloadCount = assets.reduce((a, b) => a + (b.downloads || 0), 0);
  const desc = rd.description || '';
  // Basic doc analysis for the preview using type inferred from README/name
  let inferredType = 'needs_review';
  const textAll = (rd.name + ' ' + desc + ' ' + readmeText).toLowerCase();
  if (/\.asi|vise plugin|vise 插件|plugin for (?:vodka|vise)/.test(textAll)) inferredType = 'vise_plugin';
  if (/phone[- ]?kit|手机.*app/.test(textAll)) inferredType = 'phone_kit_app';
  if (/luau script/.test(textAll)) inferredType = 'luau_script';
  if (/rpf|data\.rpf/.test(textAll)) inferredType = 'rpf_override';
  const doc = AI.analyzeDoc({ type: inferredType === 'needs_review' ? 'vise_plugin' : inferredType, title: rd.name, readmeText, manifest: { description: desc }, files: [], targetText: '' });
  const reqsRaw = P.requiredForType(inferredType === 'needs_review' ? 'vise_plugin' : inferredType);
  const pre = await P.checkPrereqs(S.getConfig());
  const reqs = P.evaluateRequirements([...new Set([...reqsRaw, ...doc.requirementIds])], pre);
  const image = findReadmeImage(repo, readmeText) || '';
  const card = repoToCard({ ...rd, owner: rd.owner, full_name: rd.full_name });
  return {
    ...card,
    desc: desc,
    summary: doc.summary || card.summary,
    features: doc.features || [],
    usage: doc.usage || [],
    requirements: reqs, missing: reqs.filter(r => !r.ok),
    readmeFound: !!readmeText,
    release: release ? {
      tag: release.tag_name || '', name: release.name || '', publishedAt: release.published_at || '',
      assets, downloadCount, bestAssetName: bestAsset ? bestAsset.name : '', bestAssetSize: bestAsset ? bestAsset.size : 0,
    } : null,
    releaseError: release ? '' : '该仓库没有发布 Release 成品包',
    directDownload: !!(bestAsset && bestAsset.browser_download_url),
    downloadAsset: bestAsset ? { name: bestAsset.name, size: bestAsset.size, url: bestAsset.browser_download_url } : null,
    downloadCount, updatedAt: rd.pushed_at || rd.updated_at || card.updatedAt,
    license: rd.license && rd.license.spdx_id || '',
    stars: rd.stargazers_count || 0, forks: rd.forks_count || 0,
    cover: image || '', gallery: [image].filter(Boolean),
    targetHint: mappedTypeHint(inferredType),
    cta: bestAsset ? '一键下载并启用' : '打开原帖',
    homeUrl: rd.html_url,
    htmlUrl: rd.html_url,
  };
}

function mappedTypeHint(type) {
  return ({
    vise_plugin: '识别为 VISE 插件 · 预计安装到 plugins\\', phone_kit_app: '识别为 phone-kit App · 安装到 scripts\\phone_kit\\apps\\',
    luau_script: '识别为 Luau 脚本 · 安装到 scripts\\', rpf_override: '识别为 RPF 覆写 · 安装到 mods\\rpf\\',
    asi_dll: '识别为 ASI / DLL Mod · 安装到 mods\\',
  })[type] || '下载后再由安装识别器确定目录（不会放到根目录）';
}

async function previewWeb(url) {
  if (!/^https?:\/\//i.test(url || '')) throw new Error('链接不合法');
  let host = ''; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
  let title = host, desc = '', image = '', directLinks = [];
  try {
    const r = await U.httpText(url, { timeout: 14000, accept: 'text/html,application/xhtml+xml' });
    if (r.ok) {
      const html = r.text.slice(0, 600000);
      const getMeta = (prop) => {
        const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, 'i');
        const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, 'i');
        const m = re1.exec(html) || re2.exec(html); return m ? m[1] : '';
      };
      title = getMeta('og:title') || (() => { const m = /<title[^>]*>([^<]+)<\/title>/i.exec(html); return m ? m[1].trim() : title; })();
      desc = getMeta('og:description') || getMeta('description') || '';
      image = getMeta('og:image') || getMeta('twitter:image') || '';
      try { image = new URL(image, url).href; } catch { image = ''; }
      const linkRe = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
      const seen = new Set();
      let m;
      while ((m = linkRe.exec(html))) {
        let href = m[1]; const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;
        try { href = new URL(href, url).href; } catch { continue; }
        if (seen.has(href)) continue;
        if (/\.(zip|rar|7z|asi|dll|luau|rpf|kawpak)(\?|$)/i.test(href) || /\/download\b|downloads?\//i.test(href)) {
          if (/login|register|signup|premium|support|donate/i.test(href)) continue;
          seen.add(href);
          directLinks.push({ url: href, label: label.slice(0, 80) || baseNameFromUrl(href), isArchive: /\.(zip|rar|7z|asi|dll|luau|rpf|kawpak)(\?|$)/i.test(href) });
          if (directLinks.length >= 5) break;
        }
      }
    }
  } catch (e) { /* still return basic card */ }
  const directArchive = directLinks.find(l => l.isArchive) || null;
  const card = webToCard({ title: title || host, url, description: desc || '网页来源：XI MOD 只展示页面信息，下载前请确认来源与文件内容。', date: '' }, 0);
  return {
    ...card, title: title || host, author: host, summary: desc || card.summary,
    rawDescription: desc, desc, cover: image || card.cover || '', features: [], usage: [],
    requirements: [], missing: [], readmeFound: false,
    directDownload: !!directArchive,
    downloadUrl: directArchive ? directArchive.url : '',
    downloadLabel: directArchive ? directArchive.label : '',
    directLinks,
    targetHint: directArchive ? '找到直链：下载后再自动识别安装位置' : '没有在页面里找到直接压缩包，点击「打开原帖」查看',
    cta: directArchive ? '一键下载并启用' : '打开原帖 ↗',
    homeUrl: url, htmlUrl: url,
  };
}
function baseNameFromUrl(u) { try { return decodeURIComponent(new URL(u).pathname.split('/').pop() || 'download'); } catch { return 'download'; } }

async function downloadAndQuickInstall(opts = {}) {
  const cfg = S.getConfig();
  const source = opts.source;
  let dlUrl = '', sourceUrl = '', sourceName = source === 'github' ? 'GitHub' : '网页来源', meta = {}, suggestedName = '';
  if (source === 'github') {
    const repo = opts.repo;
    if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(String(repo || ''))) throw new Error('仓库名不合法');
    const { repo: rd, release } = await fetchGithubRepo(repo);
    if (!release || !release.assets || !release.assets.length) {
      const e = new Error('该 GitHub 仓库没有 Release 成品包（只有源码）。VI MOD 不会把源码当 Mod 安装；可以打开原帖查看安装方法。');
      e.code = 'NO_RELEASE'; e.homeUrl = rd.html_url; throw e;
    }
    let asset = null;
    if (opts.assetName) asset = release.assets.find(a => a.name === opts.assetName);
    if (!asset) asset = pickBestAsset(release.assets);
    if (!asset) { const e = new Error('Release 里没有可安装的成品文件（zip / asi / dll / luau / rpf）。'); e.code = 'NO_ASSET'; e.homeUrl = rd.html_url; throw e; }
    dlUrl = asset.browser_download_url;
    sourceUrl = rd.html_url; sourceName = 'GitHub';
    suggestedName = asset.name;
    meta = { title: rd.name, version: release.tag_name || '', author: rd.owner && rd.owner.login || '', description: rd.description || '' };
  } else if (source === 'web') {
    dlUrl = opts.downloadUrl || opts.url;
    sourceUrl = opts.homeUrl || opts.url;
    if (!dlUrl) throw new Error('没有可直接下载的文件链接，请打开原帖查看');
    sourceName = opts.sourceLabel || '网页来源';
    try { suggestedName = decodeURIComponent(new URL(dlUrl).pathname.split('/').pop() || 'mod-download'); } catch {}
    meta = { title: opts.title || '', description: opts.summary || '' };
  } else {
    throw new Error('未知下载来源');
  }
  const headerSafe = U.safeName(suggestedName || 'mod-download');
  const dlDir = path.join(S.dirs.downloads, U.uid('dl'));
  U.ensureDir(dlDir);
  const dest = path.join(dlDir, headerSafe);
  const urls = source === 'github' ? [ghMirror(dlUrl), dlUrl] : [dlUrl];
  let downloadedSize = 0; let dlErr = null;
  for (const target of urls) {
    S.logLine('operations.log', 'download start ' + target);
    try {
      await U.downloadToFile(target, dest, { timeout: 300000, headers: source === 'github' ? { 'Accept': 'application/octet-stream' } : {} });
      const stat = fs.statSync(dest);
      if (stat.size && stat.size >= 32) { downloadedSize = stat.size; dlErr = null; break; }
      dlErr = new Error('下载到的文件为空或无效');
    } catch (e) { dlErr = e; }
  }
  if (dlErr || !downloadedSize) throw dlErr || new Error('下载失败：GitHub 直连和镜像都没有成功');
  S.logLine('operations.log', 'download ok ' + dest + ' size=' + downloadedSize);
  const insp = await A.inspectPaths([dest], cfg, {
    sourceUrl, sourceName, meta, originalName: suggestedName || headerSafe,
  });
  let installed = null, record = null;
  if (insp.canInstall && insp.status === 'ready') {
    try {
      const r = await I.installInspection(insp.id, { origin: 'discover' });
      installed = true; record = r.record;
      // clean downloaded archive after successful install
      try { U.rmrf(dlDir); } catch {}
    } catch (e) {
      const fresh = await A.getInspection(insp.id).catch(() => insp);
      return { ok: true, inspection: fresh || insp, installed: false, requiresReview: true, message: e.message || String(e) };
    }
  }
  const outInsp = await A.getInspection(insp.id).catch(() => insp);
  return {
    ok: true, inspection: A.stripInternal(outInsp || insp), installed: !!installed, record,
    requiresReview: !installed, message: installed ? '已下载、安装并启用' : (insp.blockReason || '需要确认后安装'),
  };
}

module.exports = { discover, previewGithub, previewWeb, downloadAndQuickInstall, pickBestAsset, searchGithub, searchWeb, parseBingRss };