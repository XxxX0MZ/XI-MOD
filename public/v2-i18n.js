'use strict';
/* XI MOD 2.5.3 · v2 全界面多语言（默认跟随系统语言）
 * 工作方式：实时收集界面上所有“不是当前目标语言”的可见文本 / placeholder / title / aria-label / data-tip
 *   → 调后端 `/api/v2/i18n/translate`（Google 主通道 + 有道 / MyMemory 回退 + 本机缓存）→ 原地替换。
 * 支持中文 / 英文 / 日文 / 韩文等任意源语言互译：中文界面里英文 Mod 名和英文简介也会翻成中文；
 * 切到韩语 / 日语后，中文和英文内容都会翻成目标语言，名称类标题会在括号里保留原英文名。
 * 不伪造翻译：接口失败或限流的文本保留原文，并在右下角状态条如实提示未翻译数量，稍后自动重试。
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
  const STORE_KEY = 'xi_ui_i18n_cache_v3';
  const MAX_CACHE = 12000;
  // .md-desc / .atlas-* / .mod-name 由 v2.js 的 Mod 目录翻译流程负责（带“看原文”按钮），这里不重复处理
  const SKIP_SELECTOR = 'script,style,noscript,code,pre,samp,textarea,svg,canvas,iframe,[contenteditable="true"],[data-no-i18n],.md-desc,.atlas-title,.atlas-sum,.mod-name,.av-hit-code,.av-file-list,.path-box,.av-vt-file,.fling-deployed-path,.fling-options,.fling-dl-row b,.fling-name';
  const ATTRS = ['placeholder', 'title', 'aria-label', 'data-tip'];
  const NAME_SEL = '.xi-mod-card h4,.row-title,.xi-mod-detail h3,.xi-mod-detail-hero h3,.mm-name';
  const CJK_RE = /[\u3400-\u9fff]/;
  const KANA_RE = /[\u3040-\u30ff\u31f0-\u31ff]/;
  const HANGUL_RE = /[\uac00-\ud7af\u1100-\u11ff]/;
  const CYRILLIC_RE = /[\u0400-\u04ff]/;
  const ARABIC_RE = /[\u0600-\u06ff]/;
  const THAI_RE = /[\u0e00-\u0e7f]/;
  const LATIN_RE = /[A-Za-z]/;
  const LETTER_RE = /[A-Za-z\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff\u0600-\u06ff\u0e00-\u0e7f]/;

  // 已安装 Mod / 常见专名的本地化名称（专名翻译；标题渲染时还会自动括号保留原英文名）
  const GLOSSARY = [
    { re: /^kziox(?:\s+os)?(?:\s+new\s+phone)?$/i, 'zh-CN': 'KZIOX OS 新手机', 'zh-TW': 'KZIOX OS 新手機', ja: 'KZIOX OS 新型スマホ', ko: 'KZIOX OS 새 휴대폰', de: 'KZIOX OS Neues Handy', fr: 'KZIOX OS Nouveau téléphone', es: 'KZIOX OS Teléfono nuevo' },
    { re: /^kerosene(?:\s+v?[\d.]+)?$/i, 'zh-CN': '煤油修改器', 'zh-TW': '煤油修改器', ja: 'Kerosene トレーナー', ko: 'Kerosene 트레이너', de: 'Kerosene-Trainer', fr: 'Kerosene formateur', es: 'Kerosene entrenador' },
    { re: /^stash\s*bag$/i, 'zh-CN': '自定义行李包', 'zh-TW': '自訂行李包', ja: 'カスタムバッグ', ko: '커스텀 가방', de: 'Benutzerdefinierte Tasche', fr: 'Sac personnalisé', es: 'Bolsa personalizada' },
    { re: /^car\s*swap$/i, 'zh-CN': '车辆替换', 'zh-TW': '車輛替換', ja: '車両置換', ko: '차량 교체', de: 'Fahrzeugtausch', fr: 'Remplacement de véhicule', es: 'Cambio de vehículo' },
    { re: /^ui\s*kit$/i, 'zh-CN': '界面工具包', 'zh-TW': '介面工具包', ja: 'UI キット', ko: 'UI 키트', de: 'UI-Kit', fr: 'Kit UI', es: 'Kit de interfaz' },
    { re: /^gps\s*hud\b/i, 'zh-CN': 'GPS HUD 导航显示', 'zh-TW': 'GPS HUD 導航顯示', ja: 'GPS HUD ナビ表示', ko: 'GPS HUD 내비게이션', de: 'GPS-HUD-Navigation', fr: 'Affichage GPS HUD', es: 'Visualización GPS HUD' },
    { re: /^phone\s*unlock$/i, 'zh-CN': '手机解锁', 'zh-TW': '手機解鎖', ja: 'スマホ解除', ko: '휴대폰 잠금 해제', de: 'Handy-Entsperrung', fr: 'Déverrouillage du téléphone', es: 'Desbloqueo del teléfono' },
    { re: /^wardrobe\s*studio$/i, 'zh-CN': '衣柜工作室', 'zh-TW': '衣櫃工作室', ja: 'ワードローブスタジオ', ko: '옷장 스튜디오', de: 'Wardrobe-Studio', fr: 'Studio de garde-robe', es: 'Estudio de vestuario' },
    { re: /^wardrobe\s*studio\s*archives$/i, 'zh-CN': '衣柜工作室归档', 'zh-TW': '衣櫃工作室封存', ja: 'ワードローブスタジオアーカイブ', ko: '옷장 스튜디오 아카이브', de: 'Wardrobe-Studio-Archive', fr: 'Archives du studio de garde-robe', es: 'Archivos del estudio de vestuario' },
    { re: /^real\s*car\s*logos?$/i, 'zh-CN': '真实车标', 'zh-TW': '真實車標', ja: 'リアルカーロゴ', ko: '실제 차 로고', de: 'Real Car Logos', fr: 'Vrais logos automobiles', es: 'Logotipos reales de coches' },
    { re: /^罪城通$/i, 'zh-CN': '罪城通', 'zh-TW': '罪城通', ja: '罪城通', ko: '즈청퉁 가이드', de: 'ZuiChengTong', fr: 'ZuiChengTong', es: 'ZuiChengTong' },
  ];
  const PROPER_WORDS = new Set(('dlc pc ps5 xbox gta iv v vi 6 vise lmb vodka asi dll rpf ui hud ai fps hdr dlss xess fsr rtx gpu vram windows steam github nexus modrinth 3dm libertycity gamebanana thunderstore curseforge kziox kerosene stashbag carswap car swap uikit phoneunlock wardrobestudio real car logos kit os new phone hub menu loader trainer tool tools plugin by for the a of in on to esc enter tab space shift ctrl alt backspace del delete home end page up down insert d-pad dpad').split(' '));

  const state = {
    pref: 'auto', target: 'zh-CN', system: 'zh-CN', supportedSystem: true,
    status: null, observer: null, timer: null, retryTimer: null, running: false, again: false, booted: false,
    cache: {}, failedAt: {}, applying: false, lastError: '',
  };
  const doneText = new WeakMap(); // Text -> { lang, orig, dst }
  const doneAttr = new WeakMap(); // Element -> { lang, attr: { a: { orig, dst } } }
  const stats = { total: 0, done: 0, failed: 0, running: false };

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

  function glossaryFor(src, target) {
    const s = norm(src);
    for (const g of GLOSSARY) {
      if (g.re.test(s)) { const v = g[target]; if (v) return v; }
    }
    return '';
  }
  function looksTechnical(s) {
    const v = String(s || '').trim();
    if (!v) return true;
    if (/^(?:[A-Za-z]:\\|\\\\|\/|\.\.?\/)/.test(v)) return true;
    if (/^https?:\/\/|^www\./i.test(v)) return true;
    if (/^[\w.-]+\.(dll|asi|exe|rpf|luau|zip|7z|rar|json|toml|ini|cfg|conf|txt|log|md|png|jpg|jpeg|webp|gif|svg|css|js|html|pak|bin)$/i.test(v)) return true;
    // 注意：像 “已安装 · 启动程序 larp-launcher.exe” 这类夹着文件名的说明仍要翻译，不能整句跳过
    if (/^(?:lc|mod|snap|id|gid|uid|sha|md5)[:_-][a-z0-9:_-]+$/i.test(v)) return true;
    if (/^[vV]?\d+(?:\.\d+)+[a-zA-Z0-9.-]*$/.test(v)) return true;
    if (/^(?:Ctrl|Alt|Shift|Esc|Enter|Tab|Backspace|Delete|F\d{1,2})(?:\s*\+\s*[A-Za-z0-9]+)+$/i.test(v)) return true;
    const letters = (v.match(new RegExp(LETTER_RE.source, 'g')) || []).length;
    return letters < 2;
  }
  function scriptInfo(s) {
    return {
      cjk: CJK_RE.test(s), kana: KANA_RE.test(s), hangul: HANGUL_RE.test(s),
      cyrillic: CYRILLIC_RE.test(s), arabic: ARABIC_RE.test(s), thai: THAI_RE.test(s), latin: LATIN_RE.test(s),
    };
  }
  function isProperOnly(s) {
    const cleaned = s.replace(/[()\[\]{}·•|/\\:：,，.。\-–—_+]+/g, ' ').replace(/\b\d+(?:\.\d+)*\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned) return true;
    const words = cleaned.split(' ').filter(Boolean);
    return words.length > 0 && words.every(w => PROPER_WORDS.has(w.toLowerCase()) || /^[A-Z0-9]{2,}$/.test(w));
  }
  function hasEnglishInChinese(s) {
    const words = s.match(/[A-Za-z]{2,}/g) || [];
    const plain = words.filter(w => !/^(?:ASI|DLL|RPF|VISE|LMB|GTA|HUD|GPS|VODKA|MOD|MODS|PC|OS|KZIOX|CNF|LARP|VI|UI|AI|FPS|HDR|DLSS|XeSS|FSR|NPC|GPU|CPU|VRAM|Steam|Windows|Defender|VirusTotal|ClamAV|Rockstar|Games)$/i.test(w));
    if (!plain.length) return false;
    const hasLower = plain.some(w => /[a-z]/.test(w));
    const hasUpperPhrase = plain.length >= 2 && plain.every(w => w.length >= 3);
    return (hasLower || hasUpperPhrase) && (s.match(/[A-Za-z]/g) || []).length >= 6;
  }
  function zhModFallback(s) {
    if (!/[\u4e00-\u9fff]/.test(s) || !/\bMods?\b/.test(s)) return '';
    return s.replace(/\bMods\b/g, '模组').replace(/\bMod\b/g, '模组').replace(/([\u4e00-\u9fff])\s+(?=[\u4e00-\u9fff])/g, '$1');
  }
  // 极短的中文界面碎片（单字/量词/分页）机器翻译经常跳过，这里按目标语言给出固定结果
  const SNIPPETS = {
    '或': { en: 'or', ja: 'または', ko: '또는', de: 'oder', fr: 'ou', es: 'o', pt: 'ou', ru: 'или', it: 'o', tr: 'veya', vi: 'hoặc', id: 'atau' },
    '共': { en: 'Total', ja: '合計', ko: '총', de: 'Gesamt', fr: 'Total', es: 'Total', pt: 'Total', ru: 'Всего', it: 'Totale', tr: 'Toplam', vi: 'Tổng', id: 'Total' },
    '条 ·': { en: 'items ·', ja: '件 ·', ko: '개 ·', de: 'Einträge ·', fr: 'éléments ·', es: 'elementos ·', pt: 'itens ·', ru: 'шт. ·', it: 'elementi ·', tr: 'öğe ·', vi: 'mục ·', id: 'item ·' },
    '第': { en: 'Page', ja: 'ページ', ko: '페이지', de: 'Seite', fr: 'Page', es: 'Página', pt: 'Página', ru: 'Стр.', it: 'Pagina', tr: 'Sayfa', vi: 'Trang', id: 'Halaman' },
  };
  function snippetTranslation(src, target) {
    const s = norm(src);
    if (s === '或' || s === '共' || s === '条 ·' || s === '第') {
      const v = SNIPPETS[s] && SNIPPETS[s][target];
      return v || '';
    }
    let m = s.match(/^\/?\s*(\d+)\s*\/\s*(\d+)\s*页\s*·\s*每页\s*(\d+)\s*条$/);
    if (m) {
      const a = m[1], b = m[2], c = m[3];
      const P = {
        en: `${a} / ${b} pages · ${c} items per page`,
        ja: `${a} / ${b} ページ · 1ページ ${c} 件`,
        ko: `${a} / ${b} 페이지 · 페이지당 ${c}개`,
        de: `${a} / ${b} Seiten · ${c} Einträge pro Seite`,
        fr: `${a} / ${b} pages · ${c} éléments par page`,
        es: `${a} / ${b} páginas · ${c} elementos por página`,
        pt: `${a} / ${b} páginas · ${c} itens por página`,
        ru: `${a} / ${b} стр. · ${c} на странице`,
        it: `${a} / ${b} pagine · ${c} elementi per pagina`,
        tr: `${a} / ${b} sayfa · sayfa başına ${c} öğe`,
        vi: `${a} / ${b} trang · ${c} mục mỗi trang`,
        id: `${a} / ${b} halaman · ${c} item per halaman`,
      };
      return P[target] || '';
    }
    m = s.match(/^\/?\s*(\d+)\s*页\s*·\s*每页\s*(\d+)\s*条$/);
    if (m) {
      const a = m[1], c = m[2];
      const P = {
        en: `/ ${a} pages · ${c} items per page`,
        ja: `/ ${a} ページ · 1ページ ${c} 件`,
        ko: `/ ${a} 페이지 · 페이지당 ${c}개`,
        de: `/ ${a} Seiten · ${c} Einträge pro Seite`,
        fr: `/ ${a} pages · ${c} éléments par page`,
        es: `/ ${a} páginas · ${c} elementos por página`,
        pt: `/ ${a} páginas · ${c} itens por página`,
        ru: `/ ${a} стр. · ${c} на странице`,
        it: `/ ${a} pagine · ${c} elementi per pagina`,
        tr: `/ ${a} sayfa · sayfa başına ${c} öğe`,
        vi: `/ ${a} trang · ${c} mục mỗi trang`,
        id: `/ ${a} halaman · ${c} item per halaman`,
      };
      return P[target] || '';
    }
    return '';
  }
  function needsI18nText(src, target) {
    const s = norm(src);
    if (!s || s.length > 360) return false;
    if (snippetTranslation(s, target)) return true;
    if (s.length < 2) return false;
    if (looksTechnical(s)) return false;
    if (glossaryFor(s, target)) return true;
    const sc = scriptInfo(s);
    if (target === 'zh-CN') {
      if (sc.cjk) return hasEnglishInChinese(s) || /\bMods?\b/.test(s); // 中文句子里夹着英文说明/Mod 字样
      return sc.latin && !sc.kana && !sc.hangul && !isProperOnly(s);
    }
    if (target === 'zh-TW') {
      if (sc.kana || sc.hangul || sc.cyrillic || sc.arabic || sc.thai) return true;
      if (sc.cjk) return true;
      return sc.latin && !isProperOnly(s);
    }
    if (target === 'en') return sc.cjk || sc.kana || sc.hangul || sc.cyrillic || sc.arabic || sc.thai;
    if (target === 'ja') {
      if (sc.kana) return false; // 已是日文（含假名）
      if (sc.cjk || sc.hangul || sc.cyrillic || sc.arabic || sc.thai) return true;
      return sc.latin && !isProperOnly(s);
    }
    if (target === 'ko') {
      if (sc.hangul && !sc.cjk && !sc.kana) return false; // 已是韩文
      if (sc.cjk || sc.kana || sc.cyrillic || sc.arabic || sc.thai) return true;
      return sc.latin && !isProperOnly(s);
    }
    if (target === 'ru') return sc.cjk || sc.kana || sc.hangul || sc.arabic || sc.thai || sc.latin;
    if (target === 'ar') return sc.cjk || sc.kana || sc.hangul || sc.cyrillic || sc.thai || sc.latin;
    if (target === 'th') return sc.cjk || sc.kana || sc.hangul || sc.cyrillic || sc.arabic || sc.latin;
    // 其他拉丁字母目标语言（de/fr/es/pt/it/tr/vi/id）：非拉丁文字翻过去；英文专名交给 Mod 目录翻译 / 术语表，避免把已翻好的拉丁文本反复重译
    if (sc.cjk || sc.kana || sc.hangul || sc.cyrillic || sc.arabic || sc.thai) return true;
    return false;
  }
  function polishTranslation(dst, target) {
    if (!dst) return dst;
    let out = dst;
    if (target === 'ko') {
      out = out.replace(/\bMods\b/g, '모드').replace(/\bMod\b/g, '모드');
      out = out.replace(/기계가 설치되었습니다/g, '이 PC에 설치됨')
        .replace(/기계를 스캔하세요/g, '이 PC 스캔')
        .replace(/기계를 스캔/g, '이 PC 스캔')
        .replace(/그리고 면밀히 검토되었습니다/g, '교정 완료')
        .replace(/신중한 정리를 기다리며/g, '교정 대기')
        .replace(/면밀히 검토되었습니다/g, '교정 완료')
        .replace(/면밀히 검토/g, '교정');
    } else if (target === 'zh-CN') {
      out = out.replace(/\bMods\b/g, '模组').replace(/\bMod\b/g, '模组');
    } else if (target === 'en') {
      out = out.replace(/and have been carefully examined/gi, 'Verified')
        .replace(/\bRe-proof\b/g, 'Re-verify')
        .replace(/Spend a long time on the tour/gi, 'Playtime')
        .replace(/Synchronization duration/gi, 'Sync playtime')
        .replace(/Mod Entrances/gi, 'Mod entries')
        .replace(/\bBootable\b/g, 'Launchable');
    } else if (target === 'ja') {
      out = out.replace(/\bMods\b/g, 'MOD').replace(/\bMod\b/g, 'MOD').replace(/モッド/g, 'MOD');
      out = out.replace(/そして慎重に検討されています/g, '検証済み')
        .replace(/慎重に検討されています/g, '検証済み')
        .replace(/慎重に検討/g, '検証')
        .replace(/ツアーに長い時間を費やす/g, 'プレイ時間')
        .replace(/ツアーに時間を費やす/g, 'プレイ時間')
        .replace(/同期期間/g, 'プレイ時間を同期');
    }
    return out;
  }
  function lookupTranslation(src, target) {
    if (target === 'zh-CN') { const z = zhModFallback(src); if (z) return z; }
    const sn = snippetTranslation(src, target);
    if (sn) return sn;
    const g = glossaryFor(src, target);
    if (g) return g;
    const v = state.cache[ckey(target, src)];
    return typeof v === 'string' ? polishTranslation(v, target) : '';
  }
  function hasTranslation(src, target) { return !!lookupTranslation(src, target); }

  function statusEl() {
    let el = document.getElementById('xiI18nStatus');
    if (!el) { el = document.createElement('div'); el.id = 'xiI18nStatus'; el.className = 'xi-i18n-status'; el.setAttribute('data-no-i18n', '1'); document.body.appendChild(el); }
    return el;
  }
  function escapeHtml(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function uiMsg(key, a, b) {
    const t = state.target;
    const M = {
      running: {
        'zh-CN': `界面翻译中 · ${a} · 已完成 ${b}`,
        en: `Translating interface · ${a} · ${b} done`,
        ko: `인터페이스 번역 중 · ${a} · 완료 ${b}`,
        ja: `インターフェースを翻訳中 · ${a} · 完了 ${b}`,
      },
      failed: {
        'zh-CN': `${a}：${b} 条界面文本未翻译（网络超时或接口限流），已保留原文，稍后自动重试`,
        en: `${a}: ${b} interface strings were not translated (network timeout or rate limit); originals kept and retried automatically`,
        ko: `${a}: 인터페이스 텍스트 ${b}개를 번역하지 못했습니다(네트워크 시간 초과 또는 요청 제한). 원문을 유지하며 나중에 자동으로 다시 시도합니다`,
        ja: `${a}：${b} 件のUIテキストを翻訳できませんでした（タイムアウトまたは制限）。原文を保持し、後で自動的に再試行します`,
      },
    };
    return (M[key][t] || M[key].en);
  }
  function renderStatus() {
    const el = document.getElementById('xiI18nStatus');
    if (!state.running && !stats.failed) { if (el) el.classList.remove('show'); return; }
    const host = statusEl();
    host.classList.add('show');
    const nat = langObj(state.target).native;
    if (state.running) host.innerHTML = `<span class="spinner" style="width:12px;height:12px"></span><span>${escapeHtml(uiMsg('running', nat, `${stats.done}/${stats.total || '…'}`))}</span>`;
    else host.innerHTML = `<span>${escapeHtml(uiMsg('failed', nat, stats.failed))}</span>`;
  }

  function skipped(el) { try { return !el || (el.closest && el.closest(SKIP_SELECTOR)); } catch { return true; } }

  function collect() {
    const texts = new Map();
    const attrSrcs = new Map();
    if (!document.body) return { texts, attrSrcs };
    const target = state.target;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const v = node.nodeValue;
        if (!v || v.length > 400) return NodeFilter.FILTER_REJECT;
        if (skipped(node.parentElement)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) {
      const raw = n.nodeValue;
      const src = norm(raw);
      if (!src) continue;
      const done = doneText.get(n);
      if (done && done.lang === target && raw === done.dst) continue;
      if (!needsI18nText(src, target)) continue;
      texts.set(src, true);
    }
    let els = [];
    try { els = document.querySelectorAll('[placeholder],[title],[aria-label],[data-tip]'); } catch {}
    for (const el of els) {
      if (skipped(el)) continue;
      const rec = doneAttr.get(el);
      for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue;
        const raw = el.getAttribute(a); if (!raw || raw.length > 400) continue;
        const src = norm(raw); if (!src) continue;
        if (rec && rec.lang === target && rec.attr[a] && rec.attr[a].dst === raw) continue;
        if (!needsI18nText(src, target)) continue;
        attrSrcs.set(src, true);
      }
    }
    return { texts, attrSrcs };
  }

  function nameWithOriginal(el, src, dst, target) {
    if (!el || !el.matches || !el.matches(NAME_SEL)) return dst;
    if (target === 'en') return dst;
    if (!/[A-Za-z]{3,}/.test(src)) return dst;
    // 只给“原英文 Mod 名”括号保留原文；中文译成韩/日文时不再把中文原名塞回括号里
    if (/[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]/.test(src)) return dst;
    if (dst.toLowerCase().includes(src.toLowerCase())) return dst;
    if (dst.length + src.length > 96) return dst;
    return `${dst} (${src})`;
  }

  function applyTranslations() {
    if (!document.body) return;
    const target = state.target;
    const map = state.cache;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const v = node.nodeValue;
        if (!v || v.length > 400) return NodeFilter.FILTER_REJECT;
        if (skipped(node.parentElement)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) {
      const cur = n.nodeValue;
      const done = doneText.get(n);
      if (done && done.lang === target && cur === done.dst) continue;
      const src = norm(cur); if (!src) continue;
      if (!needsI18nText(src, target)) continue;
      let dst = lookupTranslation(src, target);
      if (!dst) continue;
      dst = nameWithOriginal(n.parentElement, src, dst, target);
      if (dst !== src) {
        const lead = (cur.match(/^\s*/) || [''])[0];
        const out = lead + dst;
        doneText.set(n, { lang: target, orig: cur, dst: out });
        n.nodeValue = out;
      }
    }
    let els = [];
    try { els = document.querySelectorAll('[placeholder],[title],[aria-label],[data-tip]'); } catch {}
    for (const el of els) {
      if (skipped(el)) continue;
      let rec = doneAttr.get(el);
      if (!rec || rec.lang !== target) { rec = { lang: target, attr: {} }; doneAttr.set(el, rec); }
      for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue;
        const raw = el.getAttribute(a);
        if (rec.attr[a] && rec.attr[a].dst === raw) continue;
        const src = norm(raw); if (!src || !needsI18nText(src, target)) continue;
        const dst = lookupTranslation(src, target);
        if (dst && dst !== raw) {
          el.setAttribute(a, dst);
          rec.attr[a] = { orig: raw, dst };
        }
      }
    }
  }

  function restoreOriginals() {
    if (!document.body) return;
    if (state.observer) { state.observer.disconnect(); state.observer = null; }
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
      let n;
      while ((n = walker.nextNode())) {
        const done = doneText.get(n);
        if (done && n.nodeValue === done.dst) { n.nodeValue = done.orig; doneText.delete(n); }
      }
      let els = [];
      try { els = document.querySelectorAll('[placeholder],[title],[aria-label],[data-tip]'); } catch {}
      for (const el of els) {
        const rec = doneAttr.get(el);
        if (!rec || !rec.attr) continue;
        for (const a of ATTRS) { if (rec.attr[a] && typeof rec.attr[a].orig === 'string') el.setAttribute(a, rec.attr[a].orig); }
        doneAttr.delete(el);
      }
    } finally {
      if (document.body) observe();
    }
  }

  function applyTranslationsNow() {
    const mo = state.observer;
    if (mo) { mo.disconnect(); state.observer = null; }
    state.applying = true;
    try { applyTranslations(); } finally { state.applying = false; observe(); }
  }

  async function flushOnce() {
    if (!document.body) return;
    const target = state.target;
    const { texts, attrSrcs } = collect();
    const all = Array.from(new Set([...texts.keys(), ...attrSrcs.keys()]));
    if (!all.length) { stats.total = 0; stats.done = 0; stats.failed = 0; return; }
    const now = Date.now();
    const recentFail = (src) => state.failedAt[target + '|' + src] && now - state.failedAt[target + '|' + src] < 15000;
    const missing = all.filter(src => !hasTranslation(src, target) && !recentFail(src));
    stats.total = all.length;
    stats.done = all.length - missing.length;
    stats.failed = all.filter(src => !hasTranslation(src, target) && recentFail(src)).length;
    if (!missing.length) { applyTranslationsNow(); return; }
    const batches = [];
    for (let i = 0; i < missing.length; i += 16) batches.push(missing.slice(i, i + 16));
    renderStatus();
    let cursor = 0;
    async function worker() {
      while (cursor < batches.length) {
        const batch = batches[cursor++];
        if (state.target !== target) return;
        try {
          const res = await fetch('/api/v2/i18n/translate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-XI-Token': xiAuthToken() }, body: JSON.stringify({ to: target, from: 'auto', texts: batch }) });
          const j = await res.json();
          if (!j || !j.ok) throw new Error((j && j.error) || 'translate api failed');
          const tr = j.translations || {};
          const failedList = new Set(Array.isArray(j.failed) ? j.failed : []);
          for (const src of batch) {
            if (typeof tr[src] === 'string' && tr[src] && !failedList.has(src)) {
              state.cache[ckey(target, src)] = tr[src];
              delete state.failedAt[target + '|' + src];
              stats.done++;
            } else {
              state.failedAt[target + '|' + src] = Date.now();
              stats.failed++;
            }
          }
          saveCacheSoon();
          applyTranslationsNow();
          renderStatus();
        } catch (e) {
          for (const src of batch) { state.failedAt[target + '|' + src] = Date.now(); stats.failed++; }
          renderStatus();
        }
      }
    }
    await Promise.all([worker(), worker()]);
    if (state.target === target) applyTranslationsNow();
  }

  function clearTimers() {
    if (state.timer) { clearTimeout(state.timer); state.timer = null; }
    if (state.retryTimer) { clearTimeout(state.retryTimer); state.retryTimer = null; }
  }
  function schedule(delay) {
    if (state.timer) clearTimeout(state.timer);
    state.timer = setTimeout(runQueue, delay == null ? 150 : delay);
  }
  async function runQueue() {
    state.timer = null;
    if (state.running) { state.again = true; return; }
    state.running = true; stats.running = true; renderStatus();
    try { await flushOnce(); } catch (e) { state.lastError = (e && e.message) || String(e); }
    state.running = false; stats.running = false; renderStatus();
    if (state.again) { state.again = false; schedule(220); }
    else if (stats.failed > 0) {
      if (state.retryTimer) clearTimeout(state.retryTimer);
      state.retryTimer = setTimeout(() => { state.retryTimer = null; schedule(0); }, 16000);
    }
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
    const next = resolve(pref);
    state.booted = true;
    observe();
    schedule(150);
    return next;
  }
  async function setLanguage(pref) {
    readCache();
    clearTimers();
    const prev = state.target;
    const next = resolve(pref);
    if (prev !== next) {
      state.statsReset = true;
      stats.failed = 0; stats.done = 0; stats.total = 0;
      restoreOriginals();
      const st = document.getElementById('xiI18nStatus'); if (st) st.classList.remove('show');
    }
    observe();
    schedule(60);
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
