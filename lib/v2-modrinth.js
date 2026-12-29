'use strict';
/*
 * Modrinth 官方公开 API v2 接入（无需 Key）
 * - 搜索：GET https://api.modrinth.com/v2/search?query=&limit=&offset=&index=
 * - 详情：GET https://api.modrinth.com/v2/project/:id
 * - 版本：GET https://api.modrinth.com/v2/project/:id/version
 * 主要覆盖 Minecraft 生态，也包含部分其它游戏项目；只使用官方公开接口。
 */
const SOURCE_KEY = 'modrinth';
const SOURCE_LABEL = 'Modrinth';
const BASE_URL = 'https://modrinth.com';
const API = 'https://api.modrinth.com/v2';
const UA = 'XI-MOD/2.3.33 (github.com/XxxX0MZ/XI-MOD)';

function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) : s; }
function fullIcon(u) { return String(u || '').trim(); }
function isoDate(d) {
  const s = String(d || '').trim();
  if (!s) return '';
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : s;
}

function normalizeHit(p) {
  if (!p || !p.project_id || !p.title) return null;
  const slug = p.slug || p.project_id;
  const cats = Array.isArray(p.display_categories) && p.display_categories.length ? p.display_categories : (Array.isArray(p.categories) ? p.categories : []);
  return {
    id: SOURCE_KEY + ':' + slug,
    originalId: p.project_id,
    slug,
    gameId: '',
    gameName: 'Minecraft · Modrinth',
    source: SOURCE_KEY,
    sourceLabel: SOURCE_LABEL,
    title: String(p.title || '').trim(),
    author: String(p.author || p.organization || 'Modrinth'),
    summary: clip(String(p.description || ''), 900),
    category: cats[0] || 'Mod',
    section: 'Minecraft',
    categories: cats.slice(0, 10),
    tags: cats.slice(0, 10),
    url: BASE_URL + '/project/' + encodeURIComponent(slug),
    cover: fullIcon(p.icon_url),
    downloads: Number(p.downloads) || 0,
    stars: Number(p.follows) || 0,
    likes: Number(p.follows) || 0,
    views: 0,
    rating: 0,
    size: '',
    platform: 'Modrinth',
    datePublished: isoDate(p.date_created || ''),
    updatedAt: isoDate(p.date_modified || ''),
    version: String(p.latest_version || ''),
    directDownload: '',
    adult: false,
    sourceLive: true,
  };
}

async function getJson(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 14000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json' }, signal: ctrl.signal, redirect: 'follow' });
    const text = await r.text();
    if (!r.ok) throw new Error('Modrinth HTTP ' + r.status);
    let j = null; try { j = JSON.parse(text); } catch { throw new Error('Modrinth 返回了非 JSON 内容'); }
    return j;
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) throw new Error('Modrinth 请求超时');
    throw e;
  } finally { clearTimeout(timer); }
}

async function search(q, opts) {
  opts = opts || {};
  const limit = Math.max(1, Math.min(36, Number(opts.limit) || 20));
  const offset = Math.max(0, Number(opts.offset) || 0);
  const indexMap = { new: 'newest', downloads: 'downloads', hot: 'relevance', relevance: 'relevance', updated: 'updated', follows: 'follows' };
  const index = indexMap[opts.sort || 'relevance'] || 'relevance';
  const params = new URLSearchParams({ query: String(q || '').trim(), limit: String(limit), offset: String(offset), index });
  const j = await getJson(API + '/search?' + params.toString(), 14000);
  const hits = Array.isArray(j.hits) ? j.hits : [];
  return { items: hits.map(normalizeHit).filter(Boolean), total: Number(j.total_hits) || hits.length, offset, limit, fetchedAt: new Date().toISOString() };
}

async function fetchDetail(id) {
  const raw = String(id == null ? '' : id).replace(/^modrinth:/i, '').trim();
  if (!raw) throw new Error('无效的 Modrinth 条目 ID');
  const d = await getJson(API + '/project/' + encodeURIComponent(raw), 14000);
  let versions = [];
  try {
    const v = await getJson(API + '/project/' + encodeURIComponent(raw) + '/version', 14000);
    if (Array.isArray(v)) versions = v;
  } catch {}
  const files = [];
  for (const v of versions.slice(0, 6)) {
    const f = (v.files || [])[0];
    if (f && f.url) files.push({
      channel: String(f.filename || v.name || '下载'),
      url: f.url,
      code: '',
      size: f.size ? (f.size >= 1048576 ? (f.size / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(f.size / 1024)) + ' KB') : '',
      version: String(v.version_number || v.name || ''),
      format: 'Modrinth CDN',
    });
  }
  const gallery = (Array.isArray(d.gallery) ? d.gallery : []).map(g => (g && (g.url || g.raw_url || '')) || '').filter(Boolean);
  const latest = files[0] || null;
  const cats = Array.isArray(d.categories) ? d.categories : [];
  return {
    id: Number(0),
    projectId: d.id || raw,
    slug: d.slug || raw,
    title: String(d.title || ''),
    author: String(d.team || 'Modrinth'),
    category: cats[0] || 'Mod',
    gameName: 'Minecraft · Modrinth',
    version: versions[0] ? String(versions[0].version_number || '') : '',
    size: latest ? latest.size : '',
    updatedAt: isoDate(d.updated || ''),
    datePublished: isoDate(d.published || ''),
    downloads: Number(d.downloads) || 0,
    views: 0,
    stars: Number(d.followers) || 0,
    description: clip(String(d.body || d.description || '').replace(/\r/g, ''), 8000),
    screenshots: gallery,
    downloadLinks: files,
    directDownload: latest ? latest.url : '',
    originalUrl: d.source_url || '',
    license: d.license && d.license.id ? String(d.license.id) : '',
    url: BASE_URL + '/project/' + encodeURIComponent(d.slug || raw),
  };
}

async function fetchItemDetail(id) {
  const detail = await fetchDetail(id);
  const item = {
    id: SOURCE_KEY + ':' + (detail.slug || detail.projectId),
    originalId: detail.projectId,
    slug: detail.slug,
    gameId: '',
    gameName: detail.gameName,
    source: SOURCE_KEY,
    sourceLabel: SOURCE_LABEL,
    title: detail.title,
    author: detail.author,
    summary: clip(detail.description || '', 1200),
    category: detail.category,
    section: 'Minecraft',
    categories: [detail.category],
    tags: [detail.category, 'Modrinth'].filter(Boolean),
    url: detail.url,
    cover: (detail.screenshots || [])[0] || '',
    downloads: detail.downloads,
    stars: detail.stars,
    likes: detail.stars,
    views: 0,
    rating: 0,
    size: detail.size,
    platform: 'Modrinth',
    datePublished: detail.datePublished,
    updatedAt: detail.updatedAt,
    version: detail.version,
    directDownload: detail.directDownload,
    adult: false,
    sourceLive: true,
  };
  return { item, detail };
}

module.exports = { SOURCE_KEY, SOURCE_LABEL, BASE_URL, normalizeHit, search, fetchDetail, fetchItemDetail };