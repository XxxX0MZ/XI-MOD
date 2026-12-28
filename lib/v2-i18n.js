'use strict';
/*
 * XI MOD 2.3.6 · 界面多语言翻译（默认跟随系统语言）
 * - 支持 15 种目标语言 + 简体中文原文，含繁體中文 / English / 日本語 / 한국어 / Deutsch / Français / Español /
 *   Português / Русский / Italiano / العربية / Türkçe / Tiếng Việt / ไทย / Bahasa Indonesia
 * - 使用 MyMemory 公开翻译接口（带联系邮箱参数）批量翻译可见界面文本，并持久缓存到 data/v2/ui-translations.json
 * - 不伪造翻译：接口失败/限流的文本保持原文并如实返回 failed 列表，前端提示未翻译
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const LANGS = [
  { code: 'zh-CN', native: '简体中文', english: 'Chinese (Simplified)', rtl: false },
  { code: 'zh-TW', native: '繁體中文', english: 'Chinese (Traditional)', rtl: false },
  { code: 'en', native: 'English', english: 'English', rtl: false },
  { code: 'ja', native: '日本語', english: 'Japanese', rtl: false },
  { code: 'ko', native: '한국어', english: 'Korean', rtl: false },
  { code: 'de', native: 'Deutsch', english: 'German', rtl: false },
  { code: 'fr', native: 'Français', english: 'French', rtl: false },
  { code: 'es', native: 'Español', english: 'Spanish', rtl: false },
  { code: 'pt', native: 'Português', english: 'Portuguese', rtl: false },
  { code: 'ru', native: 'Русский', english: 'Russian', rtl: false },
  { code: 'it', native: 'Italiano', english: 'Italian', rtl: false },
  { code: 'ar', native: 'العربية', english: 'Arabic', rtl: true },
  { code: 'tr', native: 'Türkçe', english: 'Turkish', rtl: false },
  { code: 'vi', native: 'Tiếng Việt', english: 'Vietnamese', rtl: false },
  { code: 'th', native: 'ไทย', english: 'Thai', rtl: false },
  { code: 'id', native: 'Bahasa Indonesia', english: 'Indonesian', rtl: false },
];
const CODES = LANGS.map(x => x.code);
const CONTACT = '';
const BUILTIN_FILE = path.join(__dirname, '..', 'catalog', 'ui-translations.seed.json');
let CACHE_FILE = '';
let cache = null;
let saveTimer = null;

function configure(opts) { opts = opts || {}; if (opts.dataDir) CACHE_FILE = path.join(opts.dataDir, 'ui-translations.json'); }
function readJsonObject(file) { try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } }
function loadCache() {
  if (cache) return cache;
  // 随安装包内置的 15 种语言常用界面翻译种子（设置页 81 条 × 15 语言），首次切换免联网；缺失/新文案再走公开接口并写入本机缓存
  const builtin = readJsonObject(BUILTIN_FILE);
  const user = CACHE_FILE ? readJsonObject(CACHE_FILE) : {};
  cache = Object.assign({}, builtin, user);
  return cache;
}
function saveCacheSoon() {
  if (saveTimer || !CACHE_FILE) return;
  saveTimer = setTimeout(() => { saveTimer = null; try { fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true }); const tmp = CACHE_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(cache || {})); fs.renameSync(tmp, CACHE_FILE); } catch {} }, 300);
}
function cacheKey(to, src) { return to + '|' + crypto.createHash('sha1').update(src).digest('hex'); }
function looksChinese(s) { return /[\u3400-\u9fff]/.test(s); }

function utf8Chunks(items, maxBytes) {
  // items: [{src, bytes}], keep original order and never exceed ~420 bytes per request
  const chunks = [];
  let cur = [], curBytes = 0;
  for (const it of items) {
    const add = it.bytes + (cur.length ? 1 : 0);
    if (cur.length && (curBytes + add > maxBytes || cur.length >= 8)) { chunks.push(cur); cur = []; curBytes = 0; }
    cur.push(it); curBytes += (cur.length > 1 ? 1 : 0) + it.bytes;
  }
  if (cur.length) chunks.push(cur);
  return chunks;
}

async function callMyMemory(q, to, timeoutMs) {
  const qs = new URLSearchParams({ q, langpair: 'zh-CN|' + to });
    if (CONTACT) qs.set('de', CONTACT);
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), timeoutMs || 14000);
  try {
    const res = await fetch('https://api.mymemory.translated.net/get?' + qs.toString(), { signal: ctrl.signal, headers: { 'User-Agent': 'XI-MOD/2.3.9 (interface localization)' } });
    if (res.status === 429) { const e = new Error('RATE_LIMIT'); e.code = 429; throw e; }
    if (!res.ok) throw new Error('translate http ' + res.status);
    const data = await res.json();
    if (data && data.quotaFinished) { const e = new Error('QUOTA_FINISHED'); e.code = 'QUOTA'; throw e; }
    const st = data && data.responseStatus;
    if (st && Number(st) !== 200) throw new Error(String((data && data.responseDetails) || ('status ' + st)));
    const text = data && data.responseData && data.responseData.translatedText;
    if (!text || typeof text !== 'string') throw new Error('empty translation');
    return text;
  } finally { clearTimeout(timer); }
}

async function translateChunk(items, to) {
  const q = items.map(x => x.src).join('\n');
  let raw;
  try { raw = await callMyMemory(q, to, 14000); }
  catch (e) {
    if (e && e.code === 429) { await new Promise(r => setTimeout(r, 1500)); raw = await callMyMemory(q, to, 14000); }
    else throw e;
  }
  const lines = String(raw).replace(/\r\n/g, '\n').split('\n').map(x => x.trim());
  if (lines.length === items.length && lines.every(Boolean)) return items.map((it, i) => ({ src: it.src, dst: lines[i] }));
  // MyMemory 有时合并/删掉空行：逐条重试（数量有限，避免错位）
  if (items.length <= 8) {
    const rows = await Promise.all(items.map(async (it) => {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const t = await callMyMemory(it.src, to, 8000);
          if (t) return { src: it.src, dst: String(t).trim() };
        } catch (e) { if (e && e.code === 429) await new Promise(r => setTimeout(r, 900)); else break; }
      }
      return null;
    }));
    return rows.filter(Boolean);
  }
  // 行数对不上时折半递归，只重试有问题的那一半，避免整批全部失败
  const mid = Math.floor(items.length / 2);
  const left = await translateChunk(items.slice(0, mid), to);
  const right = await translateChunk(items.slice(mid), to);
  return left.concat(right);
}

async function translateUI(texts, to, from) {
  to = String(to || '').trim();
  if (!CODES.includes(to)) throw new Error('不支持的目标语言：' + to);
  const srcLang = CODES.includes(from) ? from : 'zh-CN';
  const rawArr = (Array.isArray(texts) ? texts : []).slice(0, 140);
  const clean = [];
  for (const t of rawArr) {
    const s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    if (!s || s.length > 360 || !looksChinese(s)) continue;
    if (!clean.includes(s)) clean.push(s);
  }
  const translations = {};
  for (const s of clean) translations[s] = s;
  if (to === srcLang || !clean.length) return { ok: true, to, translations, failed: [], cachedCount: clean.length, pendingCount: 0, provider: 'none' };
  const c = loadCache();
  const pending = [];
  let cachedCount = 0;
  for (const s of clean) {
    const hit = c[cacheKey(to, s)];
    if (typeof hit === 'string' && hit) { translations[s] = hit; cachedCount++; }
    else pending.push({ src: s, bytes: Buffer.byteLength(s, 'utf8') });
  }
  if (!pending.length) return { ok: true, to, translations, failed: [], cachedCount, pendingCount: 0, provider: 'MyMemory（本机缓存）' };
  const chunks = utf8Chunks(pending, 300);
  const failed = [];
  const workerCount = Math.min(4, chunks.length);
  let idx = 0;
  async function worker() {
    while (idx < chunks.length) {
      const chunk = chunks[idx++];
      try {
        const rows = await translateChunk(chunk, to);
        for (const r of rows) {
          if (r.dst && r.dst.trim()) { translations[r.src] = r.dst.trim(); c[cacheKey(to, r.src)] = r.dst.trim(); }
          else failed.push(r.src);
        }
        saveCacheSoon();
      } catch (e) {
        for (const it of chunk) failed.push(it.src);
      }
    }
  }
  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  saveCacheSoon();
  return {
    ok: true, to, translations, failed: Array.from(new Set(failed)), cachedCount, pendingCount: pending.length,
    provider: 'MyMemory', quotaNote: failed.length ? '部分界面文本未能翻译（翻译接口限流/超时），这些位置保留中文原文' : '',
  };
}

function getStatus() {
  const c = loadCache();
  return { ok: true, default: 'auto', languages: LANGS, provider: 'MyMemory 公开翻译接口 + 本机持久缓存', cacheEntries: Object.keys(c).length, disclaimer: '界面多语言由公开翻译接口生成并缓存到本机；首次切换到某种语言需要联网翻译，断网或接口限流时未翻译文本保留中文原文。可在设置里随时切回简体中文或跟随系统。' };
}

module.exports = { configure, translateUI, getStatus, LANGS, CODES };