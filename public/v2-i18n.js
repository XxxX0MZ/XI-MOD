'use strict';
/* XI MOD 2.3.6 · v2 界面多语言（默认跟随系统语言）
 * 工作方式：实时收集界面上含中文的可见文本 / placeholder / title / aria-label → 调后端 `/api/v2/i18n/translate`（MyMemory + 本机缓存）→ 替换文本。
 * 不造假翻译：接口失败或限流的文本保留中文原文，并在右下角状态条如实提示未翻译数量。
 * 注意：旧版经典界面的 public/i18n.js 保持不动，本文件只服务 v2 界面。
 */
(function () {
  function xiAuthToken() {
    try {
      const q = new URL(location.href).searchParams.get('token');
      if (q) { sessionStorage.setItem('xi_auth_token', q); return q; }
      return sessionStorage.getItem('xi_auth_token') || '';
    } catch { return ''; }
  }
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
  const STORE_KEY = 'xi_ui_i18n_cache_v1';
  const MAX_CACHE = 4500;
  const SKIP_SELECTOR = 'script,style,noscript,code,pre,kbd,samp,textarea,svg,canvas,iframe,[contenteditable="true"],[data-no-i18n],.md-desc,.row-title,.av-hit-code,.av-file-list,.path-box,.av-vt-file,.fling-deployed-path,.fling-options,.fling-dl-row b,.fling-name';
  const ATTRS = ['placeholder', 'title', 'aria-label', 'data-tip'];
  const CJK_RE = /[\u3400-\u9fff]/;
  const state = {
    pref: 'auto', target: 'zh-CN', system: 'zh-CN', supportedSystem: true,
    status: null, observer: null, timer: null, running: false, again: false, booted: false,
    cache: {}, inflight: new Set(),
  };
  const doneText = new WeakMap(); // Text -> { lang, src, dst }
  const doneAttr = new WeakMap(); // Element -> { lang, attr: { src, dst } }
  const stats = { total: 0, done: 0, failed: 0, active: false, running: false };

  function readCache() { try { const d = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); state.cache = d && typeof d === 'object' ? d : {}; } catch { state.cache = {}; } }
  let saveCacheTimer = null;
  function saveCacheSoon() {
    if (saveCacheTimer) return; saveCacheTimer = setTimeout(() => { saveCacheTimer = null; try { const keys = Object.keys(state.cache); if (keys.length > MAX_CACHE) state.cache = Object.fromEntries(keys.slice(keys.length - MAX_CACHE).map(k => [k, state.cache[k]])); localStorage.setItem(STORE_KEY, JSON.stringify(state.cache)); } catch {} }, 350);
  }
  function ckey(lang, src) { return lang + '|' + src; }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

  function mapSystemLang(raw) {
    const v = String(raw || '').replace(/_/g, '-').toLowerCase();
    if (!v) return '';
    if (/^zh-(tw|hk|mo|hant)/.test(v) || v === 'zh-hant') return 'zh-TW';
    if (/^zh/.test(v)) return 'zh-CN';
    const base = v.split('-')[0];
    return CODES.includes(base) ? base : '';
  }
  function detectSystem() {
    const list = [];
    try { if (Array.isArray(navigator.languages)) list.push(...navigator.languages); } catch {}
    try { if (navigator.language) list.push(navigator.language); } catch {}
    for (const l of list) { const m = mapSystemLang(l); if (m) return { code: m, raw: l, supported: true }; }
    return { code: 'en', raw: list[0] || '未知', supported: false };
  }
  function langObj(code) { return LANGS.find(x => x.code === code) || LANGS[0]; }
  function effective() { return state.target || 'zh-CN'; }
  function systemLabel() { const s = detectSystem(); const l = langObj(s.code); return `${l.native} (${l.code})` + (s.supported ? '' : ` · 系统语言 ${s.raw} 暂未收录，已回退 English`); }
  function resolve(pref) {
    const sys = detectSystem();
    state.system = sys.code; state.supportedSystem = sys.supported;
    const p = String(pref || 'auto');
    const t = (p !== 'auto' && CODES.includes(p)) ? p : sys.code;
    state.pref = p; state.target = t;
    try { document.documentElement.lang = t; document.documentElement.dir = langObj(t).rtl ? 'rtl' : 'ltr'; document.documentElement.dataset.xiLang = t; } catch {}
    return t;
  }

  function statusEl() {
    let el = document.getElementById('xiI18nStatus');
    if (!el) { el = document.createElement('div'); el.id = 'xiI18nStatus'; el.className = 'xi-i18n-status'; el.setAttribute('data-no-i18n', '1'); document.body.appendChild(el); }
    return el;
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function renderStatus() {
    const el = document.getElementById('xiI18nStatus');
    if (state.target === 'zh-CN' && !state.running) { if (el) el.classList.remove('show'); return; }
    const host = statusEl();
    if (!state.running && !stats.failed) { host.classList.remove('show'); return; }
    host.classList.add('show');
    if (state.running) host.innerHTML = `<span class="spinner" style="width:12px;height:12px"></span><span>界面翻译中 · ${escapeHtml(langObj(state.target).native)} · 已完成 ${stats.done}/${stats.total || '…'}</span>`;
    else host.innerHTML = `<span>${escapeHtml(langObj(state.target).native)}：${stats.failed} 条界面文本未翻译（翻译接口限流/超时），已保留中文原文</span>`;
  }

  function skipped(el) { try { return !el || (el.closest && el.closest(SKIP_SELECTOR)); } catch { return true; } }
  function collect() {
    const texts = new Map();
    const attrSrcs = new Map();
    if (!document.body) return { texts, attrSrcs };
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const v = node.nodeValue;
        if (!v || !CJK_RE.test(v)) return NodeFilter.FILTER_REJECT;
        if (skipped(node.parentElement)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) {
      const src = norm(n.nodeValue);
      if (!src || src.length > 360) continue;
      const done = doneText.get(n);
      if (done && done.lang === state.target && n.nodeValue === done.dst) continue;
      texts.set(src, true);
    }
    let els = [];
    try { els = document.querySelectorAll('[placeholder],[title],[aria-label],[data-tip]'); } catch {}
    for (const el of els) {
      if (skipped(el)) continue;
      const rec = doneAttr.get(el);
      for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue;
        const raw = el.getAttribute(a); if (!raw || !CJK_RE.test(raw)) continue;
        const src = norm(raw); if (!src || src.length > 360) continue;
        if (rec && rec.lang === state.target && rec.attr[a] && rec.attr[a].dst === raw) continue;
        attrSrcs.set(src, true);
      }
    }
    return { texts, attrSrcs };
  }

  function applyTranslations() {
    const map = state.cache;
    if (!document.body) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const v = node.nodeValue;
        if (!v || !CJK_RE.test(v)) return NodeFilter.FILTER_REJECT;
        if (skipped(node.parentElement)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) {
      const done = doneText.get(n);
      if (done && done.lang === state.target && n.nodeValue === done.dst) continue;
      const src = norm(n.nodeValue); if (!src || src.length > 360) continue;
      const dst = map[ckey(state.target, src)];
      if (dst && dst !== src) {
        const lead = (n.nodeValue.match(/^\s*/) || [''])[0];
        doneText.set(n, { lang: state.target, src, dst: lead + dst });
        n.nodeValue = lead + dst;
      }
    }
    let els = [];
    try { els = document.querySelectorAll('[placeholder],[title],[aria-label],[data-tip]'); } catch {}
    for (const el of els) {
      if (skipped(el)) continue;
      let rec = doneAttr.get(el);
      if (!rec || rec.lang !== state.target) { rec = { lang: state.target, attr: {} }; doneAttr.set(el, rec); }
      for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue;
        const raw = el.getAttribute(a); if (!raw || !CJK_RE.test(raw)) continue;
        const src = norm(raw); const dst = map[ckey(state.target, src)];
        if (dst && dst !== src) { el.setAttribute(a, dst); rec.attr[a] = { src, dst }; }
      }
    }
  }

  function restoreOriginals() {
    if (!document.body) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = walker.nextNode())) {
      const done = doneText.get(n);
      if (done && n.nodeValue === done.dst) { n.nodeValue = (n.nodeValue.match(/^\s*/) || [''])[0] + done.src; }
    }
    let els = [];
    try { els = document.querySelectorAll('[placeholder],[title],[aria-label],[data-tip]'); } catch {}
    for (const el of els) {
      const rec = doneAttr.get(el);
      if (!rec || !rec.attr) continue;
      for (const a of ATTRS) { if (rec.attr[a] && rec.attr[a].src) el.setAttribute(a, rec.attr[a].src); }
    }
  }

  function applyTranslationsNow() {
    if (state.target === 'zh-CN') return;
    const mo = state.observer;
    if (mo) mo.disconnect();
    state.applying = true;
    try { applyTranslations(); } finally { state.applying = false; if (mo) observe(); }
  }

  async function flushOnce() {
    if (state.target === 'zh-CN' || !document.body) return;
    const target = state.target;
    const { texts, attrSrcs } = collect();
    const all = Array.from(new Set([...texts.keys(), ...attrSrcs.keys()]));
    if (!all.length) return;
    const missing = all.filter(src => !state.cache[ckey(target, src)]);
    if (!missing.length) { applyTranslationsNow(); return; }
    const batches = [];
    for (let i = 0; i < missing.length; i += 16) batches.push(missing.slice(i, i + 16));
    stats.total = missing.length; stats.done = 0; stats.failed = 0;
    renderStatus();
    let cursor = 0; let failedTotal = 0; let doneCount = 0;
    async function worker() {
      while (cursor < batches.length) {
        const batch = batches[cursor++];
        if (state.target !== target) return;
        try {
          const res = await fetch('/api/v2/i18n/translate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-XI-Token': xiAuthToken() }, body: JSON.stringify({ to: target, from: 'zh-CN', texts: batch }) });
          const j = await res.json();
          if (!j || !j.ok) throw new Error((j && j.error) || 'translate api failed');
          const tr = j.translations || {};
          const failedList = new Set(Array.isArray(j.failed) ? j.failed : []);
          for (const src of batch) {
            if (tr[src] && !failedList.has(src)) { state.cache[ckey(target, src)] = tr[src]; doneCount++; }
            else failedTotal++;
          }
          stats.done = doneCount; stats.failed = failedTotal;
          saveCacheSoon();
          applyTranslationsNow();
          renderStatus();
        } catch (e) {
          failedTotal += batch.length; stats.failed = failedTotal; renderStatus();
        }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
    if (state.target === target) { stats.failed = failedTotal; applyTranslationsNow(); }
  }

  function schedule(delay) {
    if (state.target === 'zh-CN') return;
    if (state.timer) clearTimeout(state.timer);
    state.timer = setTimeout(runQueue, delay == null ? 150 : delay);
  }
  async function runQueue() {
    state.timer = null;
    if (state.target === 'zh-CN') return;
    if (state.running) { state.again = true; return; }
    state.running = true; stats.running = true; renderStatus();
    try { await flushOnce(); } catch (e) { state.lastError = (e && e.message) || String(e); }
    state.running = false; stats.running = false; renderStatus();
    if (state.again) { state.again = false; schedule(220); }
  }
  function observe() {
    if (state.observer || !document.body) return;
    state.observer = new MutationObserver(muts => {
      if (state.applying) return;
      let has = false;
      for (const m of muts) {
        if (m.type === 'childList' && (m.addedNodes.length || m.removedNodes.length)) { has = true; break; }
        if (m.type === 'characterData') { const done = doneText.get(m.target); if (!done || done.lang !== state.target || m.target.nodeValue !== done.dst) { has = true; break; } }
        if (m.type === 'attributes') { has = true; break; }
      }
      if (has) schedule(160);
    });
    state.observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  async function refreshStatus() {
    try { const res = await fetch('/api/v2/i18n/status', { headers: { 'X-XI-Token': xiAuthToken() } }); const j = await res.json(); if (j && j.ok) state.status = j; } catch {}
    return state.status;
  }

  async function init(pref) {
    readCache();
    const before = state.target;
    const next = resolve(pref);
    if (!state.booted && next === 'zh-CN') { state.booted = true; observe(); return next; }
    state.booted = true;
    if (next === 'zh-CN') {
      if (state.observer) state.observer.disconnect(); state.observer = null;
      restoreOriginals();
      const e = document.getElementById('xiI18nStatus'); if (e) e.classList.remove('show');
      observe();
      return next;
    }
    observe();
    schedule(before !== next ? 120 : 450);
    return next;
  }
  async function setLanguage(pref) {
    readCache();
    const prev = state.target;
    const next = resolve(pref);
    if (prev !== next) {
      if (state.timer) { clearTimeout(state.timer); state.timer = null; }
      restoreOriginals();
      if (next === 'zh-CN') { if (state.observer) { state.observer.disconnect(); state.observer = null; } const e = document.getElementById('xiI18nStatus'); if (e) e.classList.remove('show'); observe(); return next; }
    }
    observe(); schedule(60);
    return next;
  }
  function translateModTarget() { const o = langObj(state.target); return { code: state.target, native: o.native, rtl: !!o.rtl }; }

  window.XI18N = {
    LANGS, CODES, init, setLanguage, effective, resolve, systemLabel, refreshStatus, translateModTarget,
    setTarget: function (code) { if (CODES.includes(code)) { state.target = code; try { document.documentElement.lang = code; document.documentElement.dir = langObj(code).rtl ? 'rtl' : 'ltr'; } catch {} } },
    getState: () => ({ pref: state.pref, target: state.target, system: state.system, supportedSystem: state.supportedSystem, stats: { ...stats }, cacheSize: Object.keys(state.cache).length, lastError: state.lastError || '' }),
    _collect: collect, _flush: () => { schedule(0); },
  };
  readCache();
})();