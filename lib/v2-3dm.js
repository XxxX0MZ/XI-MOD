'use strict';
/*
 * 3DM MOD站（mod.3dmgame.com）公开接口接入
 * - 搜索：POST https://mod.3dmgame.com/api/search/getModlist
 *   前端 Nuxt store 要求 page/pageSize/search/original/time/order/gameType 全部为数字或字符串，
 *   其中 original/time/order/gameType 必须是数字，传空字符串会被判为“筛选参数无效”。
 * - 详情：GET https://mod.3dmgame.com/api/mods/:id
 * - 只读取公开目录元数据与站点公开的下载资源地址，不绕过登录/付费内容。
 */
const SOURCE_KEY = '3dm';
const SOURCE_LABEL = '3DM MOD站';
const BASE_URL = 'https://mod.3dmgame.com';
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
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : s;
}
function guessGameId(gamePath, gameName) {
  const p = String(gamePath || '').trim().toLowerCase();
  const n = String(gameName || '').toLowerCase();
  if (/gta.?6|gta6|test/.test(p) || /gta.?6|侠盗猎车手6/.test(n)) return 'gta6';
  if (/gta5|grandtheftauto5/.test(p) || /gta5|侠盗猎车手5/.test(n)) return 'gta5';
  if (/cyberpunk/.test(p) || /赛博朋克/.test(n)) return 'cyberpunk2077';
  if (/skyrim|tes5/.test(p) || /上古卷轴5/.test(n)) return 'skyrimse';
  if (/fallout4/.test(p) || /辐射4/.test(n)) return 'fallout4';
  if (/residentevil4|re4/.test(p) || /生化危机4/.test(n)) return 're4';
  if (/eldenring/.test(p) || /艾尔登法环/.test(n)) return 'eldenring';
  if (/stardew/.test(p) || /星露谷/.test(n)) return 'stardewvalley';
  if (/minecraft/.test(p) || /我的世界/.test(n)) return 'minecraft';
  return '';
}

function normalizeItem(m) {
  if (!m || m.id == null || !m.mods_title) return null;
  const id = String(m.id);
  const title = decodeEnt(m.mods_title);
  const category = decodeEnt(m.mods_type_name || '其他资源');
  const gameName = decodeEnt(m.game_name || '');
  const author = decodeEnt(m.user_nickName || '3DM 作者');
  const date = isoDate(m.mods_updateTime || m.mods_createTime || '');
  const cover = fullUrl(m.mods_image_url || m.game_imgUrl || '');
  const tags = [category, gameName].filter(Boolean);
  return {
    id: SOURCE_KEY + ':' + id,
    originalId: Number(m.id),
    gameId: guessGameId(m.game_path, gameName),
    gameName,
    gamePath: decodeEnt(m.game_path || ''),
    source: SOURCE_KEY,
    sourceLabel: SOURCE_LABEL,
    title,
    author,
    summary: clip(decodeEnt([m.mods_desc || category, gameName, author ? '作者 ' + author : '', '3DM MOD站'].filter(Boolean).join(' · ')), 900),
    category,
    section: gameName || '多游戏',
    categories: tags.slice(0, 8),
    tags,
    url: BASE_URL + '/mod/' + encodeURIComponent(id),
    cover,
    downloads: Number(m.mods_download_cnt) || 0,
    stars: Number(m.mods_mark_cnt) || 0,
    likes: Number(m.mods_mark_cnt) || 0,
    views: Number(m.mods_click_cnt) || 0,
    rating: 0,
    size: '',
    platform: 'PC',
    datePublished: isoDate(m.mods_createTime || ''),
    updatedAt: date,
    version: '',
    directDownload: '',
    adult: !!m.mods_adult_content,
    isOriginal: m.mods_original === 1,
    supportGmm: !!m.support_gmm,
    sourceLive: true,
  };
}

async function postJson(url, body, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 15000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: {
        'User-Agent': UA, 'Accept': 'application/json, text/plain, */*', 'Content-Type': 'application/json',
        'Accept-Language': 'zh-CN,zh;q=0.9', 'Origin': BASE_URL, 'Referer': BASE_URL + '/',
      },
      body: JSON.stringify(body), signal: ctrl.signal, redirect: 'follow',
    });
    const text = await r.text();
    if (!r.ok) throw new Error('3DM HTTP ' + r.status);
    let j = null; try { j = JSON.parse(text); } catch { throw new Error('3DM 返回了非 JSON 内容'); }
    if (!j || j.success === false) throw new Error((j && j.msg) || '3DM 接口返回失败');
    return j;
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) throw new Error('3DM 请求超时');
    throw e;
  } finally { clearTimeout(timer); }
}
async function getJson(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 15000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept': 'application/json, text/plain, */*', 'Accept-Language': 'zh-CN,zh;q=0.9', 'Referer': BASE_URL + '/' }, signal: ctrl.signal, redirect: 'follow' });
    const text = await r.text();
    if (!r.ok) throw new Error('3DM HTTP ' + r.status);
    let j = null; try { j = JSON.parse(text); } catch { throw new Error('3DM 返回了非 JSON 内容'); }
    if (!j || j.success === false) throw new Error((j && j.msg) || '3DM 接口返回失败');
    return j;
  } catch (e) {
    if (e && (e.name === 'AbortError' || e.name === 'TimeoutError')) throw new Error('3DM 请求超时');
    throw e;
  } finally { clearTimeout(timer); }
}

async function search(q, opts) {
  opts = opts || {};
  const page = Math.max(1, Number(opts.page) || 1);
  const pageSize = Math.max(1, Math.min(36, Number(opts.pageSize) || 20));
  // 3DM 的筛选参数必须为数字；order: 0 默认综合，2 最新/更新
  const order = opts.sort === 'new' ? 2 : 0;
  const body = { page, pageSize, search: String(q || '').trim(), original: 0, time: 0, order, gameType: 0 };
  const j = await postJson(BASE_URL + '/api/search/getModlist', body, 14000);
  const data = (j && j.data) || {};
  const arr = Array.isArray(data.mods) ? data.mods : [];
  const items = arr.map(normalizeItem).filter(Boolean);
  return { items, total: Number(data.count) || items.length, page, pageSize, fetchedAt: new Date().toISOString() };
}

function normalizeDetail(d) {
  if (!d) return null;
  const id = String(d.id || '');
  const shots = (Array.isArray(d.mods_images_url) ? d.mods_images_url : [])
    .filter(Boolean).map(u => fullUrl('/static/upload/mod/' + String(u).replace(/^\/+/, '') + '@webp'));
  const resources = Array.isArray(d.mods_resource) ? d.mods_resource : [];
  const links = resources.map(r => ({
    channel: decodeEnt(r.mods_resource_name || r.mods_resource_formart || '下载'),
    url: fullUrl(r.mods_resource_url || ''),
    code: '',
    size: decodeEnt(r.mods_resource_size || ''),
    version: decodeEnt(r.mods_resource_version || ''),
    format: decodeEnt(r.mods_resource_formart || ''),
  })).filter(x => /^https?:\/\//i.test(x.url));
  const latest = resources.find(r => r.mods_resource_latest_version) || resources[0] || null;
  const latestUrl = latest ? fullUrl(latest.mods_resource_url || '') : '';
  const description = decodeEnt(d.mods_content || d.mods_desc || '');
  return {
    id: Number(d.id) || 0,
    title: decodeEnt(d.mods_title || ''),
    author: decodeEnt(d.mods_author || d.user_nickName || ''),
    category: decodeEnt(d.mods_type_name || ''),
    gameName: decodeEnt(d.game_name || ''),
    gameId: guessGameId(d.game_path, d.game_name),
    version: decodeEnt(d.mods_version || ''),
    size: latest ? decodeEnt(latest.mods_resource_size || '') : '',
    updatedAt: isoDate(d.mods_updateTime || ''),
    datePublished: isoDate(d.mods_createTime || ''),
    downloads: Number(d.mods_download_cnt) || 0,
    views: Number(d.mods_click_cnt) || 0,
    stars: Number(d.mods_mark_cnt) || 0,
    supportGmm: !!d.support_gmm,
    originalUrl: decodeEnt(d.mods_original_url || ''),
    license: decodeEnt(d.mods_license || ''),
    description,
    screenshots: [fullUrl(d.mods_image_url || '')].concat(shots).filter(Boolean),
    downloadLinks: links,
    directDownload: latestUrl,
    url: BASE_URL + '/mod/' + encodeURIComponent(id),
  };
}

async function fetchDetail(id) {
  const num = String(id == null ? '' : id).replace(/[^0-9]/g, '');
  if (!num) throw new Error('无效的 3DM 条目 ID');
  const j = await getJson(BASE_URL + '/api/mods/' + encodeURIComponent(num), 14000);
  const d = j.data || null;
  if (!d) throw new Error('3DM 没有返回详情');
  return normalizeDetail(d);
}

async function fetchItemDetail(id) {
  const detail = await fetchDetail(id);
  const base = normalizeItem({
    id: detail.id, mods_title: detail.title, mods_desc: detail.description, mods_type_name: detail.category,
    game_name: detail.gameName, game_path: '', user_nickName: detail.author, mods_image_url: detail.screenshots[0] || '',
    mods_updateTime: detail.updatedAt, mods_createTime: detail.datePublished, mods_download_cnt: detail.downloads,
    mods_mark_cnt: detail.stars, mods_click_cnt: detail.views, mods_original: 0,
  }) || {};
  return Object.assign(base, {
    id: SOURCE_KEY + ':' + detail.id, originalId: detail.id, source: SOURCE_KEY, sourceLabel: SOURCE_LABEL,
    gameId: detail.gameId, gameName: detail.gameName, title: detail.title, author: detail.author,
    summary: clip([detail.description, detail.gameName, detail.author ? '作者 ' + detail.author : '', '3DM MOD站'].filter(Boolean).join(' · '), 1200),
    url: detail.url, cover: detail.screenshots[0] || '', version: detail.version, size: detail.size,
    directDownload: detail.directDownload || '', updatedAt: detail.updatedAt, datePublished: detail.datePublished,
    category: detail.category || '其他资源', categories: [detail.category, detail.gameName].filter(Boolean),
    tags: [detail.category, detail.gameName].filter(Boolean), downloads: detail.downloads, stars: detail.stars,
    views: detail.views, sourceLive: true, _detail: detail,
  });
}

module.exports = { SOURCE_KEY, SOURCE_LABEL, BASE_URL, normalizeItem, normalizeDetail, search, fetchDetail, fetchItemDetail };