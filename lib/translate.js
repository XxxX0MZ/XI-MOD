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
const providerCooldown = { youdao: 0, mymemory: 0 };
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
  if (/[\u3040-\u30ff]/.test(text)) return 'ja';
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  // Only treat mixed text as English when the Chinese portion is incidental (a category prefix),
  // not when the description itself is Chinese mixed with English game names.
  if (latin >= 8 && latin > cjk * 2.5) return 'en';
  if (cjk >= 2) return 'zh-CN';
  if (/[àâçéèêëîïôûùüÿœ]/i.test(text)) return 'fr';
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
      if (isZhTarget && !/^zh/i.test(String(source))) {
        try { parts.push(await callYoudao(chunk, source, target)); provider = 'Youdao'; done = true; } catch (e) { /* fall through to MyMemory */ }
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

module.exports = { SUPPORTED, translateBatch, translateOne, detectSource, splitChunks, cacheStats, _cacheFile: CACHE_FILE };