'use strict';
/*
 * VI MOD translation helper
 * - Mod descriptions / UI -> 16 languages (见 SUPPORTED)
 * - Uses MyMemory public API (no key) with persistent cache in data/translations.json
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dns = require('dns');
try { if (typeof dns.setDefaultResultOrder === 'function') dns.setDefaultResultOrder('ipv4first'); } catch {}
const S = require('./store');

const CACHE_FILE = path.join(S.dirs.data, 'translations.json');
const BUILTIN_FILE = path.join(__dirname, '..', 'catalog', 'mod-translations.seed.json');
const SUPPORTED = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'de', 'fr', 'es', 'pt', 'ru', 'it', 'ar', 'tr', 'vi', 'th', 'id'];
const CONTACT = '';
let cache = null;
let saveTimer = null;
// 免费翻译接口会限流：命中 403/429 后短暂熔断，避免每个条目都白等超时把界面卡在“翻译中”
const providerCooldown = { edge: 0, google: 0, youdao: 0, mymemory: 0 };
const EDGE_LANG = { 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant', en: 'en', ja: 'ja', ko: 'ko', de: 'de', fr: 'fr', es: 'es', pt: 'pt', ru: 'ru', it: 'it', ar: 'ar', tr: 'tr', vi: 'vi', th: 'th', id: 'id' };
function mapEdgeLang(c) { return EDGE_LANG[c] || c || ''; }
function providerCooling(name) { return (providerCooldown[name] || 0) > Date.now(); }
function coolProvider(name, ms) { providerCooldown[name] = Date.now() + (ms || 60000); }

function loadCache() {
  if (cache) return cache;
  cache = {};
  // 随安装包内置的 Mod 目录常用中文译文（离线也可显示中文；之后新译文写入本机缓存覆盖）
  try {
    const b = JSON.parse(fs.readFileSync(BUILTIN_FILE, 'utf8'));
    if (b && b.map && typeof b.map === 'object') Object.assign(cache, b.map);
  } catch {}
  try {
    const user = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')) || {};
    if (user && typeof user === 'object') Object.assign(cache, user);
  } catch {}
  return cache;
}
function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try { fs.writeFileSync(CACHE_FILE, JSON.stringify(cache), 'utf8'); } catch {}
  }, 350);
}
function cacheKey(from, to, text) {
  return from + '|' + to + '|' + crypto.createHash('sha1').update(text).digest('hex');
}
function detectSource(text) {
  const s = String(text || '');
  // 按文字系统判断源语言：日文假名 / 韩文谚文 / 中文汉字 / 西里尔 / 拉丁
  if (/[\u3040-\u30ff\u31f0-\u31ff]/.test(s)) return 'ja';
  if (/[\uac00-\ud7af\u1100-\u11ff]/.test(s)) return 'ko';
  if (/[\u0400-\u04ff]/.test(s)) return 'ru';
  if (/[\u0600-\u06ff]/.test(s)) return 'ar';
  if (/[\u0e00-\u0e7f]/.test(s)) return 'th';
  const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  // 中文里夹着英文产品名/说明时整体按中文处理（目标为其他语言时由翻译引擎连同英文一起翻）
  if (cjk >= 3) return 'zh-CN';
  if (cjk >= 1 && (latin < 8 || cjk * 3 >= latin)) return 'zh-CN';
  if (latin >= 8 && latin > cjk * 2.5) return 'en';
  if (cjk >= 1 && latin < 4) return 'zh-CN';
  if (/[äöüß]/i.test(s)) return 'de';
  if (/[àâçéèêëîïôûùüÿœ]/i.test(s)) return 'fr';
  if (/[ñ¿¡]/i.test(s)) return 'es';
  return 'en';
}
function looksChinese(text) { return /[\u4e00-\u9fff]/.test(text); }
function normalize(text) {
  return String(text == null ? '' : text).replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}
function splitChunks(text, max = 460) {
  const out = [];
  let rest = text;
  while (rest.length > max) {
    let cut = -1;
    const window = rest.slice(0, max);
    for (const re of [/\n/g, /[。！？.!?]\s*/g, /[;；,，]\s*/g, /\s+/g]) {
      let m, last = -1;
      while ((m = re.exec(window))) last = m.index + m[0].length;
      if (last > max * 0.45) { cut = last; break; }
    }
    if (cut < 1) cut = max;
    out.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out.filter(Boolean);
}
async function translateEdgeBatch(texts, to, from) {
  // 微软 Edge 翻译新端点：POST JSON 字符串数组，无需令牌，支持批量与自动检测，是目前最稳的免费通道
  if (!Array.isArray(texts) || !texts.length) return [];
  if (providerCooling('edge')) { const e = new Error('edge rate limited'); e.code = 'RATE_LIMIT'; throw e; }
  const toCode = mapEdgeLang(to);
  const fromCode = (!from || from === 'auto') ? '' : mapEdgeLang(from);
  const url = 'https://edge.microsoft.com/translate/translatetext?from=' + encodeURIComponent(fromCode) + '&to=' + encodeURIComponent(toCode) + '&isEnterpriseClient=false';
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 14000);
  try {
    const res = await fetch(url, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36' },
      body: JSON.stringify(texts.map(t => String(t == null ? '' : t))),
    });
    if (res.status === 403 || res.status === 429) { coolProvider('edge', 20000); const e = new Error('edge http ' + res.status); e.code = 'RATE_LIMIT'; throw e; }
    if (!res.ok) throw new Error('edge http ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data) || data.length !== texts.length) throw new Error('edge bad response');
    return data.map(row => {
      const t = row && Array.isArray(row.translations) && row.translations[0] && row.translations[0].text;
      return typeof t === 'string' ? t.trim() : '';
    });
  } finally { clearTimeout(timer); }
}
async function callEdgeSingle(text, from, to) {
  const arr = await translateEdgeBatch([text], to, from);
  const out = arr && arr[0];
  if (!out) throw new Error('edge empty translation');
  return out;
}
async function callGoogle(text, from, to) {
  // 公开的 Google 翻译网页端通道：不要求密钥，支持全部 16 种目标语言与自动方向，质量明显高于 MyMemory
  if (providerCooling('google')) throw new Error('google rate limited');
  const map = { 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW' };
  const q = new URLSearchParams({ client: 'gtx', sl: map[from] || from || 'auto', tl: map[to] || to, dt: 't', q: text });
  const url = 'https://translate.googleapis.com/translate_a/single?' + q.toString();
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36', 'Accept': 'application/json' } });
    if (res.status === 403 || res.status === 429) { coolProvider('google', 25000); throw new Error('google http ' + res.status); }
    if (!res.ok) throw new Error('google http ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data) || !Array.isArray(data[0])) throw new Error('google bad response');
    const out = data[0].map(seg => (Array.isArray(seg) && typeof seg[0] === 'string') ? seg[0] : '').join('').trim();
    if (!out) throw new Error('google empty translation');
    return out.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  } finally { clearTimeout(timer); }
}
async function callYoudao(text, from, to) {
  // 有道公开词典接口：支持 en/fr/ja/de/es/ru → zh-CHS 整句翻译，无需密钥
  if (!/^zh/i.test(String(to))) throw new Error('youdao unsupported target');
  const leMap = { en: 'en', fr: 'fr', ja: 'ja', de: 'de', es: 'es', ru: 'ru' };
  if (providerCooling('youdao')) throw new Error('youdao rate limited');
  const le = leMap[String(from || '').split('-')[0].toLowerCase()] || 'en';
  const url = 'https://dict.youdao.com/jsonapi_s?' + new URLSearchParams({ q: text, le }).toString();
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36', 'Accept': 'application/json' } });
    if (res.status === 403 || res.status === 429) { coolProvider('youdao'); throw new Error('youdao http ' + res.status); }
    if (!res.ok) throw new Error('youdao http ' + res.status);
    const data = await res.json();
    const fanyi = data && data.fanyi;
    const text2 = fanyi && typeof fanyi.tran === 'string' ? fanyi.tran : '';
    if (!text2 || !text2.trim()) throw new Error('youdao empty translation');
    return text2.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
  } finally { clearTimeout(timer); }
}
// 按 UTF-8 字节切分，避免 MyMemory 的 ~500 字节请求上限导致长文本被截断
function splitByBytes(text, maxBytes) {
  const out = [];
  let rest = String(text || '').trim();
  maxBytes = maxBytes || 380;
  while (rest && Buffer.byteLength(rest, 'utf8') > maxBytes) {
    let cut = 0, bytes = 0, lastBreak = 0;
    for (const ch of rest) {
      const b = Buffer.byteLength(ch, 'utf8');
      if (bytes + b > maxBytes) break;
      bytes += b; cut += ch.length;
      if (/[\n。！？.!?;；,，、\s]/.test(ch)) lastBreak = cut;
    }
    if (cut < 1) { cut = Array.from(rest)[0].length; }
    if (lastBreak > cut * 0.45) cut = lastBreak;
    const head = rest.slice(0, cut).trim();
    if (head) out.push(head);
    rest = rest.slice(cut).trim();
  }
  if (rest) out.push(rest);
  return out.filter(Boolean);
}
async function callMyMemory(chunk, from, to) {
  if (providerCooling('mymemory')) throw new Error('translate rate limited');
  const q = new URLSearchParams({ q: chunk, langpair: from + '|' + to });
    if (CONTACT) q.set('de', CONTACT);
  const url = 'https://api.mymemory.translated.net/get?' + q.toString();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'XI-MOD/2.3.12' } });
    if (res.status === 403 || res.status === 429) { coolProvider('mymemory'); throw new Error('translate http ' + res.status); }
    if (!res.ok) throw new Error('translate http ' + res.status);
    const data = await res.json();
    if (data && data.quotaFinished) throw new Error('translation quota reached');
    const status = data && data.responseStatus;
    if (status && Number(status) !== 200) throw new Error(String((data && data.responseDetails) || ('status ' + status)));
    const text = data && data.responseData && data.responseData.translatedText;
    if (!text || typeof text !== 'string') throw new Error('empty translation');
    return text.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').trim();
  } finally { clearTimeout(timer); }
}
async function translateOne(text, target, sourceOpt) {
  const srcText = normalize(text);
  if (!srcText) return { text: srcText, translated: false, unchanged: true };
  if (srcText.length > 5000) return { text: srcText.slice(0, 5000), translated: false, error: 'text too long' };
  const source = SUPPORTED.includes(sourceOpt) ? sourceOpt : detectSource(srcText);
  if (source === target) return { text: srcText, translated: false, unchanged: true };
  const key = cacheKey(source, target, srcText);
  const c = loadCache();
  if (c[key] && typeof c[key] === 'string') return { text: c[key], translated: true, cached: true };
  try {
    const isZhTarget = /^zh/i.test(String(target));
    const chunks = splitChunks(srcText, isZhTarget ? 900 : 1600);
    const parts = []; let provider = '';
    for (const chunk of chunks) {
      let done = false;
      // 首选微软 Edge 新端点（无需令牌、批量稳定）；再回退 Google / 有道 / MyMemory
      try { parts.push(await callEdgeSingle(chunk, source, target)); provider = provider || 'Microsoft Edge'; done = true; } catch (e) { /* fall through */ }
      if (!done) {
        try { parts.push(await callGoogle(chunk, source, target)); provider = provider || 'Google'; done = true; } catch (e) { /* fall through */ }
      }
      if (!done && isZhTarget && !/^zh/i.test(String(source))) {
        try { parts.push(await callYoudao(chunk, source, target)); provider = provider || 'Youdao'; done = true; } catch (e) { /* fall through */ }
      }
      if (!done) {
        const safeChunks = splitByBytes(chunk, 380);
        for (const safe of safeChunks) {
          let piece;
          piece = await callMyMemory(safe, source, target);
          parts.push(piece); provider = provider || 'MyMemory';
        }
      }
    }
    const out = parts.join(isZhTarget ? '' : ' ').replace(/\s+([,.;:!?，。；：！？])/g, '$1').trim();
    if (!out) throw new Error('empty translation');
    c[key] = out;
    scheduleSave();
    return { text: out, translated: true, cached: false, provider };
  } catch (e) {
    return { text: srcText, translated: false, error: String(e && e.message ? e.message : e) };
  }
}
async function translateBatch(texts, target, sourceOpt) {
  if (!SUPPORTED.includes(target)) throw new Error('不支持的目标语言');
  const arr = (Array.isArray(texts) ? texts : []).slice(0, 50).map(t => String(t == null ? '' : t));
  const results = new Array(arr.length);
  let idx = 0;
  async function worker() {
    while (idx < arr.length) {
      const i = idx++;
      results[i] = await translateOne(arr[i], target, sourceOpt);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  return results;
}
function cacheStats() {
  const c = loadCache();
  return { entries: Object.keys(c).length, file: CACHE_FILE };
}

module.exports = { SUPPORTED, translateBatch, translateOne, detectSource, splitChunks, cacheStats, translateEdgeBatch, _cacheFile: CACHE_FILE };