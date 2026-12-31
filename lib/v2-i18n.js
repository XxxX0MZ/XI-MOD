'use strict';
/*
 * XI MOD · 界面多语言翻译
 * - 16 种目标语言；支持任意源语言（中文 / 英文 / 日文 / 韩文等）互译
 * - 主通道 Google 网页端免费接口，失败自动回退有道 / MyMemory（见 lib/translate.js）
 * - 持久缓存到 data/v2/ui-translations.json；接口失败时如实返回 failed 列表，不伪造译文
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const T = require('./translate');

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
const BUILTIN_FILE = path.join(__dirname, '..', 'catalog', 'ui-translations.seed.json');
let CACHE_FILE = '';
let cache = null;
let saveTimer = null;

function configure(opts) { opts = opts || {}; if (opts.dataDir) CACHE_FILE = path.join(opts.dataDir, 'ui-translations.json'); }
function readJsonObject(file) { try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); return j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch { return {}; } }
function loadCache() {
  if (cache) return cache;
  const builtin = readJsonObject(BUILTIN_FILE);
  const user = CACHE_FILE ? readJsonObject(CACHE_FILE) : {};
  cache = Object.assign({}, builtin, user);
  return cache;
}
function saveCacheSoon() {
  if (saveTimer || !CACHE_FILE) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      fs.mkdirSync(path.dirname(CACHE_FILE), { recursive: true });
      const tmp = CACHE_FILE + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(cache || {}), 'utf8');
      fs.renameSync(tmp, CACHE_FILE);
    } catch {}
  }, 300);
}
function cacheKey(to, src) { return to + '|' + crypto.createHash('sha1').update(src).digest('hex'); }
function needsMixedZh(s) {
  if (!/[\u4e00-\u9fff]/.test(s)) return false;
  const words = s.match(/[A-Za-z]{2,}/g) || [];
  const plain = words.filter(w => !/^(?:ASI|DLL|RPF|VISE|LMB|GTA|HUD|GPS|VODKA|MOD|MODS|PC|OS|KZIOX|CNF|LARP|VI|UI|AI|FPS|HDR|DLSS|XeSS|FSR|NPC|GPU|RAM|CPU|VRAM|Steam|Windows|Defender|VirusTotal|ClamAV|Rockstar|Games)$/i.test(w));
  if (!plain.length) return false;
  const hasLower = plain.some(w => /[a-z]/.test(w));
  const hasUpperPhrase = plain.length >= 2 && plain.every(w => w.length >= 3);
  return (hasLower || hasUpperPhrase) && (s.match(/[A-Za-z]/g) || []).length >= 6;
}
async function translateMixedZh(s) {
  // 中文句子里夹着英文 Mod 说明：保留中文，把英文片段单独翻成中文
  const runRe = /(?:[A-Za-z0-9][A-Za-z0-9'’\/+.,:!?\-]*[ \t]+){1,}[A-Za-z0-9][A-Za-z0-9'’\/+.,:!?\-]*/g;
  const runs = s.match(runRe) || [];
  let out = s;
  for (const run of runs) {
    const t = run.trim();
    const letters = (t.match(/[A-Za-z]/g) || []).length;
    const wcount = (t.match(/[A-Za-z]{2,}/g) || []).length;
    const hasLowerWord = /[a-z]{3,}/.test(t);
    const hasPhrase = hasLowerWord || (wcount >= 2 && /[A-Z]{2,}/.test(t));
    if (letters < 6 || !hasPhrase) continue;
    try {
      const r = await T.translateOne(t, 'zh-CN', 'en');
      if (r && r.translated && r.text && r.text !== t) out = out.replace(run, r.text);
    } catch {}
  }
  return out;
}
function isSameAsTarget(text, to) {
  const src = T.detectSource(text);
  if (src === to) return true;
  if (to === 'zh-TW' && src === 'zh-CN') {
    // 已包含繁体特征字时不再重复转换
    return /[繁體臺灣軟體資訊設定檔案開始關閉儲存選擇語系]/.test(text);
  }
  return false;
}

async function translateUI(texts, to, from) {
  to = String(to || '').trim();
  if (!CODES.includes(to)) throw new Error('不支持的目标语言：' + to);
  const rawArr = (Array.isArray(texts) ? texts : []).slice(0, 160);
  const clean = [];
  for (const t of rawArr) {
    const s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    if (!s || s.length > 360 || s.length < 2) continue;
    if (!clean.includes(s)) clean.push(s);
  }
  const translations = {};
  for (const s of clean) translations[s] = s;
  if (!clean.length) return { ok: true, to, translations, failed: [], cachedCount: 0, pendingCount: 0, provider: 'none' };
  const c = loadCache();
  const pending = [];
  let cachedCount = 0;
  for (const s of clean) {
    const hit = c[cacheKey(to, s)];
    if (typeof hit === 'string' && hit) { translations[s] = hit; cachedCount++; continue; }
    if (to === 'zh-CN' && needsMixedZh(s)) { pending.push(s); continue; }
    if (isSameAsTarget(s, to)) { translations[s] = s; cachedCount++; c[cacheKey(to, s)] = s; continue; }
    pending.push(s);
  }
  if (!pending.length) return { ok: true, to, translations, failed: [], cachedCount, pendingCount: 0, provider: '本机缓存' };
  const failed = [];
  const workers = [];
  let provider = '';
  function store(s, out, fromCache) {
    if (typeof out === 'string' && out) {
      translations[s] = out;
      c[cacheKey(to, s)] = out;
      if (fromCache) cachedCount++;
    } else {
      failed.push(s);
    }
  }
  // 按源语言分组，批量调用微软 Edge 翻译接口（一次最多 24 条），效率高且不易限流
  const groups = new Map();
  for (const s of pending) {
    const src = (to === 'zh-CN' && needsMixedZh(s)) ? '' : T.detectSource(s);
    const key = src || 'auto';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const batches = [];
  for (const [fromKey, list] of groups) {
    for (let i = 0; i < list.length; i += 24) batches.push({ from: fromKey === 'auto' ? '' : fromKey, items: list.slice(i, i + 24) });
  }
  let idx = 0;
  async function runBatch(batch) {
    try {
      const outs = await T.translateEdgeBatch(batch.items, to, batch.from);
      for (let i = 0; i < batch.items.length; i++) {
        const s = batch.items[i];
        let out = outs[i];
        if (to === 'zh-CN' && needsMixedZh(s) && (!out || out === s)) {
          try { const m = await translateMixedZh(s); if (m && m !== s) out = m; } catch (_) {}
        }
        if (out) store(s, out, false);
        else if (to === 'zh-CN' && needsMixedZh(s)) store(s, s, true);
        else store(s, '', false);
      }
      provider = provider || 'Microsoft Edge 翻译';
    } catch (e) {
      // Edge 不可用时逐条回退到 translateOne（Google / 有道 / MyMemory 与缓存）
      for (const s of batch.items) {
        if (to === 'zh-CN' && needsMixedZh(s)) {
          try {
            const m = await translateMixedZh(s);
            store(s, m || '', false);
            if (m && m !== s) provider = provider || 'Microsoft Edge/Google 混合翻译';
            continue;
          } catch (_) { /* fall through */ }
        }
        try {
          const r = await T.translateOne(s, to, 'auto');
          if (r && r.translated && r.text) { store(s, r.text, false); provider = provider || r.provider || 'translate'; }
          else if (r && r.unchanged) { store(s, s, true); }
          else failed.push(s);
        } catch (_) { failed.push(s); }
      }
    }
  }
  async function worker() {
    while (idx < batches.length) {
      const batch = batches[idx++];
      await runBatch(batch);
    }
  }
  const workerCount = Math.min(3, batches.length);
  for (let i = 0; i < workerCount; i++) workers.push(worker());
  await Promise.all(workers);
  saveCacheSoon();
  return {
    ok: true, to, translations, failed: Array.from(new Set(failed)), cachedCount, pendingCount: pending.length,
    provider: provider || 'Microsoft Edge 翻译',
    quotaNote: failed.length ? '部分界面文本未能翻译（网络超时或接口限流），这些位置暂时保留原文；稍后重试会自动补齐。' : '',
  };
}

function getStatus() {
  const c = loadCache();
  return {
    ok: true, default: 'auto', languages: LANGS,
    provider: 'Microsoft Edge 翻译 + Google / 有道 / MyMemory 回退 + 本机持久缓存',
    cacheEntries: Object.keys(c).length,
    disclaimer: '界面多语言支持中文、英文、日文、韩文等任意源语言互译并缓存到本机；首次切换到某种语言需要联网翻译，接口失败时未翻译文本暂时保留原文，稍后自动重试补齐。',
  };
}

module.exports = { configure, translateUI, getStatus, LANGS, CODES };
