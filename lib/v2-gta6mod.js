'use strict';
/*
 * GTA6MOD 中文社区（gta6mod.cc / 毛豆6中文网）目录接入
 * - 列表接口：GET https://gta6mod.cc/api/mods-list
 * - 详情接口：GET https://gta6mod.cc/api/mods/:id
 * - 只同步公开目录元数据；下载渠道为站点公开的网盘链接，不伪造直链下载。
 */
const fs = require('fs');
const path = require('path');

const SOURCE_KEY = 'gta6mod';
const SOURCE_LABEL = 'GTA6MOD 中文社区';
const BASE_URL = 'https://gta6mod.cc';
const SEED_FILE = path.join(__dirname, '..', 'catalog', 'gta6mod.seed.json');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36 XI-MOD/2.3';

function decodeEnt(s) {
  return String(s || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
function clip(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) : s; }
function fullUrl(u) {
  const raw = String(u || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('//')) return 'https:' + raw;
  return BASE_URL + (raw.startsWith('/') ? raw : '/' + raw);
}
function isoDate(d) {
  const s = String(d || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : s;
}

function normalizeItem(m) {
  if (!m || m.id == null || !m.title) return null;
  const id = String(m.id);
  const title = decodeEnt(m.title);
  const category = decodeEnt(m.category || '其他资源');
  const platform = decodeEnt(m.platform || 'PC 版');
  const author = decodeEnt(m.author || '毛豆6社区');
  const size = decodeEnt(m.size || '');
  const date = isoDate(m.date || '');
  const badges = [];
  if (m.isTop) badges.push('置顶');
  if (m.isHot || m.recentHot) badges.push('热门');
  if (m.isNew) badges.push('新作');
  if (m.newbieEssential) badges.push('新手必备');
  const summaryBits = [category, platform, size, author ? '作者 ' + author : '', 'GTA6MOD 中文社区'].filter(Boolean);
  return {
    id: SOURCE_KEY + ':' + id,
    originalId: Number(m.id),
    modCode: decodeEnt(m.modCode || ''),
    gameId: 'gta6',
    gameName: 'GTA VI',
    source: SOURCE_KEY,
    sourceLabel: SOURCE_LABEL,
    title,
    author,
    summary: clip(decodeEnt(summaryBits.join(' · ')), 900),
    category,
    section: platform,
    categories: [category, platform, ...badges].filter(Boolean).slice(0, 12),
    tags: [category, platform, ...badges].filter(Boolean),
    url: BASE_URL + '/mod/' + encodeURIComponent(id),
    cover: fullUrl(m.cover || ''),
    downloads: Number(m.downloads) || 0,
    stars: Number(m.likes) || 0,
    likes: Number(m.likes) || 0,
    rating: Number(m.rating) || 0,
    views: 0,
    size,
    platform,
    datePublished: date,
    updatedAt: date,
    version: '',
    directDownload: '',
    adult: false,
    sourceLive: true,
    _gta6mod: {
      modId: Number(m.id),
      modCode: decodeEnt(m.modCode || ''),
      isTop: !!m.isTop, isHot: !!m.isHot, isNew: !!m.isNew,
      newbieEssential: !!m.newbieEssential, hasLinks: !!m.hasLinks,
      isArchive: !!m.isArchive, recentHot: !!m.recentHot,
    },
  };
}

async function fetchJson(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 15000);
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept': 'application/json, text/plain, */*', 'Accept-Language': 'zh-CN,zh;q=0.9' },
      signal: ctrl.signal, redirect: 'follow',
    });
    const text = await r.text();
    if (!r.ok) throw new Error('gta6mod.cc HTTP ' + r.status);
    let j = null;
    try { j = JSON.parse(text); } catch { throw new Error('gta6mod.cc 返回了非 JSON 内容'); }
    if (!j || j.success === false) throw new Error((j && j.message) || 'gta6mod.cc 接口返回失败');
    return j;
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) throw new Error('gta6mod.cc 请求超时');
    throw e;
  } finally { clearTimeout(timer); }
}

async function fetchList() {
  const j = await fetchJson(BASE_URL + '/api/mods-list', 25000);
  const arr = Array.isArray(j.data) ? j.data : (Array.isArray(j.items) ? j.items : []);
  const items = arr.map(normalizeItem).filter(Boolean);
  if (!items.length) throw new Error('gta6mod.cc 列表接口没有返回可收录条目');
  return { items, total: items.length, fetchedAt: new Date().toISOString() };
}

function normalizeDetail(d) {
  if (!d) return null;
  const desc = decodeEnt(d.description || '');
  const shots = (Array.isArray(d.screenshots) ? d.screenshots : (Array.isArray(d.pics) ? d.pics : [])).map(fullUrl).filter(Boolean);
  const links = (Array.isArray(d.downloadLinks) ? d.downloadLinks : []).map(x => ({
    channel: decodeEnt(x.channel || x.name || '下载'),
    url: fullUrl(x.url || x.href || ''),
    code: decodeEnt(x.code || x.pwd || ''),
  })).filter(x => /^https?:\/\//i.test(x.url));
  const features = Array.isArray(d.features) ? d.features.map(decodeEnt).filter(Boolean) : [];
  return {
    id: Number(d.id) || 0,
    modCode: decodeEnt(d.modCode || ''),
    title: decodeEnt(d.title || ''),
    category: decodeEnt(d.category || ''),
    platform: decodeEnt(d.platform || ''),
    author: decodeEnt(d.author || ''),
    date: isoDate(d.date || ''),
    size: decodeEnt(d.size || ''),
    downloads: Number(d.downloads) || 0,
    likes: Number(d.likes) || 0,
    rating: Number(d.rating) || 0,
    description: desc,
    features,
    screenshots: shots,
    tutorial: decodeEnt(d.tutorial || ''),
    downloadLinks: links,
    url: BASE_URL + '/mod/' + encodeURIComponent(String(d.id || '')),
  };
}

async function fetchDetail(id) {
  const num = String(id == null ? '' : id).replace(/[^0-9]/g, '');
  if (!num) throw new Error('无效的 gta6mod.cc 条目 ID');
  const j = await fetchJson(BASE_URL + '/api/mods/' + encodeURIComponent(num), 15000);
  const d = j.data || j.item || null;
  if (!d) throw new Error('gta6mod.cc 没有返回详情');
  return normalizeDetail(d);
}

function loadSeed() {
  try {
    const doc = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8'));
    if (doc && Array.isArray(doc.items)) return doc;
  } catch {}
  return { items: [], total: 0, fetchedAt: '', source: 'gta6mod.cc' };
}

module.exports = {
  SOURCE_KEY, SOURCE_LABEL, BASE_URL, SEED_FILE,
  normalizeItem, normalizeDetail, fetchList, fetchDetail, loadSeed,
};
