'use strict';
/* XI MOD 2.3 前端 — 顶部 Dock · 全游戏海报墙 · 按需精校 · 全站 Mod Atlas · 命令面板 */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
const rootEl = document.documentElement;
function xiToken() {
  try {
    const q = new URL(location.href).searchParams.get('token');
    if (q) { sessionStorage.setItem('xi_auth_token', q); return q; }
    return sessionStorage.getItem('xi_auth_token') || '';
  } catch { return ''; }
}
function withToken(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) return url;
  if (/[?&]token=/.test(url)) return url;
  const t = xiToken(); if (!t) return url;
  return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'token=' + encodeURIComponent(t);
}

const DEFAULT_PALETTE = { primary: '#e8c08a', secondary: '#7d8cff', accent: '#f0a35e', deep: '#090a10', mid: '#13141d', onPrimary: '#18120a' };
const DISCOVER_PALETTE = { primary: '#79d6ff', secondary: '#9b7dff', accent: '#ffb26b', deep: '#070b10', mid: '#0f1722', onPrimary: '#06131c' };
const SETTINGS_PALETTE = { primary: '#a8b8ff', secondary: '#e2a6ff', accent: '#ffd28a', deep: '#090a11', mid: '#12131e', onPrimary: '#0d1024' };
const THEME_SKIN_PALETTES = {
  christmas: { primary: '#ffd27a', secondary: '#7be3b0', accent: '#ff6b6b', deep: '#03131b', mid: '#08212e', onPrimary: '#1a1202' },
  spring: { primary: '#ffd166', secondary: '#ff6b6b', accent: '#ffd9a3', deep: '#1a080c', mid: '#2a1014', onPrimary: '#241203' },
  obsidian: { primary: '#d8b889', secondary: '#8b9bb8', accent: '#b98568', deep: '#08090c', mid: '#11131a', onPrimary: '#15100a' },
  pearl: { primary: '#e6edf5', secondary: '#8eb7cf', accent: '#d5958c', deep: '#05080f', mid: '#0b1420', onPrimary: '#07111d' },
  arctic: { primary: '#bfe0f2', secondary: '#7ea8c4', accent: '#d9e8f0', deep: '#050b12', mid: '#0c1824', onPrimary: '#061018' },
  amethyst: { primary: '#d3b7e8', secondary: '#9a86c7', accent: '#e6b08f', deep: '#0b0712', mid: '#171024', onPrimary: '#120a1a' },
  emerald: { primary: '#a9d6c2', secondary: '#5f9f92', accent: '#d8bf93', deep: '#05100d', mid: '#0c1d18', onPrimary: '#04110d' },
  ember: { primary: '#e7b28a', secondary: '#b86f5e', accent: '#f0c98f', deep: '#100907', mid: '#1e1210', onPrimary: '#1a0e08' },
};
const THEME_SKIN_NAMES = {
  default: '默认玻璃', christmas: '圣诞主题', spring: '新春主题', 'custom-color': '自定义背景色', 'custom-image': '自定义图片', wallpaper: '桌面壁纸',
  obsidian: '黑曜香槟', pearl: '夜海铂金', arctic: '极地冰蓝', amethyst: '暮光紫晶', emerald: '深林翡翠', ember: '赤霞熔岩',
};
const THEME_BG_SKINS = ['christmas', 'spring', 'custom-color', 'custom-image', 'wallpaper', 'obsidian', 'pearl', 'arctic', 'amethyst', 'emerald', 'ember'];
function currentThemeSkin() { const s = String((boot.settings && boot.settings.themeSkin) || 'default'); return THEME_SKIN_NAMES[s] ? s : 'default'; }
function isBgSkin(skin) { return THEME_BG_SKINS.includes(skin || currentThemeSkin()); }
function themeSkinPalette() { const skin = currentThemeSkin(); return THEME_SKIN_PALETTES[skin] || null; }

const state = {
  nav: 'library', gameId: null, tab: 'overview',
  libFilter: 'all', libCat: 'all', libQuery: '', libSort: 'default',
  theme: 'dark',
  modView: (() => { try { return localStorage.getItem('xi_mod_view') === 'list' ? 'list' : 'card'; } catch { return 'card'; } })(),
  rec: { tab: 'lib', q: '', game: '', source: 'all', group: 'all', tag: 'all', category: 'all', section: 'all', sort: 'hot', favorite: false, installed: false, coverOnly: false, directOnly: false, live: false, page: 1, pageSize: 48, pageSizeOpen: false, data: null, loading: false, error: '', selectedId: '', detail: null, detailLoading: false, trans: '', transLoading: false, showOrig: false, liveLoading: false, seq: 0, focus: false, expandGroup: 'all', tagsOpen: false, autoTrans: (() => { try { return localStorage.getItem('xi_auto_translate_mods') !== '0'; } catch { return true; } })(), transBusy: false, transDone: 0, transTotal: 0, transErr: '', transSig: '' },
  sync: { status: null, loading: false, starting: false, pollTimer: null, lastAt: 0 },
  life: { records: null, updates: null, loading: false },
  settingsTab: 'appearance', settingsPreviewTheme: '',
  paletteMods: [], paletteSeq: 0, coverEdit: null, steamResults: [], steamLoading: false, addGamePick: null,
  scanCandidates: [], scanSelected: [], scanRunning: false, scanError: '', scanScanning: false,
  discover: { q: '', game: '', sites: ['nexus', 'thunderstore'], data: null, loading: false, error: '', seq: 0, transBusy: false, transDone: 0, transTotal: 0, transErr: '' },
  fling: { loaded: false, q: '', loading: false, data: null, error: '', detail: null, detailId: '', detailLoading: false, targetGame: '', deploying: false, result: null, deployed: [], deployedLoading: false },
  i18n: { status: null, resolved: 'zh-CN', loading: false, pending: false, failedCount: 0, lastError: '', observer: null, timer: null, applying: false },
  radar: null, radarLoading: false,
  downloads: [], dlPoll: null, dlLastSig: '',
  ai: [{ role: 'assistant', text: '可以问我 Mod 安装、前置缺失或下一步该点哪里。' }], aiBusy: false,
  topic: null, calibrating: false, modalAnswers: null,
  paletteOpen: false, paletteItems: [], paletteIndex: 0, paletteQuery: '',
  progress: { data: null, loading: false, error: '' },
  browser: { open: false, url: '', title: '', history: [], loading: false, error: '', frameKey: 0 },
  update: { data: null, loading: false, applying: false, lastAutoAt: 0 },
  uiScale: 100,
  sourceDiag: null, sourceDiagLoading: false, nexusRefreshing: false,
  importBox: { open: false, busy: false, busyText: '', paths: [], fileNames: [], gameId: '', inspect: null, targetModDir: '', error: '', overwrite: null },
  gp: { supported: false, connected: false, id: '', enabled: true, focusMode: false, repeatAt: 0, dir: '', virtualCursor: false, cursorX: innerWidth / 2, cursorY: innerHeight / 2, lastAxes: [0, 0], prev: [], hudShown: false },
  reduceMotion: false, bootLoading: true, renderSeq: 0, cardOpenToken: 0, firstScan: null, firstScanToastDone: false, pickBusy: false,
  libScroll: 0, pendingLibScroll: null, backFly: null, skipVT: false, modalCloseTimer: null,
  community: { data: {}, loading: {}, drafts: {}, seq: 0 },
  tools: { conflicts: null, conflictsGame: '', checkup: null, checkupGame: '', busy: '', langQ: '', langResult: null, langBusy: false, timeline: null, timelineGame: '', timelineBusy: false, feedbackItems: null, feedbackBusy: false, feedbackMsg: '', themePackCode: '', themePackMsg: '', lan: null, lanBusy: false, lanRecv: null, colorWheelOpen: false, wheelLight: 22, wheelColor: '', wheelDragging: false },
};
let boot = { version: '2.3.32', games: [], settings: {}, sources: [], downloads: [], cache: {}, manifest: {}, coverPrefs: {}, gamePrefs: { favorites: [], recent: [] }, coverCredits: {}, favorites: [], sync: null };

/* ------------------------------ 基础工具 ------------------------------ */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function escAttr(s) { return esc(s).replace(/\n/g, ' '); }
function fmtBytes(n) { n = Number(n) || 0; if (n < 1024) return n + ' B'; const u = ['KB', 'MB', 'GB', 'TB']; let i = -1; do { n /= 1024; i++; } while (n >= 1024 && i < u.length - 1); return n.toFixed(n >= 100 ? 0 : n >= 10 ? 1 : 2) + ' ' + u[i]; }
function fmtSpeed(n) { n = Number(n) || 0; if (!n) return '0 B/s'; return fmtBytes(n) + '/s'; }
function fmtNum(n) { n = Number(n) || 0; if (n >= 1e7) return (n / 1e6).toFixed(1) + 'M'; if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k'; return String(n); }
function timeAgo(iso) { if (!iso) return ''; const t = new Date(iso).getTime(); if (!Number.isFinite(t)) return ''; const d = Math.max(0, Date.now() - t); if (d < 60000) return '刚刚'; if (d < 3600000) return Math.floor(d / 60000) + ' 分钟前'; if (d < 86400000) return Math.floor(d / 3600000) + ' 小时前'; return Math.floor(d / 86400000) + ' 天前'; }
function gameById(id) { return boot.games.find(g => g.id === id); }
function setText(sel, t) { const el = $(sel); if (el) el.textContent = t; }
function xiCommunityIdentity() {
  try {
    let j = JSON.parse(localStorage.getItem('xi_community_identity') || 'null');
    if (!j || !j.userId || !/^[A-Za-z0-9_-]{6,80}$/.test(String(j.userId))) {
      const rnd = (window.crypto && crypto.getRandomValues) ? Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => b.toString(16).padStart(2, '0')).join('') : Math.random().toString(36).slice(2, 10);
      j = { userId: 'u_' + rnd, nickname: '玩家-' + rnd.slice(-4).toUpperCase() };
      localStorage.setItem('xi_community_identity', JSON.stringify(j));
    }
    if (!j.nickname) j.nickname = '玩家-' + j.userId.slice(-4).toUpperCase();
    return j;
  } catch { return { userId: 'u_fallback01', nickname: '玩家-FB01' }; }
}
function xiSaveCommunityIdentity(patch) {
  const cur = xiCommunityIdentity(); const next = { ...cur };
  if (patch && patch.nickname != null) { const n = String(patch.nickname).replace(/[<>\u0000-\u001f\u007f]/g, '').trim().slice(0, 24); if (n) next.nickname = n; }
  try { localStorage.setItem('xi_community_identity', JSON.stringify(next)); } catch {}
  return next;
}
function xiCopyText(text, okMsg) {
  const t = String(text || '');
  const done = () => { if (okMsg) toast(okMsg, 'ok'); };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done).catch(() => { fallback(); }); return; }
  } catch {}
  fallback();
  function fallback() { try { const ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); done(); } catch (e) { toast('复制失败：' + e.message, 'err'); } }
}
function xiGithubRepo() { return String((boot.settings && (boot.settings.resolvedGithubRepo || boot.settings.githubRepo || boot.settings.defaultGithubRepo)) || 'XxxX0MZ/XI-MOD').replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, ''); }
function xiLocalTime(iso) { if (!iso) return '—'; const d = new Date(iso); if (!Number.isFinite(d.getTime())) return String(iso); return d.toLocaleString('zh-CN', { hour12: false }); }

const GAME_ALIASES = {
  gta6: ['gta6', 'gta', 'gta vi', '罪恶', 'r星', 'rockstar', 'scarlett'], cyberpunk: ['2077', '赛博', '赛博朋克', '夜之城', 'cyberpunk'],
  elden: ['老头环', '法环', '艾尔登', '魂系', 'elden', 'er'], minecraft: ['我的世界', 'mc', '麦块'], rdr2: ['荒野大镖客', '大镖客', 'rdr', 'red dead'],
  skyrim: ['上古卷轴', '老滚', '天际', 'skyrim'], stardew: ['星露谷', '星露谷物语', 'stardew'], bg3: ['博德之门', '博德', 'bg3', '拉瑞安'],
  mass_effect: ['质量效应', 'mass effect', 'mele'], gow: ['战神', '奎托斯', 'god of war'], witcher: ['巫师', '猎魔人', '杰洛特', 'witcher'], wukong: ['黑神话', '悟空', '黑猴', 'wukong'],
  phantom_blade_zero: ['影之刃', '影之刃零', 'pbz', 'phantom blade', 'phantom blade zero'], balatro: ['小丑牌', 'balatro'], battlefield1: ['战地1', '战地 1', 'bf1', 'battlefield 1'], battlefield6: ['战地6', '战地 6', 'bf6', 'battlefield 6'], pubg: ['绝地求生', '吃鸡', 'pubg'], valorant: ['无畏契约', '瓦罗兰特', 'valorant', '瓦'],
};
function gameSearchText(g) { return `${g.name || ''} ${g.short || ''} ${g.tagline || ''} ${(g.genres || []).join(' ')} ${(g.contentTags || []).join(' ')} ${g.typeLabel || ''} ${(GAME_ALIASES[g.id] || []).join(' ')}`.toLowerCase(); }
function applyTheme() {
  const pref = (boot.settings && boot.settings.theme) || state.theme || 'dark';
  const skin = currentThemeSkin();
  const bgSkin = isBgSkin(skin);
  const light = !bgSkin && (pref === 'light' || (pref === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches));
  state.theme = light ? 'light' : 'dark';
  rootEl.dataset.theme = state.theme;
  applyThemeSkin(skin);
  try { scheduleWindowTheme(viewPalette()); } catch {}
}
function themeBgCssUrl(raw) {
  const u = withToken(String(raw || '').trim());
  return `url("${u.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]/g, '')}")`;
}
function christmasSkinFXHTML() {
  const flakes = Array.from({ length: 36 }, (_, i) => {
    const x = (i * 29 + 7) % 100; const dur = 8 + (i % 9) * 1.25; const delay = -((i * 0.77) % 12); const sz = 3 + (i % 5) * 1.3; const drift = ((i % 2 ? 1 : -1) * (18 + (i % 6) * 8));
    return `<i class="fx-snow" style="--x:${x}%;--dur:${dur.toFixed(2)}s;--delay:${delay.toFixed(2)}s;--sz:${sz.toFixed(1)}px;--drift:${drift}px"></i>`;
  }).join('');
  const bulbs = Array.from({ length: 20 }, (_, i) => {
    const x = 2 + i * 5.05; const top = 14 + Math.abs(Math.sin(i * 0.92)) * 34; const c = i % 4; const delay = ((i * 37) % 100) / 100 * 2.6;
    return `<i class="fx-bulb fx-c${c}" style="left:${x.toFixed(1)}%;top:${top.toFixed(0)}px;animation-delay:-${delay.toFixed(2)}s"></i>`;
  }).join('');
  return `<div class="fx-xmas">
    <div class="fx-xmas-glow"></div>
    <div class="fx-garland"><svg viewBox="0 0 1600 120" preserveAspectRatio="none" aria-hidden="true"><path d="M-20 10 Q 100 98 220 24 T 460 28 T 700 26 T 940 30 T 1180 24 T 1420 28 T 1640 12" fill="none" stroke="rgba(255,225,170,.34)" stroke-width="2.5"/></svg><div class="fx-bulbs">${bulbs}</div></div>
    <div class="fx-star fx-star-a">✦</div><div class="fx-star fx-star-b">✧</div><div class="fx-star fx-star-c">✦</div>
    <div class="fx-snowfall">${flakes}</div>
    <div class="fx-snowbank"><i></i><i></i></div>
  </div>`;
}
function springSkinFXHTML() {
  const petals = Array.from({ length: 22 }, (_, i) => {
    const x = (i * 31 + 5) % 100; const dur = 9 + (i % 8) * 1.35; const delay = -((i * 0.83) % 14); const sz = 8 + (i % 5) * 1.8; const drift = ((i % 2 ? 1 : -1) * (24 + (i % 6) * 10)); const rot = (i * 47) % 360;
    return `<i class="fx-petal" style="--x:${x}%;--dur:${dur.toFixed(2)}s;--delay:${delay.toFixed(2)}s;--sz:${sz.toFixed(1)}px;--drift:${drift}px;--rot:${rot}deg"></i>`;
  }).join('');
  const sparks = Array.from({ length: 18 }, (_, i) => {
    const x = (i * 43 + 9) % 100; const y = 12 + (i * 29) % 76; const delay = -((i * 0.61) % 6); const dur = 4 + (i % 5) * 0.9;
    return `<i class="fx-spark" style="--x:${x}%;--y:${y}%;--dur:${dur.toFixed(2)}s;--delay:${delay.toFixed(2)}s"></i>`;
  }).join('');
  const lanterns = [
    { cls: 'l1', left: '12.5%', sw: -3.2, dur: 5.4, sc: 1, ch: '春' },
    { cls: 'l2', left: '17%', sw: 2.6, dur: 6.6, sc: 0.72, ch: '福' },
    { cls: 'l3', left: '66.5%', sw: 2.8, dur: 6.1, sc: 0.7, ch: '福' },
    { cls: 'l4', left: '71%', sw: -3, dur: 6.9, sc: 1, ch: '春' },
  ].map(l => `<div class="fx-lantern fx-lantern-${l.cls}" style="left:${l.left};--sw1:${l.sw}deg;--sw2:${-l.sw}deg;--dur:${l.dur}s;--sc:${l.sc}"><span class="lantern-cord"></span><span class="lantern-cap"></span><span class="lantern-body">${l.ch}</span><span class="lantern-tassel"></span></div>`).join('');
  const redpacks = [
    { x: 1.5, y: 26, rot: -10 }, { x: 91, y: 18, rot: 8 }, { x: 94, y: 68, rot: -6 }, { x: 2, y: 74, rot: 9 },
  ].map((r, i) => `<i class="fx-redpack" style="--x:${r.x}%;--y:${r.y}%;--delay:-${(i * 1.7).toFixed(2)}s;--dur:${(8 + i * 1.3).toFixed(2)}s;--drift:${i % 2 ? 12 : -12}px;--rot:${r.rot}deg"><b>福</b></i>`).join('');
  const coins = [
    { x: 0.8, y: 14, sz: 11 }, { x: 96, y: 42, sz: 10 }, { x: 3, y: 58, sz: 9 }, { x: 92, y: 84, sz: 11 }, { x: 8, y: 86, sz: 9 }, { x: 97, y: 12, sz: 8 },
  ].map((c, i) => `<i class="fx-coin" style="--x:${c.x}%;--y:${c.y}%;--delay:-${(i * 1.1).toFixed(2)}s;--dur:${(7 + i * 0.9).toFixed(2)}s;--drift:${i % 2 ? 10 : -10}px;--sz:${c.sz}px"><b></b></i>`).join('');
  const firecrackers = ['l', 'r'].map((side, si) => {
    const rolls = Array.from({ length: 5 }, (_, i) => `<i style="--i:${i}"></i>`).join('');
    return `<div class="fx-firecrackers fc-${side}" style="--dur:${(6.4 + si * 0.9).toFixed(2)}s;--sw:${si ? 1.4 : -1.4}deg"><span class="fc-string"></span>${rolls}</div>`;
  }).join('');
  return `<div class="fx-spring">
    <div class="fx-spring-glow"></div>
    ${lanterns}
    ${firecrackers}
    <div class="fx-redpacks">${redpacks}</div>
    <div class="fx-coins">${coins}</div>
    <div class="fx-petals">${petals}</div>
    <div class="fx-sparks">${sparks}</div>
  </div>`;
}
function applyThemeSkin(skin) {
  skin = THEME_SKIN_NAMES[skin] ? skin : currentThemeSkin();
  rootEl.dataset.skin = skin;
  const layer = $('#xiSeasonFX');
  if (layer) {
    if (skin === 'christmas') layer.innerHTML = christmasSkinFXHTML();
    else if (skin === 'spring') layer.innerHTML = springSkinFXHTML();
    else layer.innerHTML = '';
  }
  let mascots = $('#xiSeasonMascots');
  if (!mascots) { mascots = document.createElement('div'); mascots.id = 'xiSeasonMascots'; mascots.className = 'xi-season-mascots'; mascots.setAttribute('aria-hidden', 'true'); document.body.appendChild(mascots); }
  if (skin === 'christmas') mascots.innerHTML = '<div class="fx-mascot fx-santa" title="圣诞老人"><span>🎅</span></div><div class="fx-mascot fx-snowman" title="雪人"><span>⛄</span></div>';
  else mascots.innerHTML = '';
  const s = boot.settings || {};
  if (skin === 'custom-color') {
    const col = /^#[0-9a-f]{6}$/i.test(String(s.themeBgColor || '')) ? s.themeBgColor : '#0b1220';
    rootEl.style.setProperty('--skin-bg-color', col);
    rootEl.style.removeProperty('--skin-bg-image');
  } else if (skin === 'custom-image' || skin === 'wallpaper') {
    const raw = String(s.themeBgImage || '').trim();
    if (raw) rootEl.style.setProperty('--skin-bg-image', themeBgCssUrl(raw));
    else rootEl.style.removeProperty('--skin-bg-image');
    rootEl.style.removeProperty('--skin-bg-color');
  } else {
    rootEl.style.removeProperty('--skin-bg-image');
    rootEl.style.removeProperty('--skin-bg-color');
  }
  if (rootEl.dataset.xiSkinInit === '1' && !state.reduceMotion) {
    rootEl.classList.remove('xi-theme-swap'); void rootEl.offsetWidth; rootEl.classList.add('xi-theme-swap');
    clearTimeout(applyThemeSkin._t); applyThemeSkin._t = setTimeout(() => rootEl.classList.remove('xi-theme-swap'), 700);
  }
  rootEl.dataset.xiSkinInit = '1';
}
function applyUiOpacity(val) {
  const n = Math.max(50, Math.min(100, Math.round(Number(val) || 100)));
  state.uiOpacity = n;
  rootEl.style.setProperty('--ui-opacity', String(n / 100));
  const out = $('#uiOpacityOut'); if (out) out.textContent = n + '%';
  const rng = $('#uiOpacityRange'); if (rng && Number(rng.value) !== n) rng.value = String(n);
  $$('.opacity-presets button').forEach(b => b.classList.toggle('on', Number(b.dataset.opacity) === n));
}
function applyUiScale(scale) {
  const s = Math.max(75, Math.min(150, Math.round(Number(scale) || 100)));
  state.uiScale = s;
  try {
    rootEl.style.zoom = String(s / 100);
    rootEl.style.setProperty('--ui-scale', String(s / 100));
    localStorage.setItem('vi_ui_scale', String(s));
  } catch {}
  const out = $('#uiScaleOut'); if (out) out.textContent = s + '%';
  const rng = $('#uiScaleRange'); if (rng && Number(rng.value) !== s) rng.value = String(s);
  $$('.scale-presets button').forEach(b => b.classList.toggle('on', Number(b.dataset.scale) === s));
}
function gameCoverSrc(g, opts) {
  opts = opts || {};
  if (!g) return '';
  const pref = (boot.coverPrefs || {})[g.id] || {};
  if (pref.custom) return pref.custom;
  // 只有调整过焦点/缩放的封面才使用未裁切原图，保证焦点裁剪真实有效
  if (pref.pos && g.coverRaw && !opts.noRaw) return g.coverRaw;
  const c = g.cover || '';
  if (/^https?:\/\//i.test(c)) return withToken('/api/v2/img?u=' + encodeURIComponent(c));
  return c;
}
function coverStyle(id, opts) {
  opts = opts || {};
  const pref = (boot.coverPrefs || {})[id] || {};
  const pos = pref.pos || '50% 50%';
  const zoom = Math.max(100, Number(pref.zoom) || 100) / 100;
  // 用 CSS 变量控制，避免和 hover/ViewTransition 的 transform 冲突
  return `--cover-pos:${pos};--cover-zoom:${zoom};`;
}
function coverImgTag(g, cls, vt, opts) {
  opts = opts || {};
  const src = gameCoverSrc(g, opts);
  const vtStyle = vt ? `view-transition-name:cover-${escAttr(g.id)};` : '';
  if (src) { const eager = /topic-cover|card-cover/.test(cls || ''); return `<img class="cover-img ${cls || ''}" src="${escAttr(src)}" alt="${escAttr((g.short || g.name) + ' 封面')}" loading="${eager ? 'eager' : 'lazy'}"${eager ? ' fetchpriority="high"' : ''} decoding="async" style="${coverStyle(g.id)}${vtStyle}" draggable="false">`; }
  const initials = String(g.short || g.name).split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase();
  return `<div class="topic-cover-fallback ${cls || ''}" ${vt ? `style="view-transition-name:cover-${escAttr(g.id)}"` : ''}>${esc(initials)}</div>`;
}
function contrastOf(a, b) {
  const lum = h => { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); if (!/^[0-9a-f]{6}$/i.test(h)) return 0; const r = [0, 2, 4].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r[0] + 0.7152 * r[1] + 0.0722 * r[2]; };
  const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
function themeIcon() { /* placeholder for quick theme button rotation */ }

const ICONS = {
  library: '<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
  discover: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  downloads: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/>',
  ai: '<path d="M12 3l1.7 4.6L18 9l-4.3 1.4L12 15l-1.7-4.6L6 9l4.3-1.4z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21h-4v-.1a1.7 1.7 0 00-1-1.5 1.7 1.7 0 00-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3v-4h.1a1.7 1.7 0 001.5-1 1.7 1.7 0 00-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 001.9.3 1.7 1.7 0 001-1.5V3h4v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 00-.3 1.9 1.7 1.7 0 001.5 1h.1v4h-.1a1.7 1.7 0 00-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  play: '<path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/>',
  folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
  refresh: '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  arrowRight: '<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  palette: '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="7.8" r="1.3" fill="currentColor" stroke="none"/><circle cx="15.5" cy="10" r="1.3" fill="currentColor" stroke="none"/>',
  download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>',
  cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5"/><path d="M12 12v9"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 7.6-8 9-4.5-1.4-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  restart: '<path d="M4 12a8 8 0 101.8-5"/><path d="M4 4v4h4"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  up: '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14"/><path d="M6 13l6 6 6-6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".7" fill="currentColor"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/>',
  flag: '<path d="M6 21V4"/><path d="M6 4h10l-2 4 2 4H6"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
};
function ic(name, size) { return `<svg viewBox="0 0 24 24" width="${size || 17}" height="${size || 17}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.info}</svg>`; }

async function api(path, opts) {
  opts = opts || {};
  const init = { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json', 'X-XI-Token': xiToken() } };
  if (opts.body !== undefined) init.body = JSON.stringify(opts.body);
  let r;
  try { r = await fetch(path, init); } catch (e) { throw new Error('无法连接本地服务：' + (e.message || e)); }
  let j = null; try { j = await r.json(); } catch {}
  if (!j) throw new Error('本地服务返回异常（HTTP ' + r.status + '）');
  if (!r.ok || j.ok === false) { const err = new Error(j.error || ('请求失败（HTTP ' + r.status + '）')); err.code = j.code || ''; err.raw = j; throw err; }
  return j;
}
function toast(msg, type) {
  const host = $('#toastHost'); if (!host) return;
  const el = document.createElement('div'); el.className = 'toast ' + (type || ''); el.textContent = msg; host.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(8px)'; el.style.transition = 'all .25s'; setTimeout(() => el.remove(), 280); }, 3200);
}

/* ------------------------------ 主题氛围 ------------------------------ */
function setAmbient(pal, instant) {
  pal = pal || DEFAULT_PALETTE;
  const apply = () => {
    rootEl.style.setProperty('--g-primary', pal.primary || '#e8c08a');
    rootEl.style.setProperty('--g-secondary', pal.secondary || '#7d8cff');
    rootEl.style.setProperty('--g-deep', pal.deep || '#090a10');
    rootEl.style.setProperty('--g-mid', pal.mid || '#13141d');
    rootEl.style.setProperty('--g-on', pal.onPrimary || '#ffffff');
    scheduleWindowTheme(pal);
  };
  if (instant || state.reduceMotion) {
    rootEl.classList.add('ambient-no-transition');
    apply();
    void rootEl.offsetWidth;
    requestAnimationFrame(() => rootEl.classList.remove('ambient-no-transition'));
    return;
  }
  apply();
}
function mixHexColor(a, b, t) {
  const parse = h => { h = String(h || '').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return /^[0-9a-f]{6}$/i.test(h) ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : null; };
  const A = parse(a) || [9, 10, 16], B = parse(b) || [232, 192, 138];
  const f = v => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [0, 1, 2].map(i => f(A[i] * (1 - t) + B[i] * t).toString(16).padStart(2, '0')).join('');
}
let windowThemeTimer = 0, windowThemeSig = '';
function computeWindowTheme(pal) {
  pal = pal || DEFAULT_PALETTE;
  if (state.theme === 'light') {
    const c = mixHexColor('#f3f1eb', pal.primary || '#a8b8ff', 0.07);
    return { color: c, text: '#181a22', border: c };
  }
  const base = mixHexColor(pal.deep || '#090a10', pal.mid || '#13141d', 0.25);
  const c = mixHexColor(base, pal.primary || '#e8c08a', 0.13);
  return { color: c, text: '#f4f6fc', border: c };
}
function scheduleWindowTheme(pal) {
  let c; try { c = computeWindowTheme(pal); } catch { return; }
  const sig = c.color + '|' + c.text + '|' + c.border;
  if (sig === windowThemeSig) return;
  windowThemeSig = sig;
  clearTimeout(windowThemeTimer);
  windowThemeTimer = setTimeout(() => {
    try {
      fetch('/api/v2/window-theme', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-XI-Token': xiToken() }, body: JSON.stringify(c) }).catch(() => {});
    } catch {}
  }, 90);
}
function viewPalette() {
  if (state.nav === 'settings' && state.settingsPreviewTheme) { const g = gameById(state.settingsPreviewTheme); if (g) return g.palette; }
  const skinPal = themeSkinPalette(); if (skinPal) return skinPal;
  if (state.nav === 'topic' && state.gameId) { const g = gameById(state.gameId); if (g) return g.palette; }
  if (state.nav === 'discover') return DISCOVER_PALETTE;
  if (state.nav === 'settings') return SETTINGS_PALETTE;
  if (state.nav === 'downloads' || state.nav === 'motrix') return { primary: '#7fd6ff', secondary: '#9b8cff', accent: '#ffcb85', deep: '#060b10', mid: '#0c1620', onPrimary: '#04131c' };
  if (state.nav === 'ai') return { primary: '#c3a6ff', secondary: '#ff9dd0', accent: '#8ee8ff', deep: '#0a0812', mid: '#151024', onPrimary: '#120820' };
  if (state.nav === 'progress') return { primary: '#ffc857', secondary: '#7ed6a5', accent: '#ff8a65', deep: '#0b0905', mid: '#19140b', onPrimary: '#1a1202' };
  return DEFAULT_PALETTE;
}
function refreshAmbient(instant) { setAmbient(viewPalette(), !!instant); }

/* ------------------------------ 路由 ------------------------------ */
function applyHash(h) {
  const raw = (h == null ? location.hash : h).replace(/^#\/?/, '');
  const parts = raw.split('/').filter(Boolean).map(p => { try { return decodeURIComponent(p); } catch { return p; } });
  if (parts[0] === 'game' && parts[1]) {
    state.nav = 'topic'; state.gameId = parts[1]; state.tab = parts[2] || 'overview';
    if (state.tab === 'launchers' && state.gameId !== 'gta6') state.tab = 'overview';
  } else {
    let sec = parts[0] === 'progress' ? 'library' : parts[0];
    if (sec === 'motrix') { sec = 'downloads'; try { history.replaceState(null, '', '#/downloads'); } catch {} }
    state.nav = ['library', 'discover', 'downloads', 'ai', 'settings'].includes(sec) ? sec : 'library';
    state.gameId = null; state.topic = null;
    if (parts[0] === 'progress') { try { history.replaceState(null, '', '#/library'); } catch {} }
  }
}
function hashFor(nav, gameId, tab) {
  if (nav === 'topic' || gameId) return '#/game/' + encodeURIComponent(gameId) + '/' + (tab || 'overview');
  return '#/' + nav;
}
let dockIndicatorX = null, dockIndicatorW = null;
function syncDockIndicator(snap) {
  const ind = $('#dockIndicator'); const nav = $('#nav'); if (!ind) return;
  const active = $('#nav .dock-item.active');
  if (!active || !nav || !active.offsetWidth) { ind.classList.remove('ready'); dockIndicatorX = null; dockIndicatorW = null; return; }
  const x = active.offsetLeft, w = active.offsetWidth;
  const noAnim = snap === true || state.reduceMotion || dockIndicatorX == null;
  if (noAnim) {
    ind.style.transition = 'none';
    ind.style.transform = `translate3d(${x}px,0,0)`;
    ind.style.width = `${w}px`;
    ind.classList.add('ready');
    void ind.offsetWidth;
    ind.style.transition = '';
  } else if (x !== dockIndicatorX || w !== dockIndicatorW) {
    ind.classList.add('ready');
    ind.style.transform = `translate3d(${x}px,0,0)`;
    ind.style.width = `${w}px`;
  }
  dockIndicatorX = x; dockIndicatorW = w;
}
function initDockIndicator() {
  const nav = $('#nav'); if (!nav || nav.__xiIndicatorBound) return;
  nav.__xiIndicatorBound = true;
  if (window.ResizeObserver) {
    try {
      const ro = new ResizeObserver(() => { if (!nav.__xiIndicatorResizing) { nav.__xiIndicatorResizing = true; requestAnimationFrame(() => { nav.__xiIndicatorResizing = false; syncDockIndicator(true); }); } });
      ro.observe(nav);
      $$('#nav .dock-item').forEach(b => ro.observe(b));
    } catch {}
  }
  window.addEventListener('resize', () => syncDockIndicator(true));
}
function updateDock() {
  $$('#nav .dock-item').forEach(b => b.classList.toggle('active', b.dataset.nav === state.nav || (state.nav === 'topic' && b.dataset.nav === 'library')));
  syncDockIndicator(false);
}
function updateDlBadge() {
  const active = (boot.downloads || state.downloads || []).filter(t => ['queued', 'connecting', 'downloading', 'paused'].includes(t.status)).length;
  const b = $('#dlActiveBadge'); if (b) b.textContent = active ? String(active) : '';
}
function pulseNavSweep() {
  if (state.reduceMotion) return;
  try {
    document.querySelectorAll('.nav-sweep').forEach(n => n.remove());
    const el = document.createElement('i'); el.className = 'nav-sweep';
    document.body.appendChild(el);
    setTimeout(() => { try { el.remove(); } catch {} }, 520);
  } catch {}
}
function cleanupSharedTile() {
  const sh = state.sharedTile;
  if (!sh) return;
  state.sharedTile = null;
  try { if (sh.fly && sh.fly._restore) sh.fly._restore(); } catch {}
  try { if (sh.fly && sh.fly.parentNode) sh.fly.remove(); } catch {}
}
function cleanupBackFly() {
  const sh = state.backFly;
  if (!sh) return;
  state.backFly = null;
  try { if (sh.fly && sh.fly._restore) sh.fly._restore(); } catch {}
  try { if (sh.fly && sh.fly.parentNode) sh.fly.remove(); } catch {}
}
function navigate(hash) {
  if ((location.hash || '#/library') === hash) { applyHash(hash); return render(); }
  pulseNavSweep();
  history.pushState(null, '', hash); applyHash(hash); return render();
}
function navigateSync(hash) { pulseNavSweep(); history.pushState(null, '', hash); applyHash(hash); return render(); }
window.addEventListener('popstate', () => {
  pulseNavSweep(); applyHash();
  // 同一游戏专题内切换标签（浏览器后退/前进）只换面板，不重载整页
  if (state.nav === 'topic' && state.topic && state.topic.game && state.topic.game.id === state.gameId && document.querySelector('#topicPanel')) {
    applyTopicTabInPlace(state.tab, { fromPop: true });
    return;
  }
  render();
});

/* ------------------------------ Boot ------------------------------ */
async function reloadBoot(silent) {
  try {
    const r = await api('/api/v2/bootstrap');
    boot = r;
  try { const _bv = document.getElementById('brandVersion'); if (_bv && r && r.version) _bv.textContent = r.version; } catch {}
    boot.games = r.games || []; boot.settings = r.settings || {}; boot.sources = r.sources || []; boot.downloads = r.downloads || [];
    boot.coverPrefs = r.coverPrefs || {}; boot.gamePrefs = r.gamePrefs || { favorites: [], recent: [] }; boot.coverCredits = r.coverCredits || {}; boot.favorites = r.favorites || [];
    state.reduceMotion = !!boot.settings.reduceMotion || !!(boot.settings && boot.settings.reduceMotion);
    state.gp.enabled = boot.settings.gamepad !== false;
    if (r.onboardingFresh) { state.firstScan = r.onboarded || { found: (r.games || []).length, added: (r.games || []).length }; state.firstScanToastDone = false; }
    applyTheme();
    if (window.XI18N) { try { await XI18N.init(boot.settings.language || 'auto'); } catch {} }
    applyUiScale(Number(boot.settings.uiScale) || Number(localStorage.getItem('vi_ui_scale')) || 100);
    applyUiOpacity(Number(boot.settings.uiOpacity) || 100);
    document.body.classList.toggle('reduce-motion', state.reduceMotion);
    if (state.nav === 'downloads' && Array.isArray(r.downloads)) { state.downloads = r.downloads; }
    updateDlBadge();
    return true;
  } catch (e) {
    if (!silent) toast('加载失败：' + e.message, 'err');
    return false;
  }
}
function reloadGamesLocal() { /* 重新拉取 bootstrap 并刷新当前视图 */ return reloadBoot(true).then(() => render()); }

/* ------------------------------ 渲染主入口 ------------------------------ */
async function render() {
  if (state.nav !== 'discover' && state.rec) state.rec.pageSizeOpen = false;
  const seq = ++state.renderSeq;
  state.cardOpenToken = (state.cardOpenToken || 0) + 1;
  if (state.nav !== 'downloads') stopDlPolling();
  if (state.nav !== 'downloads' && window.XIMotrix) { try { window.XIMotrix.onLeave(); } catch {} }
  if (state.nav !== 'topic' && state.sharedTile) cleanupSharedTile();
  if (state.nav !== 'library' && state.backFly) cleanupBackFly();
  updateDock();
  const view = $('#view');
  if (state.nav === 'topic') { await renderTopic(); updateDlBadge(); return; }
  const nav = state.nav;
  const draw = () => {
    if (seq !== state.renderSeq || state.nav !== nav) return;
    const restoreScroll = (nav === 'library' && state.pendingLibScroll != null) ? Math.max(0, Number(state.pendingLibScroll) || 0) : 0;
    if (nav === 'library') state.pendingLibScroll = null;
    if (nav === 'library') {
      setAmbient(viewPalette());
      view.innerHTML = renderLibraryHTML(); afterLibraryRender();
      if ((boot.games || []).length) loadProgressOverview(false);
    } else if (nav === 'discover') {
      setAmbient(viewPalette());
      view.innerHTML = renderDiscoverHTML();
      if (state.rec.tab === 'lib') { if (!state.rec.data && !state.rec.loading) loadRec(); else if (state.rec.selectedId && !state.rec.detail && !state.rec.detailLoading) loadRecDetail(state.rec.selectedId, true); }
      else if (state.rec.tab === 'fling') flingInit();
      else if (!state.discover.data && !state.discover.loading) loadDiscover();
    } else if (nav === 'downloads') {
      setAmbient(viewPalette());
      if (window.XIMotrix) { view.innerHTML = window.XIMotrix.renderHTML(); window.XIMotrix.afterRender(); }
      else { view.innerHTML = renderDownloadsHTML(); afterDownloadsRender(); }
    } else if (nav === 'ai') {
      setAmbient(viewPalette());
      view.innerHTML = renderAIHTML(); scrollAIBottom();
    } else if (nav === 'settings') {
      setAmbient(viewPalette());
      view.innerHTML = renderSettingsHTML();
    }
    view.scrollTop = restoreScroll;
    updateDlBadge();
    if (nav === 'library' && state.backFly) runBackCoverTransition();
    if (nav !== 'library' && state.backFly) cleanupBackFly();
  };
  // 顶栏与背景始终保留在页面上：只让新页面内容做轻量入场，避免 View Transitions 隐藏根快照导致导航栏短暂消失。
  state.skipVT = false;
  draw();
}

/* ============================== 游戏库 ============================== */
function filteredGames() {
  let list = boot.games.slice();
  const favIds = (boot.gamePrefs && boot.gamePrefs.favorites) || [];
  if (state.libFilter === 'installed') list = list.filter(g => g.installed);
  else if (state.libFilter === 'calibrated') list = list.filter(g => g.calibrated);
  else if (state.libFilter === 'uncalibrated') list = list.filter(g => !g.calibrated);
  else if (state.libFilter === 'favorites') list = list.filter(g => favIds.includes(g.id) || g.favorite);
  const modLevel = g => (g.modSupport && g.modSupport.level) || (g.contentType ? 'full' : 'full');
  if (state.libCat === 'single') list = list.filter(g => g.contentType === 'single');
  else if (state.libCat === 'online') list = list.filter(g => g.contentType === 'online');
  else if (state.libCat === 'coop') list = list.filter(g => g.contentType === 'coop');
  else if (state.libCat === 'moddable') list = list.filter(g => modLevel(g) !== 'none');
  else if (state.libCat === 'nomod') list = list.filter(g => modLevel(g) === 'none');
  const q = state.libQuery.trim().toLowerCase();
  if (q) list = list.filter(g => gameSearchText(g).includes(q));
  if (state.libSort === 'name') list.sort((a, b) => (a.short || a.name).localeCompare(b.short || b.name, 'zh'));
  else if (state.libSort === 'installed') list.sort((a, b) => Number(b.installed) - Number(a.installed) || Number(b.calibrated) - Number(a.calibrated));
  else if (state.libSort === 'recent') list.sort((a, b) => { const ra = a.recentRank < 0 ? 999 : a.recentRank; const rb = b.recentRank < 0 ? 999 : b.recentRank; if (ra !== rb) return ra - rb; return Number(b.installed) - Number(a.installed); });
  else if (state.libSort === 'favorites') list.sort((a, b) => Number(favIds.includes(b.id) || b.favorite) - Number(favIds.includes(a.id) || a.favorite) || Number(b.installed) - Number(a.installed));
  else if (state.libSort === 'mods') list.sort((a, b) => (b.modCount || 0) - (a.modCount || 0));
  else if (state.libSort === 'progress') list.sort((a, b) => { const pa = progressFor(a.id), pb = progressFor(b.id); return (pb ? pb.percent : -1) - (pa ? pa.percent : -1) || Number(b.installed) - Number(a.installed); });
  else if (favIds.length) list.sort((a, b) => Number(favIds.includes(b.id) || b.favorite) - Number(favIds.includes(a.id) || a.favorite) || Number(b.calibrated) - Number(a.calibrated) || Number(b.modCount || 0) - Number(a.modCount || 0));
  return list;
}
function progressFor(gameId) { const D = state.progress && state.progress.data; if (!D || !Array.isArray(D.ranking)) return null; return D.ranking.find(x => x.id === gameId) || null; }
function rarestBadgeHTML(p) {
  const sa = p && p.steamAchievements; if (!sa || !sa.ok || !sa.rarest) return '';
  const r = sa.rarest; const col = r.color || '#5fb3ff'; const pct = Number(r.percent) || 0; const rawName = r.name || r.displayName || r.title || '最稀有成就';
  const name = String(rawName).replace(/^Achievement[_ ]+/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim() || rawName;
  const pretty = (/^[A-Z0-9 _-]*\d+$/.test(name) || name.length < 3) ? '最稀有成就' : ('最稀有：' + name);
  return `<div class="xi-rarest-badge" style="border-color:${escAttr(col)}55" title="${escAttr('Steam 全球最稀有成就：' + rawName + ' · ' + r.tierLabel + ' · 全球仅 ' + pct + '% 玩家解锁')}"><i style="background:${escAttr(col)}22;color:${escAttr(col)};border:1px solid ${escAttr(col)}66">◆</i><span class="rb-name">${esc(pretty)}</span><span class="rb-pct" style="color:${escAttr(col)}">${r.tierLabel ? esc(r.tierLabel) + ' · ' : ''}${pct}%</span></div>`;
}
function gameCardHTML(g) {
  const installed = g.installed, calib = g.calibrated;
  const p = progressFor(g.id); const pct = p ? Number(p.percent) || 0 : null;
  const isFav = g.favorite || ((boot.gamePrefs && boot.gamePrefs.favorites) || []).includes(g.id);
  return `<article class="game-card" data-action="open-game" data-id="${escAttr(g.id)}" tabindex="0" role="button" aria-label="打开 ${escAttr(g.name)} 专题页" style="--card-color:${escAttr(g.palette.primary)}">
    <div class="inner">
      <div class="face front">
        ${coverImgTag(g, 'card-cover', true)}
        <div class="game-badges"><div class="gb-left"><span class="g-badge ${installed ? 'ok' : ''}">${installed ? '已安装' : '未安装'}</span>${calib ? `<span class="g-badge ${g.calibrationStatus === 'ready' ? 'ok' : 'warn'}">${g.calibrationStatus === 'ready' ? '已精校' : '待确认'}</span>` : ''}</div><button class="game-fav ${isFav ? 'on' : ''}" data-action="game-fav" data-id="${escAttr(g.id)}" title="${isFav ? '取消收藏' : '收藏游戏'}" aria-label="收藏 ${escAttr(g.name)}">${isFav ? '♥' : '♡'}</button></div>
        <div class="meta"><div class="g-title">${esc(g.short || g.name)}</div><div class="g-sub"><span>${g.catalogCount ? `${g.catalogCount} 条库内 Mod` : ((g.modSupport && g.modSupport.level === 'none') ? '网游 · 无 Mod 目录' : '暂无 Mod 目录')}</span><span class="g-dot"></span><span>${esc(g.typeLabel || (g.genres || [])[0] || '游戏')}</span>${g.playtime && g.playtime.totalMinutes ? `<span class="g-dot"></span><span>游玩 ${esc(fmtPlaytimeMinutes(g.playtime.totalMinutes))}</span>` : ''}${isFav ? '<span class="g-dot"></span><span>已收藏</span>' : ''}</div>
          <div class="gc-progress" data-gp-row="${escAttr(g.id)}"><div class="gc-progress-bar"><i style="--p:${pct == null ? 0 : pct}"></i><b>${pct == null ? '读取就绪度…' : '就绪度 ' + pct + '%'}</b></div></div>
          <div data-gp-rarest="${escAttr(g.id)}">${rarestBadgeHTML(p)}</div>
        </div>
      </div>
      <div class="face back">
        <div class="back-kicker">XI MOD · GAME TOPIC</div>
        <div class="back-title">${esc(g.short || g.name)}</div>
        <div class="back-cta">进入游戏专题 ${ic('arrowRight', 14)}</div>
      </div>
    </div>
  </article>`;
}
function renderLibraryGridHTML() {
  if (!(boot.games || []).length) return `<div class="lib-empty-state"><div class="lib-empty-ico">${ic('folder', 30)}</div><b>游戏库为空</b><p>点击「扫描本机」查找已安装游戏，或用「添加游戏」手动加入。</p><div class="lib-empty-actions"><button class="btn primary" data-action="scan-local">${ic('search', 15)} 扫描本机游戏</button><button class="btn soft" data-action="add-game">${ic('plus', 15)} 添加游戏</button></div></div>`;
  const list = filteredGames();
  if (!list.length) return `<div class="empty" style="grid-column:1/-1"><b>没有找到匹配的游戏</b>试试其他关键词，或点击「添加游戏」把你的游戏加入库中。</div>`;
  return list.map(gameCardHTML).join('');
}
function renderRadarHTML() {
  if (state.radarLoading && !state.radar) return Array.from({ length: 8 }).map(() => `<div class="skeleton-card" style="min-height:150px"></div>`).join('');
  const d = state.radar;
  if (!d) return '';
  if (!d.items || !d.items.length) return `<div class="radar-empty">暂无最新 Mod${d.sources && d.sources[0] && d.sources[0].error ? '：' + esc(d.sources[0].error) : ''}。可到「Mod 推荐」搜索更多。</div>`;
  return d.items.slice(0, 4).map(it => {
    const name = it.owner ? `${it.name}` : it.name;
    return `<article class="radar-item">
      <div class="mod-top"><span class="site-badge ${esc(it.site)}">${esc(it.siteName || it.site)}</span><span class="grow"></span><span class="faint" style="font-size:11px">${esc(it.version ? 'v' + it.version : '')}</span></div>
      <h4 class="mod-name" title="${escAttr(it.name)}">${esc(name)}</h4>
      <p class="radar-sum">${esc(it.summary || '暂无简介')}</p>
      <div class="radar-foot"><span>${esc(it.author || '社区')}</span><button class="btn ghost small" style="height:26px" data-action="open-url" data-url="${escAttr(it.url || '')}">查看 ${ic('external', 12)}</button></div>
    </article>`;
  }).join('');
}
function renderLibraryProgressStripHTML() {
  const D = state.progress && state.progress.data;
  if (!D) return `<div class="lib-progress-strip"><div class="lps-head"><div class="lps-ring" style="--p:0"><b><span class="spinner" style="width:12px;height:12px"></span></b></div><div class="lps-head-copy"><b>正在读取本机进度</b><small>正在读取 Steam 清单与游戏库…</small></div></div></div>`;
  const rank = (D.ranking || []).slice();
  const overall = rank.length ? Math.round(rank.reduce((s, g) => s + (Number(g.percent) || 0), 0) / rank.length) : 0;
  const ready = rank.filter(g => (Number(g.percent) || 0) >= 75).length;
  const top = rank.slice(0, 6);
  return `<div class="lib-progress-strip">
    <div class="lps-head"><div class="lps-ring" style="--p:${overall}"><b>${overall}%</b></div><div class="lps-head-copy"><b>本机进度排行</b><small>${ready} 款 ≥75% 可玩 · Steam ${(D.accounts || []).length} 个账号</small></div></div>
    <div class="lps-rank">${top.map((g, i) => `<button class="lps-item" data-action="progress-open" data-id="${escAttr(g.id)}" title="${escAttr(g.short || g.name)} · 就绪度 ${g.percent}% · ${escAttr((g.level && g.level.label) || '')}（打开游戏进度与成就）"><span class="lps-no">${i + 1}</span><span class="lps-thumb">${coverImgTag(g, '', false)}</span><span class="lps-info"><b>${esc(g.short || g.name)}</b><span class="lps-pct"><i style="--p:${g.percent}"></i><b>${g.percent}%</b></span></span></button>`).join('')}</div>
    <div class="lps-actions"><button class="btn soft" data-action="progress-refresh">${ic('refresh', 13)} 刷新进度</button><button class="btn soft" data-action="sync-steam">${ic('play', 13)} 同步 Steam</button></div>
  </div>`;
}
function refreshLibraryProgressDOM() {
  if (state.nav !== 'library') return;
  const strip = $('#libProgressStrip'); if (strip) strip.innerHTML = renderLibraryProgressStripHTML();
  const D = state.progress && state.progress.data;
  if (D && Array.isArray(D.ranking)) {
    D.ranking.forEach(g => {
      const pill = $(`[data-gp-pill="${g.id}"]`); if (pill) { pill.textContent = '◆ ' + g.percent + '%'; pill.classList.remove('zero'); }
      const row = $(`[data-gp-row="${g.id}"]`); if (row) { const bar = row.querySelector('.gc-progress-bar i'); const txt = row.querySelector('.gc-progress-bar b'); if (bar) bar.style.setProperty('--p', String(g.percent)); if (txt) txt.textContent = '就绪度 ' + g.percent + '%'; }
      const rb = $(`[data-gp-rarest="${g.id}"]`); if (rb) rb.innerHTML = rarestBadgeHTML(g);
    });
  }
  if (state.libSort === 'progress') { const grid = $('#gameGrid'); if (grid) { grid.innerHTML = renderLibraryGridHTML(); bindLibraryHover(); } }
}
function renderLibraryHTML() {
  const games = boot.games || [];
  const totalMods = games.reduce((s, g) => s + (g.modCount || 0), 0);
  const installed = games.filter(g => g.installed).length;
  const calibrated = games.filter(g => g.calibrated).length;
  const counts = { all: games.length, installed, calibrated, uncalibrated: games.length - calibrated, favorites: games.filter(g => ((boot.gamePrefs && boot.gamePrefs.favorites) || []).includes(g.id) || g.favorite).length };
  const filters = [['all', '全部'], ['favorites', '收藏'], ['installed', '已安装'], ['calibrated', '已精校'], ['uncalibrated', '待精校']];
  const isModdable = g => !(g.modSupport && g.modSupport.level === 'none');
  const catCounts = { all: games.length, single: games.filter(g => g.contentType === 'single').length, online: games.filter(g => g.contentType === 'online').length, coop: games.filter(g => g.contentType === 'coop').length, moddable: games.filter(isModdable).length, nomod: games.filter(g => !isModdable(g)).length };
  const cats = [['all', '全部模式'], ['single', '单机'], ['online', '网游'], ['coop', '联机合作'], ['moddable', '支持 Mod'], ['nomod', '不支持 Mod']];
  const emptyLib = !games.length;
  const firstScanNote = state.firstScan ? `<div class="lib-scan-note">${ic('check', 14)} 已发现 <b>${Number(state.firstScan.found) || 0}</b> 款本机游戏${Number(state.firstScan.added) ? `，已加入游戏库` : ''}${state.firstScan.error ? ` · ${esc(state.firstScan.error)}` : ''}<button class="btn ghost small" data-action="dismiss-first-scan">知道了</button></div>` : '';
  return `<div class="page">
    <section class="lib-hero">
      <div>
        <div class="eyebrow">GAME LIBRARY · 游戏库</div>
        <h1 class="page-title">你的<em>游戏库</em></h1>
        <p class="page-sub">选择一款游戏，进入专题管理 Mod、前置与进度。</p>
        ${firstScanNote}
      </div>
      <div class="lib-stats">
        <div class="lib-stat"><b>${games.length}</b><span>游戏</span></div>
        <div class="lib-stat"><b>${installed}</b><span>本机已安装</span></div>
        <div class="lib-stat"><b>${calibrated}</b><span>已精校</span></div>
        <div class="lib-stat"><b>${totalMods}</b><span>Mod 入口</span></div>
      </div>
    </section>
    <div class="lib-toolbar">
      <div class="lib-search">${ic('search', 16)}<input id="libSearch" class="input" placeholder="搜索游戏或别名：2077、老头环、MC…" value="${escAttr(state.libQuery)}" autocomplete="off"></div><button type="button" class="search-clear-btn search-clear-outside" data-action="clear-search" data-target="libSearch" aria-label="清空搜索" title="清空搜索">${ic('x', 15)}</button>
      <div class="segmented" id="libFilter">${filters.map(([k, l]) => `<button class="${state.libFilter === k ? 'on' : ''}" data-action="lib-filter" data-filter="${k}">${l} <span class="faint">${counts[k]}</span></button>`).join('')}</div>
      <span class="grow"></span>
      <select id="libSort" class="input" style="width:138px;height:38px;border-radius:99px" aria-label="排序">
        <option value="default" ${state.libSort === 'default' ? 'selected' : ''}>智能排序</option>
        <option value="recent" ${state.libSort === 'recent' ? 'selected' : ''}>最近使用</option>
        <option value="favorites" ${state.libSort === 'favorites' ? 'selected' : ''}>收藏优先</option>
        <option value="installed" ${state.libSort === 'installed' ? 'selected' : ''}>已安装优先</option>
        <option value="mods" ${state.libSort === 'mods' ? 'selected' : ''}>Mod 数量</option>
        <option value="progress" ${state.libSort === 'progress' ? 'selected' : ''}>进度优先</option>
        <option value="name" ${state.libSort === 'name' ? 'selected' : ''}>名称 A–Z</option>
      </select>
      <button class="btn soft" data-action="scan-local" title="扫描 Steam / Epic / WeGame / Riot / 注册表中的本机游戏">${ic('search', 15)} 扫描本机</button>
      <button class="btn soft" data-action="add-game">${ic('plus', 15)} 添加游戏</button>
      <button class="btn ghost" data-action="refresh-manifest" title="从更新源拉取新增游戏">${ic('refresh', 15)} 联网更新</button>
    </div>
    ${emptyLib ? `<div class="lib-empty-wrap" id="gameGrid">${renderLibraryGridHTML()}</div>` : `<div class="lib-catbar" id="libCatBar">
      <span class="facet-label">玩法筛选</span>
      ${cats.map(([k, l]) => `<button class="chip ${state.libCat === k ? 'on' : ''}" data-action="lib-cat" data-cat="${k}">${l} <span class="facet-count">${catCounts[k]}</span></button>`).join('')}
    </div>
    <div id="libProgressStrip">${renderLibraryProgressStripHTML()}</div>
    <div class="game-grid" id="gameGrid">${renderLibraryGridHTML()}</div>
    <section class="home-radar">
      <div class="home-radar-head">
        <div>
          <div class="eyebrow" style="margin-bottom:8px">ALL-GAME MOD RADAR</div>
          <h2>全游戏 Mod 雷达</h2>
          <p>推荐页先逛「自己库里」的 Mod，再按游戏、来源、分类、子分区筛选；想跨站找新东西就切到「全网搜索」。</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-action="open-discover">进入 Mod 推荐 ${ic('arrowRight', 14)}</button></div>
      </div>
      <div class="radar-grid" id="radarGrid">${renderRadarHTML()}</div>
    </section>`}
  </div>`;
}
function bindLibraryHover() {
  $$('#gameGrid .game-card').forEach(card => {
    card.addEventListener('mouseenter', () => {
      const g = gameById(card.dataset.id); if (!g) return;
      rootEl.style.setProperty('--card-hover-color', g.palette.primary);
      if (!state.reduceMotion) setAmbient(themeSkinPalette() || g.palette, false);
    });
    card.addEventListener('mouseleave', () => { if (!state.reduceMotion) setAmbient(themeSkinPalette() || DEFAULT_PALETTE, false); });
  });
}
function afterLibraryRender() {
  bindLibraryHover();
  const search = $('#libSearch');
  if (search) search.addEventListener('input', () => {
    state.libQuery = search.value;
    const grid = $('#gameGrid'); if (grid) { grid.innerHTML = renderLibraryGridHTML(); bindLibraryHover(); }
  });
  const sort = $('#libSort');
  if (sort) sort.addEventListener('change', () => {
    state.libSort = sort.value;
    const grid = $('#gameGrid'); if (grid) { grid.innerHTML = renderLibraryGridHTML(); bindLibraryHover(); }
  });
  if (!(boot.games || []).length) return;
  if (!state.radar && !state.radarLoading) loadRadar();
}
async function loadRadar() {
  state.radarLoading = true;
  const grid = $('#radarGrid'); if (grid) grid.innerHTML = renderRadarHTML();
  try {
    const d = await api('/api/v2/discover?q=&sites=thunderstore');
    state.radar = d;
  } catch (e) { state.radar = { items: [], sources: [{ error: e.message }] }; }
  state.radarLoading = false;
  const g2 = $('#radarGrid'); if (g2 && state.nav === 'library') g2.innerHTML = renderRadarHTML();
}
function openGameFromCard(el) {
  const id = el && el.dataset.id;
  if (!el || !id) return;
  const token = (state.cardOpenToken = (state.cardOpenToken || 0) + 1);
  // 只允许本次点击触发的延迟跳转生效：如果用户马上切去别的模块或点了另一张卡，旧跳转必须作废，不能把页面又拽回旧游戏专题
  const go = () => { if (state.cardOpenToken !== token) return; if (state.nav !== 'library') { cleanupSharedTile(); return; } navigate(hashFor('topic', id, 'overview')); };
  if (state.nav === 'library') { const vv = $('#view'); if (vv) state.libScroll = vv.scrollTop; state.pendingLibScroll = null; }
  if (el.dataset.opening === '1' || state.reduceMotion || !state.bootReady) { go(); return; }
  el.dataset.opening = '1';
  // 共享封面转场：点击瞬间起飞，详情数据加载期间不切走游戏库，页面不闪 loading
  try {
    cleanupSharedTile();
    const front = el.querySelector('.front') || el;
    const img = el.querySelector('.front img');
    const rect = front.getBoundingClientRect();
    if (rect.width > 20 && rect.height > 20 && rect.bottom > 0 && rect.top < innerHeight) {
      const fly = document.createElement('div');
      fly.className = 'shared-cover-fly lift';
      fly.style.left = rect.left + 'px'; fly.style.top = rect.top + 'px';
      fly.style.width = rect.width + 'px'; fly.style.height = rect.height + 'px';
      fly.style.transformOrigin = '0 0';
      fly.style.borderRadius = getComputedStyle(front).borderRadius || '16px';
      if (img && img.currentSrc || img && img.src) {
        const im = document.createElement('img'); im.src = img.currentSrc || img.src; im.alt = '';
        fly.appendChild(im);
      } else {
        const color = (getComputedStyle(el).getPropertyValue('--card-color') || '#243044').trim();
        fly.style.background = `linear-gradient(150deg, ${color}, #10141d)`;
        const titleEl = el.querySelector('.g-title');
        fly.innerHTML = `<span>${esc((titleEl && titleEl.textContent || '').trim().slice(0, 4))}</span>`;
      }
      document.body.appendChild(fly);
      state.sharedTile = { fly, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height }, id };
      setTimeout(() => { if (state.sharedTile && state.sharedTile.fly === fly && !fly.classList.contains('go')) cleanupSharedTile(); }, 2200);
    }
  } catch {}
  requestAnimationFrame(go);
}
function runSharedCoverTransition(id) {
  const sh = state.sharedTile;
  if (!sh || sh.id !== id) return Promise.resolve();
  state.sharedTile = null;
  const fly = sh.fly;
  const wrap = document.querySelector('.topic-cover-wrap');
  const destEl = wrap ? (wrap.querySelector('.topic-cover, .topic-cover-fallback') || wrap) : null;
  if (!fly || !destEl || !document.body.contains(fly)) { try { if (fly) fly.remove(); } catch {} return Promise.resolve(); }
  const dest = destEl.getBoundingClientRect();
  if (!dest.width || !dest.height) { try { fly.remove(); } catch {} return Promise.resolve(); }
  const sx = sh.rect.width ? dest.width / sh.rect.width : 1;
  const sy = sh.rect.height ? dest.height / sh.rect.height : 1;
  const dx = dest.left - sh.rect.left, dy = dest.top - sh.rect.top;
  const finalRadius = getComputedStyle(destEl).borderRadius || '20px';
  let done = false; let resolveDone;
  const flightDone = new Promise(r => { resolveDone = r; });
  const restoreDest = () => { try { destEl.style.opacity = ''; } catch {} };
  const finish = () => {
    if (done) return; done = true;
    restoreDest();
    try { fly.remove(); } catch {}
    if (resolveDone) resolveDone();
  };
  // 目标封面在飞行期间暂时隐藏，落点精确对齐后立即显示；任何情况下 finish 都会恢复显示
  destEl.style.opacity = '0';
  fly._restore = restoreDest;
  fly.style.transformOrigin = '0 0';
  fly.style.transform = 'translate(0px, 0px) scale(1, 1)';
  void fly.offsetWidth;
  try {
    fly.classList.add('go');
    fly.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    fly.style.borderRadius = finalRadius;
  } catch {}
  fly.addEventListener('transitionend', ev => { if (ev.target === fly && ev.propertyName === 'transform') finish(); });
  setTimeout(finish, 440);
  return flightDone;
}
function backToLibraryFromTopic() {
  if (state.nav !== 'topic') { navigate('#/library'); return; }
  cleanupSharedTile();
  try {
    const cover = document.querySelector('.topic-cover');
    if (cover && !state.reduceMotion) {
      const r = cover.getBoundingClientRect();
      if (r.width > 20 && r.height > 20 && r.bottom > 0 && r.top < innerHeight) {
        const fly = document.createElement('div');
        fly.className = 'shared-cover-fly back';
        fly.style.left = r.left + 'px'; fly.style.top = r.top + 'px';
        fly.style.width = r.width + 'px'; fly.style.height = r.height + 'px';
        fly.style.transformOrigin = '0 0';
        fly.style.borderRadius = getComputedStyle(cover).borderRadius || '24px';
        const img = cover.querySelector('img') || (cover.tagName === 'IMG' ? cover : null);
        if (img && (img.currentSrc || img.src)) { const im = document.createElement('img'); im.src = img.currentSrc || img.src; im.alt = ''; fly.appendChild(im); }
        document.body.appendChild(fly);
        const sh = { fly, rect: { left: r.left, top: r.top, width: r.width, height: r.height }, id: state.gameId };
        state.backFly = sh;
        setTimeout(() => { if (state.backFly === sh && !fly.classList.contains('go')) cleanupBackFly(); }, 2200);
      }
    }
  } catch {}
  state.pendingLibScroll = state.libScroll || 0;
  state.skipVT = true;
  navigate('#/library');
}
function runBackCoverTransition() {
  const sh = state.backFly;
  if (!sh) return;
  state.backFly = null;
  const fly = sh.fly;
  if (!fly || !document.body.contains(fly)) { try { if (fly) fly.remove(); } catch {} return; }
  const card = [...document.querySelectorAll('#gameGrid .game-card')].find(c => c.dataset.id === sh.id);
  const front = card && (card.querySelector('.front') || card);
  if (!front) { try { fly.remove(); } catch {} return; }
  const dest = front.getBoundingClientRect();
  if (!dest.width || !dest.height || dest.bottom < 0 || dest.top > innerHeight) { try { fly.remove(); } catch {} return; }
  const sx = sh.rect.width ? dest.width / sh.rect.width : 1;
  const sy = sh.rect.height ? dest.height / sh.rect.height : 1;
  const dx = dest.left - sh.rect.left, dy = dest.top - sh.rect.top;
  const finalRadius = getComputedStyle(front).borderRadius || '16px';
  let done = false;
  fly.style.transformOrigin = '0 0';
  fly.style.transform = 'translate(0px, 0px) scale(1, 1)';
  try { fly._restore = () => { try { front.style.opacity = ''; } catch {} }; front.style.opacity = '0'; } catch {}
  const restore = () => { try { front.style.opacity = ''; } catch {} };
  const end = () => { if (done) return; done = true; restore(); try { fly.remove(); } catch {} };
  void fly.offsetWidth;
  try {
    fly.classList.add('go');
    fly.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    fly.style.borderRadius = finalRadius;
  } catch {}
  fly.addEventListener('transitionend', ev => { if (ev.target === fly && ev.propertyName === 'transform') end(); });
  setTimeout(end, 440);
}

function applyTopicTabInPlace(tab, opts) {
  opts = opts || {};
  if (!state.topic || !state.topic.game) return;
  const g = state.topic.game;
  let t = tab || 'overview';
  if (t === 'launchers' && g.id !== 'gta6') t = 'overview';
  state.tab = t;
  if (!opts.fromPop) { try { history.pushState(null, '', hashFor('topic', g.id, t)); } catch {} }
  const tabsEl = document.querySelector('.topic-tabs');
  if (tabsEl) {
    tabsEl.querySelectorAll('.tab-btn[data-tab]').forEach(b => {
      const on = b.dataset.tab === t;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  const panel = $('#topicPanel');
  if (panel) {
    const T = state.topic;
    panel.innerHTML = renderTopicPanel(t, g, T.profile, T.mods || { mods: [], counts: {} }, T.prereqs || { items: [] }, T.saves || { backups: [], saveDirs: [] }, T.launcher);
    if (!state.reduceMotion) { panel.classList.remove('panel-in'); void panel.offsetWidth; panel.classList.add('panel-in'); }
  }
  if (t === 'launchers' && g.id === 'gta6' && !state.topic.launcher) loadLauncherReport(false);
  if (t === 'progress') loadGameProgress(g.id);
}

/* ============================== 游戏专题 ============================== */
function renderTopicSkeletonHTML(id) {
  const g = (boot.games || []).find(x => x.id === id) || {};
  const short = g.short || g.name || '游戏';
  const cover = `<div class="topic-cover-fallback"><i>✦</i><b>${esc(short)}</b></div>`;
  return `<div class="page topic-skeleton">
    <div class="topic-layout">
      <aside class="topic-rail">
        <div class="topic-cover-wrap">${cover}</div>
        <div class="skeleton-card" style="height:46px;border-radius:99px;margin-top:16px"></div>
        <div class="skeleton-card" style="height:42px"></div>
        <div class="skeleton-card" style="height:72px"></div>
      </aside>
      <section class="topic-main">
        <button class="topic-back" data-action="back-library">${ic('back', 16)} 返回游戏库</button>
        <div class="skeleton-card" style="height:16px;width:32%;margin-top:16px"></div>
        <div class="skeleton-card" style="height:44px;width:62%;margin-top:14px"></div>
        <div class="skeleton-card" style="height:16px;width:44%;margin-top:14px"></div>
        <div class="skeleton-card" style="height:52px;width:82%;margin-top:26px"></div>
        <div class="skeleton-card" style="height:220px;margin-top:26px"></div>
      </section>
    </div>
  </div>`;
}
async function renderTopic() {
  const id = state.gameId;
  const seq = state.renderSeq;
  const stale = () => state.nav !== 'topic' || state.gameId !== id || state.renderSeq !== seq;
  const view = $('#view');
  if (!id) { navigate('#/library'); return; }
  const sh = state.sharedTile && state.sharedTile.id === id ? state.sharedTile : null;
  let flight = null;
  if (sh) {
    // 点卡片立即切到专题骨架并在目标位置起飞，数据回来前不再停留在游戏库原地不动
    view.innerHTML = renderTopicSkeletonHTML(id);
    const pg = view.querySelector('.page'); if (pg) pg.classList.add('shared-enter');
    view.scrollTop = 0;
    flight = runSharedCoverTransition(id);
  } else {
    view.innerHTML = `<div class="page"><div class="empty" style="margin-top:80px"><span class="spinner"></span><b style="margin-top:14px">正在进入专题页…</b></div></div>`;
  }
  let resp;
  try { resp = await api('/api/v2/games/' + encodeURIComponent(id)); }
  catch (e) {
    if (stale()) return;
    cleanupSharedTile(); view.innerHTML = `<div class="page"><div class="empty" style="margin-top:80px"><b>没找到这款游戏</b>${esc(e.message)}<div style="margin-top:16px"><button class="btn" data-action="back-library">返回游戏库</button></div></div></div>`; return;
  }
  const game = resp.game; const profile = resp.profile || null;
  if (stale()) return;
  state.topic = { game, profile, prereqs: null, mods: null, saves: null, launcher: null, progress: null };
  if (!sh) setAmbient(themeSkinPalette() || game.palette);
  const jobs = [
    api('/api/v2/games/' + encodeURIComponent(id) + '/prereqs').catch(e => ({ items: [], error: e.message })),
    api('/api/v2/games/' + encodeURIComponent(id) + '/mods').catch(e => ({ mods: [], counts: {}, error: e.message })),
    api('/api/v2/games/' + encodeURIComponent(id) + '/saves').catch(e => ({ backups: [], saveDirs: [], error: e.message })),
  ];
  const results = await Promise.all(jobs);
  if (stale()) return;
  state.topic.prereqs = results[0]; state.topic.mods = results[1]; state.topic.saves = results[2];
  // 共享封面还在飞时先不替换骨架，避免目标封面被换掉造成跳变
  if (flight) { try { await flight; } catch {} }
  if (stale()) return;
  setAmbient(themeSkinPalette() || game.palette);
  view.innerHTML = renderTopicHTML();
  const pg2 = view.querySelector('.page'); if (pg2) { pg2.classList.add('topic-reveal'); if (sh) pg2.classList.add('shared-enter'); }
  const tp = $('#topicPanel'); if (tp && !state.reduceMotion) tp.classList.add('panel-in');
  view.scrollTop = 0;
  if (state.tab === 'launchers' && id === 'gta6') loadLauncherReport(false);
  if (state.tab === 'progress') loadGameProgress(id);
}
function repoSummary(g, profile, modsData) {
  const p = profile && profile.adapter ? profile.adapter : null;
  return {
    modDirs: (p && p.modDirs) ? p.modDirs : (g.adapter && g.adapter.modDirs) || [],
    saveDirs: (p && p.saveDirs) ? p.saveDirs : (g.saveDirs || []),
    exePath: (p && p.exePath) || g.exePath || '',
    launchPath: (p && p.launchPath) || g.launchPath || '',
    gameDir: g.gameDir || '', loaderDir: g.loaderDir || '',
  };
}
function preSummary(pre) {
  const items = (pre && pre.items) || [];
  if (pre && pre.summary) return pre.summary;
  const counted = items.filter(i => i.group === 'dependency' && i.required !== 'blocked' && (i.required === 'required' || i.required === 'conditional'));
  return {
    checkedTotal: counted.length, checkedOk: counted.filter(i => i.ok).length,
    requiredMissing: counted.filter(i => i.required === 'required' && !i.ok).length,
    hasBlocked: items.some(i => i.required === 'blocked' || i.status === 'blocked'),
  };
}
function prePillClass(i) {
  const p = i.pill || '';
  if (i.status === 'blocked') return 'err';
  if (p === '缺少' || p === '未找到' || p === '未设置') return 'err';
  if (p === '按需安装' || p === '可选' || p === '可选已装' || p === '待创建') return 'warn';
  if (i.ok) return 'ok';
  return '';
}
function preReqLabel(i) { return i.requiredLabel || ({ required: '必需', conditional: '按 Mod 类型', optional: '可选', none: '无需', blocked: '不支持' }[i.required] || ''); }
function preTone(i) {
  if (i.tone) return i.tone;
  if (i.status === 'blocked') return 'fail';
  if (i.ok) return 'ok';
  if (i.required === 'required') return 'fail';
  if (i.required === 'conditional') return 'warn';
  return 'info';
}
function preFixBtn(i, g) {
  const f = i.fix; if (!f) return '';
  if (i.ok && i.group !== 'note') return '';
  if (f.url) return `<button class="btn small" data-action="open-link" data-url="${escAttr(f.url)}" data-game="${escAttr(g.id)}">${esc(f.label || '打开来源')}</button>`;
  if (f.type === 'settings' || f.type === 'calibrate' || f.type === 'go-tab') return `<button class="btn small ghost" data-action="go-tab" data-tab="adapter">${esc(f.label || '去路径与适配')}</button>`;
  return '';
}
function renderTopicHTML() {
  const T = state.topic; if (!T) return '';
  const g = T.game, profile = T.profile;
  const modsData = T.mods || { mods: [], counts: {} };
  const pre = T.prereqs || { items: [] };
  const mods = modsData.mods || [];
  const counts = modsData.counts || { total: mods.length, enabled: mods.filter(m => m.enabled).length };
  const preSum = preSummary(pre);
  const preOk = preSum.checkedOk || 0;
  const preTotal = preSum.checkedTotal || 0;
  const calStatus = g.calibrated ? (g.calibrationStatus || (profile && profile.status) || 'ready') : 'none';
  const conf = profile ? profile.confidence : (g.confidence || 0);
  const calLabel = calStatus === 'ready' ? '已精校' : calStatus === 'partial' ? '部分精校' : calStatus === 'needs_input' ? '待确认' : '尚未精校';
  const calDesc = calStatus === 'ready' ? `置信度 ${conf}%` : calStatus === 'none' ? '管理 Mod 前需精校' : `置信度 ${conf}% · 待确认`;
  // 按使用顺序分组：准备（总览/路径与适配/前置）→ 使用（Mod/启动器/攻略）→ 记录（进度/存档）
  const tabGroupPrepare = [['overview', '游戏总览'], ['adapter', '路径与适配'], ['prereqs', '前置环境']];
  const tabGroupUse = [['mods', 'Mod 管理']];
  if (g.id === 'gta6') tabGroupUse.push(['launchers', '启动器排行']);
  tabGroupUse.push(['guides', '攻略玩法']);
  const tabGroupRecord = [['progress', '进度与成就'], ['saves', '存档备份']];
  const tabs = [...tabGroupPrepare, ...tabGroupUse, ...tabGroupRecord];
  const activeTab = tabs.some(t => t[0] === state.tab) ? state.tab : 'overview';
  const cover = coverImgTag(g, 'topic-cover', true);
  const favGame = g.favorite || ((boot.gamePrefs && boot.gamePrefs.favorites) || []).includes(g.id);
  const coverCredit = (boot.coverCredits || {})[g.id] || null;
  const panel = renderTopicPanel(activeTab, g, profile, modsData, pre, T.saves || { backups: [], saveDirs: [] }, T.launcher);
  return `<div class="page topic-skeleton">
    <div class="topic-layout">
      <aside class="topic-rail">
        <div class="topic-cover-wrap">${cover}</div>
        <div class="topic-cover-tools">
          <button class="btn ghost small" data-action="cover-edit" data-id="${escAttr(g.id)}">${ic('palette', 13)} 调整封面</button>
          <button class="btn ghost small" data-action="cover-source" data-id="${escAttr(g.id)}">${ic('info', 13)} 来源</button>
        </div>
        ${renderLaunchControlHTML(g)}
        <div class="topic-rail-actions">
          <button class="btn soft" data-action="go-tab" data-tab="mods">${ic('cube', 15)} 管理 Mod</button>
          <button class="btn" data-action="calibrate" data-id="${escAttr(g.id)}">${ic('shield', 15)} ${calStatus === 'none' ? '按需精校' : '重新精校'}</button>
          <button class="btn ghost small" data-action="xi-game-uninstall" data-id="${escAttr(g.id)}" data-name="${escAttr(g.short || g.name)}" title="卸载本机游戏（优先调用 Steam 或系统官方卸载程序）">${ic('trash', 14)} 卸载游戏</button>
          <button class="btn ghost small" data-action="xi-game-remove" data-id="${escAttr(g.id)}" data-name="${escAttr(g.short || g.name)}" data-builtin="${g.builtin ? '1' : '0'}" title="从游戏库中移除该游戏（不删除本机游戏文件与存档）">${ic('trash', 14)} 从库中移除</button>
        </div>
        <div class="topic-rail-card">
          <b>${calStatus === 'ready' ? ic('check', 14) : ic('shield', 14)} ${calLabel}</b>
          <div>${esc(calDesc)}</div>
        </div>
        <div class="topic-rail-card">
          <b>${ic('folder', 14)} 当前安装位置</b>
          <div class="ellipsis" title="${escAttr(g.gameDir || '')}">${esc(g.gameDir || '尚未定位游戏目录')}</div>
          <div class="faint" style="margin-top:5px">${counts.total || 0} 个 Mod 入口 · ${g.launchable ? '可启动' : '未找到启动文件'}</div>
        </div>
        ${playtimeCardHTML(g)}
      </aside>
      <section class="topic-main">
        <button class="topic-back" data-action="back-library">${ic('back', 16)} 返回游戏库</button>
        <div class="topic-kicker">GAME TOPIC · ${esc((g.genres || [])[0] || '游戏专题')}</div>
        <h1 class="topic-title">${esc(g.name)}</h1>
        <p class="topic-tagline">${esc(g.tagline || '')}</p>
        <div class="topic-tags">
          ${(g.genres || []).map(x => `<span>${esc(x)}</span>`).join('')}
          ${g.year ? `<span>${esc(g.year)}</span>` : ''}
          <span>${g.source === 'preset' || g.builtin ? '内置预设' : g.source === 'remote' ? '联网目录' : '自定义游戏'}</span>
          ${g.deep ? '<span>深度适配</span>' : ''}
          <button class="chip topic-fav-chip ${favGame ? 'on' : ''}" data-action="game-fav" data-id="${escAttr(g.id)}">${favGame ? '♥ 已收藏' : '♡ 收藏游戏'}</button>
        </div>
        ${coverCredit ? `<div class="topic-credit">封面：${esc(coverCredit.source)}</div>` : ''}
        <div class="topic-stats">
          <div class="topic-stat"><b>${counts.total || 0}</b><span>Mod 入口</span></div>
          <div class="topic-stat"><b>${counts.enabled || 0}</b><span>已启用</span></div>
          <div class="topic-stat"><b>${preSum.hasBlocked ? '—' : preTotal ? preOk : '—'}${preSum.hasBlocked || !preTotal ? '' : `<span class="faint" style="font-size:15px;font-weight:500"> / ${preTotal}</span>`}</b><span>${preSum.hasBlocked ? '不支持 Mod' : preTotal ? '前置项就绪' : '无统一前置'}</span></div>
          <div class="topic-stat"><b>${conf ? conf + '%' : '—'}</b><span>精校置信度</span></div>
        </div>
        <div class="topic-tabs" role="tablist" aria-label="游戏专题导航：准备 → 使用 → 记录">${tabGroupPrepare.map(([k, l]) => `<button class="tab-btn ${activeTab === k ? 'on' : ''}" data-action="topic-tab" data-tab="${k}" role="tab" aria-selected="${activeTab === k}">${l}</button>`).join('')}<span class="tab-sep" title="准备" aria-hidden="true"></span>${tabGroupUse.map(([k, l]) => `<button class="tab-btn ${activeTab === k ? 'on' : ''}" data-action="topic-tab" data-tab="${k}" role="tab" aria-selected="${activeTab === k}">${l}</button>`).join('')}<span class="tab-sep" title="记录" aria-hidden="true"></span>${tabGroupRecord.map(([k, l]) => `<button class="tab-btn ${activeTab === k ? 'on' : ''}" data-action="topic-tab" data-tab="${k}" role="tab" aria-selected="${activeTab === k}">${l}</button>`).join('')}</div>
        <div class="tab-panel" id="topicPanel">${panel}</div>
      </section>
    </div>
  </div>`;
}
function renderTopicPanel(tab, g, profile, modsData, pre, saves, launcher) {
  if (tab === 'overview') return renderOverviewPanel(g, profile, modsData, pre);
  if (tab === 'guides') return renderGuidesPanel(g, profile);
  if (tab === 'mods') return renderModsPanel(g, profile, modsData);
  if (tab === 'prereqs') return renderPrereqsPanel(g, pre);
  if (tab === 'progress') return renderProgressPanel(g);
  if (tab === 'launchers') return renderLaunchersPanel(g, launcher);
  if (tab === 'saves') return renderSavesPanel(g, saves);
  if (tab === 'adapter') return renderAdapterPanel(g, profile);
  return '';
}
function calibBannerHTML(g, profile) {
  const status = profile ? profile.status : 'none';
  const isReady = status === 'ready';
  return `<div class="calib-banner">
    <span class="cb-icon">${ic(isReady ? 'shield' : 'info', 19)}</span>
    <div class="grow"><b>${isReady ? '已完成精校' : '尚未精校'}</b><small>${isReady ? `置信度 ${profile.confidence}% · ${profile.source === 'deep-preset' ? '深度预设' : '本机探测'}` : '管理 Mod 前需确认安装目录与启动文件。'}</small></div>
    ${isReady ? '' : `<button class="btn primary small" data-action="calibrate" data-id="${escAttr(g.id)}">${ic('shield', 14)} 开始按需精校</button>`}
  </div>`;
}
function renderOverviewPanel(g, profile, modsData, pre) {
  const mods = (modsData.mods || []).slice(0, 6);
  const items = (pre.items || []).filter(i => i.group !== 'location').slice(0, 5);
  const preSum = preSummary(pre);
  const preHead = preSum.hasBlocked ? '不支持 Mod' : preSum.checkedTotal ? `${preSum.checkedOk} / ${preSum.checkedTotal} 项正常` : '无统一前置';
  const counts = modsData.counts || {};
  return `${calibBannerHTML(g, profile)}
  <div class="overview-grid">
    <div>
      <div class="soft-block">
        <div class="section-head"><div><h3 class="section-title">本游戏 Mod</h3><p class="section-desc">${counts.total || 0} 个入口 · ${counts.enabled || 0} 个已启用</p></div><button class="btn ghost small" data-action="go-tab" data-tab="mods">管理全部 ${ic('arrowRight', 13)}</button></div>
        ${mods.length ? `<div class="mini-mod-list">${mods.map(m => `<div class="mini-mod"><span class="mm-icon">${ic('cube', 16)}</span><div class="grow"><div class="mm-name ellipsis">${esc(m.name)}</div><div class="mm-sub">${esc(m.category || 'Mod')}${m.version ? ' · v' + esc(m.version) : ''}</div></div><span class="pill ${m.enabled ? 'ok' : ''}">${m.enabled ? '已启用' : '已停用'}</span></div>`).join('')}</div>` : `<div class="empty" style="padding:28px 16px"><b>还没有 Mod</b>${g.calibrated ? '把 Mod 放入游戏目录后重新扫描。' : '先完成精校，再管理 Mod。'}</div>`}
      </div>
      <div class="soft-block">
        <div class="section-head"><div><h3 class="section-title">前置环境</h3><p class="section-desc">${preHead}</p></div><button class="btn ghost small" data-action="go-tab" data-tab="prereqs">查看全部 ${ic('arrowRight', 13)}</button></div>
        ${items.length ? `<div class="mini-mod-list">${items.map(i => { const tone = preTone(i); const icon = i.status === 'blocked' ? 'shield' : tone === 'ok' ? 'check' : tone === 'info' ? 'info' : 'warn'; return `<div class="mini-mod"><span class="mm-icon ${tone === 'ok' ? 'ok' : tone === 'fail' ? 'fail' : tone === 'warn' ? 'warn' : ''}">${ic(icon, 16)}</span><div class="grow"><div class="mm-name ellipsis">${esc(i.name || i.short || i.id)} <span class="pill req-pill req-${escAttr(i.required || 'none')}">${esc(preReqLabel(i))}</span></div><div class="mm-sub ellipsis">${esc(i.detail || i.description || '')}</div></div><span class="pill ${prePillClass(i)}">${esc(i.pill || (i.ok ? '正常' : '待处理'))}</span></div>`; }).join('')}</div>` : `<div class="empty" style="padding:24px 16px">暂无前置检测数据</div>`}
      </div>
    </div>
    <div>
      <div class="soft-block">
        <h3 class="section-title">路径与适配摘要</h3>
        <p class="section-desc" style="margin-bottom:14px">当前生效的目录与启动文件。</p>
        <div class="kv-list">
          <div class="kv"><b>游戏目录</b><span>${esc(g.gameDir || '未指定')}</span></div>
          <div class="kv"><b>启动文件</b><span>${esc((g.launchLabel ? g.launchLabel + ' · ' : '') + (g.launchPath || g.exePath || '未找到'))}</span></div>
          <div class="kv"><b>精校状态</b><span>${profile ? esc(profile.status === 'ready' ? '已精校' : profile.status === 'partial' ? '部分精校' : '待确认') + ' · 置信度 ' + profile.confidence + '%' : '尚未精校'}</span></div>
          <div class="kv"><b>Mod 目录</b><span>${((profile && profile.adapter && profile.adapter.modDirs) || g.modDirs || []).map(esc).join('<br>') || '未发现'}</span></div>
        </div>
        <div class="form-actions"><button class="btn small" data-action="go-tab" data-tab="adapter">修改路径与适配</button>${profile ? `<button class="btn small ghost" data-action="calibrate" data-id="${escAttr(g.id)}">重新精校</button>` : ''}</div>
      </div>
    </div>
  </div>`;
}
function renderGuidesPanel(g, profile) {
  const meta = g.gameMeta || {};
  const gd = meta.guide || null;
  if (!gd) return `<div class="empty"><b>这款游戏暂无攻略</b>可到「Mod 推荐」查看玩法 Mod。</div>`;
  const ms = meta.modSupport || g.modSupport || {};
  const online = meta.type === 'online';
  return `<div class="guide-wrap">
    <div class="guide-hero">
      <div class="guide-hero-main">
        <div class="guide-tags"><span class="pill accent">${esc(meta.typeLabel || '游戏攻略')}</span>${(meta.tags || []).map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>
        <p class="guide-overview">${esc(gd.overview || '')}</p>
        <div class="guide-modnote ${ms.level === 'none' ? 'off' : ''}">${ic(online ? 'info' : 'shield', 15)}<div><b>${esc(ms.label || 'Mod 支持情况')}</b><span>${esc(ms.note || '')}</span>${(ms.sources && ms.sources.length) ? `<small>来源：${ms.sources.map(esc).join(' · ')}</small>` : ''}</div>${ms.level !== 'none' ? `<button class="btn small ghost" data-action="open-rec-game" data-id="${escAttr(g.id)}">看 Mod ${ic('arrowRight', 12)}</button>` : ''}</div>
      </div>
      <div class="guide-quick">
        <h4>${ic('flag', 15)} 快速上手</h4>
        <ol>${(gd.quickStart || []).map((s, i) => `<li><b>${String(i + 1).padStart(2, '0')}</b><span>${esc(s)}</span></li>`).join('')}</ol>
      </div>
    </div>
    <div class="guide-sections">
      ${(gd.sections || []).map((sec, si) => `<div class="guide-section"><div class="guide-sec-head"><span class="guide-sec-idx">${String(si + 1).padStart(2, '0')}</span><h3>${esc(sec.title)}</h3></div><div class="guide-items">${(sec.items || []).map(it => `<div class="guide-item"><b>${esc(it.h)}</b><p>${esc(it.p)}</p></div>`).join('')}</div></div>`).join('')}
    </div>
    ${(gd.tips && gd.tips.length) ? `<div class="guide-tips"><div class="guide-sec-head"><span class="guide-sec-idx">${ic('star', 13)}</span><h3>老玩家提示</h3></div><div class="guide-tip-grid">${gd.tips.map(t => `<span class="guide-tip">${esc(t)}</span>`).join('')}</div></div>` : ''}
    <div class="guide-foot">${ic('info', 13)} 攻略内容可能随游戏版本变化，请以游戏内为准。</div>
  </div>`;
}
function renderProgressPanel(g) {
  const P = state.topic && state.topic.progress;
  if (!P) return `<div class="prog-loading"><span class="spinner"></span> 正在读取本机进度与 Steam 同步信息…</div>`;
  const ring = `<div class="prog-ring" style="--pct:${P.percent || 0}"><div><b>${P.percent || 0}<small>%</small></b><span>${esc((P.level && P.level.label) || '')}</span></div></div>`;
  const steam = P.steam;
  const sa = P.steamAchievements || {};
  const achHtml = sa.ok
    ? `<div class="ach-head"><div><b>Steam 已解锁 ${sa.unlocked} / ${sa.total} 项成就</b><span>${esc(sa.gameName || '')}</span></div><div class="ach-bar"><i style="width:${sa.percent || 0}%"></i></div><span class="pill ${sa.percent >= 50 ? 'ok' : ''}">${sa.percent || 0}%</span></div>
       <div class="ach-grid">${(sa.achievements || []).slice(0, 60).map(a => `<div class="ach-item ${a.achieved ? 'on' : ''}" title="${escAttr(a.apiname)}"><span class="ach-ico">${a.achieved ? '✓' : '🔒'}</span><div><b>${esc(a.apiname)}</b><small>${a.achieved && a.unlocktime ? new Date(a.unlocktime).toLocaleDateString('zh-CN') + ' 解锁' : '未解锁'}</small></div></div>`).join('')}</div>`
    : `<div class="ach-empty"><b>${sa.needsKey ? 'Steam 成就待接入' : '暂无可显示的 Steam 成就'}</b><span>${esc(sa.error || '')}</span><small>${sa.needsKey ? '在下方填写 Steam Web API Key 与 SteamID64 后读取。' : '以本机进度任务为准。'}</small></div>`;
  const ga = P.steamGlobalAchievements || {};
  const gachHtml = ga.ok
    ? `<div class="xi-ach-global"><div class="ach-head"><div><b>全球稀有度 · ${ga.total} 项成就</b><span>平均解锁率 ${ga.average}% · 最稀有：${esc((ga.rarest && ga.rarest.name) || '—')}（${ga.rarest ? ga.rarest.percent : '—'}%）</span></div><span class="pill">来自 Steam 公开全球统计</span></div><div class="rp-prereqs" style="margin-top:8px">${Object.entries(ga.tiers || {}).map(([k, v]) => { const t = ({ mythic: ['极稀有 ≤1%', '#ff5c8a'], legendary: ['稀有 ≤5%', '#ffb347'], epic: ['罕见 ≤15%', '#c58bff'], rare: ['少见 ≤30%', '#5fb3ff'], common: ['常见 >30%', '#8fd98f'] })[k] || [k, '#aaa']; return `<span class="xi-rarity" style="color:${t[1]}">${t[0]} · ${v}</span>`; }).join('')}</div><div class="ach-grid">${(ga.global || []).slice(0, 60).map(a => `<div class="ach-item" title="全球 ${a.percent}% 玩家解锁"><span class="xi-rarity" style="color:${escAttr(a.color || '#aaa')}">${esc(a.tierLabel || '')} ${a.percent}%</span><div style="min-width:0"><b class="ellipsis" style="max-width:190px;display:block">${esc(a.displayName || a.name)}</b><small>${esc(a.description || '全球解锁率 ' + a.percent + '%')}</small></div></div>`).join('')}</div></div>`
    : `<div class="xi-ach-global"><div class="ach-empty"><b>全球成就稀有度暂不可用</b><span>${esc(ga.error || 'Steam 全球统计接口暂时没有返回数据')}</span><small>数据来自 Steam 公开接口，稍后刷新重试。</small></div></div>`;
  return `<div class="prog-wrap">
    <div class="prog-hero">
      <div class="prog-hero-left">${ring}<div><div class="eyebrow">LOCAL PROGRESS · 本机就绪度</div><h3>${esc(g.short || g.name)} · ${esc((P.level && P.level.label) || '')}</h3><p>${P.done} / ${P.total} 项本机任务已完成${steam ? ` · Steam AppID ${esc(steam.appid)}` : ' · 未匹配到 Steam 清单'}${steam && steam.lastPlayed ? ` · 最近启动 ${timeAgo(steam.lastPlayed)}` : ''}</p></div></div>
      <button class="btn small ghost" data-action="refresh-topic">${ic('refresh', 14)} 刷新进度</button>
    </div>
    <div class="prog-tasks">${(P.tasks || []).map(t => `<div class="prog-task ${t.done ? 'done' : ''}"><span class="prog-task-ico">${t.done ? ic('check', 15) : ic('circle', 15)}</span><div class="grow"><b>${esc(t.label)}</b><small>${esc(t.desc || '')}</small></div><span class="pill ${t.done ? 'ok' : ''}">${t.done ? '已完成' : '待完成'}</span></div>`).join('')}</div>
    <div class="prog-grid">
      <div class="soft-block"><div class="section-head"><div><h3 class="section-title">Steam 成就进度与全球稀有度</h3><p class="section-desc">配置 Web API Key 后读取账号成就；全球解锁率来自 Steam 公开统计。</p></div></div>${achHtml}${gachHtml}</div>
      <div class="soft-block"><div class="section-head"><div><h3 class="section-title">Steam 同步</h3><p class="section-desc">${steam ? '来自本机 Steam 清单' : '未读取到本游戏的 Steam 清单'}</p></div></div>
        <div class="kv-list md-kv"><div class="kv"><b>Steam AppID</b><span>${steam ? esc(steam.appid) : '—'}</span></div><div class="kv"><b>Steam 名称</b><span>${steam ? esc(steam.name) : '—'}</span></div><div class="kv"><b>最近启动</b><span>${steam && steam.lastPlayed ? new Date(steam.lastPlayed).toLocaleString('zh-CN') : '—'}</span></div><div class="kv"><b>占用空间</b><span>${steam && steam.sizeOnDisk ? (steam.sizeOnDisk / 1073741824).toFixed(2) + ' GB' : '—'}</span></div><div class="kv"><b>Steam 目录</b><span>${steam ? esc(steam.gameDir || '—') : '—'}</span></div></div>
        <div class="steam-cfg"><label>SteamID64</label><input id="setSteamId" class="input" placeholder="7656119…" value="${escAttr(P._steamId || '')}"><label>Web API Key <small>（仅存本机）</small></label><input id="setSteamKey" class="input" type="password" placeholder="未配置，可留空" autocomplete="off"><div class="form-actions"><button class="btn small primary" data-action="steam-save-cfg">保存并刷新成就</button></div><div class="rp-note">Key 可在 steamcommunity.com/dev/apikey 免费申请。</div></div>
      </div>
    </div>
  </div>`;
}
async function loadGameProgress(id) {
  if (state.nav !== 'topic' || state.gameId !== id || !state.topic) return;
  try {
    const [prog, cfg] = await Promise.all([api('/api/v2/games/' + encodeURIComponent(id) + '/progress'), api('/api/v2/steam/config').catch(() => ({}))]);
    if (state.gameId !== id || !state.topic) return;
    __setProgress(prog, cfg);
  } catch (e) { if (state.gameId === id && state.topic) { state.topic.progress = { percent: 0, done: 0, total: 0, tasks: [], level: { label: '读取失败' }, steamAchievements: { ok: false, error: e.message } }; } }
  const panel = $('#topicPanel'); if (panel && state.tab === 'progress') panel.innerHTML = renderProgressPanel(state.topic.game);
}
function __setProgress(prog, cfg) {
  if (!state.topic) return;
  state.topic.progress = Object.assign({}, prog, { _steamId: (cfg && (cfg.steamId || ((cfg.accounts || [])[0] || {}).steamId64)) || (prog && prog.steam && prog.steam._steamId) || '' });
}
async function saveSteamConfig() {
  const sid = ($('#setSteamId') || {}).value || ''; const key = ($('#setSteamKey') || {}).value || '';
  try {
    await api('/api/v2/steam/config', { method: 'POST', body: { steamId: sid.trim(), apiKey: key.trim() } });
    toast('Steam 配置已保存', 'ok');
    await loadGameProgress(state.gameId);
    const panel = $('#topicPanel'); if (panel && state.tab === 'progress' && state.topic) panel.innerHTML = renderProgressPanel(state.topic.game);
  } catch (e) { toast('保存失败：' + e.message, 'err'); }
}
function xiModCardHTML(g, m, idx, locked) {
  const avTone = m.av ? escAttr(m.av.statusTone || avToneFor(m.av.status)) : '';
  const desc = m.summary || m.typeLabel || m.category || '本地 Mod，点击卡片查看详情与原站入口';
  return `<article class="xi-mod-card ${m.enabled ? '' : 'off'}" style="--i:${idx}" data-action="xi-mod-open" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" role="button" tabindex="0" aria-label="查看 ${escAttr(m.name)} 详情">
    <div class="xi-mod-card-top">
      <span class="xi-mod-ico">${ic('cube', 18)}</span>
      <span class="pill ${m.enabled ? 'ok' : ''}">${m.enabled ? '已启用' : '已停用'}</span>
      ${m.sourceUrl ? `<button class="xi-card-origin" data-action="open-url" data-url="${escAttr(m.sourceUrl)}" title="打开原站（${escAttr(m.sourceName || m.sourceUrl)}）" aria-label="打开 ${escAttr(m.name)} 原站">${ic('external', 13)}</button>` : ''}
      <button class="switch ${m.enabled ? 'on' : ''} ${locked ? 'busy' : ''}" data-action="${locked ? 'need-calibrate' : 'toggle-mod'}" data-id="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" data-enabled="${m.enabled ? '0' : '1'}" role="switch" aria-checked="${m.enabled ? 'true' : 'false'}" aria-label="切换 ${escAttr(m.name)}"></button>
    </div>
    <h4 title="${escAttr(m.originalName || m.name)}">${esc(m.name)}${m.version ? ` <span class="pill">${/^v/i.test(m.version) ? '' : 'v'}${esc(m.version)}</span>` : ''}</h4>
    <div class="xi-mod-cat">${esc(m.category || m.typeLabel || 'Mod')}${m.author ? ' · ' + esc(m.author) : ''}</div>
    <p class="xi-mod-desc">${esc(desc)}</p>
    <div class="xi-mod-card-foot">
      ${m.av ? `<button class="pill av-pill ${avTone}" data-action="xi-av-result" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" title="点击查看上次查毒报告">${ic('shield', 11)} ${esc(m.av.statusLabel)}</button>` : `<span class="pill av-pill none">未查毒</span>`}
      <button class="btn small ghost av-btn" data-action="xi-av-scan" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" data-name="${escAttr(m.name)}" title="检测该 Mod">${ic('shield', 12)} ${m.av ? '重查' : '查毒'}</button>
      <span class="xi-card-hint">详情 / 原站 →</span>
    </div>
  </article>`;
}
function renderModsPanel(g, profile, modsData) {
  const mods = modsData.mods || [];
  const counts = modsData.counts || { total: mods.length, enabled: mods.filter(m => m.enabled).length };
  const locked = !g.calibrated && g.id !== 'gta6';
  const modalDirs = (profile && profile.adapter && profile.adapter.modDirs) || g.modDirs || [];
  const existingDir = (g.modDirsExisting && g.modDirsExisting[0]) || g.gameDir || '';
  const openDirLabel = (g.modDirsExisting && g.modDirsExisting.length) ? '打开 Mod 目录' : '打开游戏目录';
  const diag = modsData.diagnostics || g.diagnostics || null;
  const scan = state.topic && state.topic.lastScan;
  const scannedDirs = (g.modDirsExisting || []).join('、');
  const currentGameDir = (diag && diag.dir) || g.gameDir || '';
  const missingExe = !!(currentGameDir && !g.exePath && !locked);
  const entryPreview = diag && Array.isArray(diag.entries) ? diag.entries.slice(0, 10).map(e => e.name + (e.isDir ? '/' : '')).join('、') : '';
  const scanNote = scan ? ` · 上次扫描 ${esc(new Date(scan.at).toLocaleTimeString('zh-CN', { hour12: false }))}，发现 ${scan.total} 个` : '';
  const modView = state.modView === 'list' ? 'list' : 'card';
  const rows = mods.map((m, idx) => `<div class="list-row" style="--i:${idx}" data-action="xi-mod-open" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" role="button" tabindex="0">
    <span class="row-icon">${ic('cube', 17)}</span>
    <div class="row-main"><div class="row-title" title="${escAttr(m.originalName || m.name)}">${esc(m.name)} ${m.version ? `<span class="pill">${/^v/i.test(m.version) ? '' : 'v'}${esc(m.version)}</span>` : ''}</div><div class="row-sub">${esc(m.summary || m.category || '')}</div></div>
    <div class="row-side av-row-side">${m.av ? `<button class="pill av-pill ${escAttr(m.av.statusTone || avToneFor(m.av.status))}" data-action="xi-av-result" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" title="点击查看上次查毒报告">${ic('shield', 12)} ${esc(m.av.statusLabel)}</button>` : `<span class="pill av-pill none">未查毒</span>`}
      <button class="btn small ghost av-btn" data-action="xi-av-scan" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" data-name="${escAttr(m.name)}" title="检测该 Mod">${ic('shield', 13)} ${m.av ? '重查' : '查毒'}</button>
      <span class="pill ${m.enabled ? 'ok' : ''}">${m.enabled ? '已启用' : '已停用'}</span>
      <button class="switch ${m.enabled ? 'on' : ''} ${locked ? 'busy' : ''}" data-action="${locked ? 'need-calibrate' : 'toggle-mod'}" data-id="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" data-enabled="${m.enabled ? '0' : '1'}" role="switch" aria-checked="${m.enabled ? 'true' : 'false'}" aria-label="切换 ${escAttr(m.name)}"></button>
    </div></div>`).join('');
  const cards = mods.map((m, idx) => xiModCardHTML(g, m, idx, locked)).join('');
  const viewToggle = `<div class="xi-view-toggle" role="group" aria-label="切换 Mod 视图">
    <button class="xi-view-btn ${modView === 'card' ? 'on' : ''}" data-action="mod-view-set" data-view="card" aria-pressed="${modView === 'card'}" title="卡片视图：大卡片展示，点击查看详情或原站"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>卡片</button>
    <button class="xi-view-btn ${modView === 'list' ? 'on' : ''}" data-action="mod-view-set" data-view="list" aria-pressed="${modView === 'list'}" title="列表视图：紧凑列表，点击查看详情"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>列表</button>
  </div>`;
  const bodyHTML = modView === 'card'
    ? `<div class="xi-mod-grid" id="xiModGrid">${cards || `<div class="xi-mod-empty">没有扫描到 Mod 入口。${scannedDirs ? `已扫描目录：${esc(scannedDirs)}。` : ''}</div>`}</div>`
    : `<div class="list-rows xi-mod-list" id="xiModList">${rows || `<div class="empty-row">没有扫描到 Mod 入口。<br>${scannedDirs ? `已扫描目录：${esc(scannedDirs)}。把 Mod 放进去后点「重新扫描」。` : `没有找到 mods / plugins / scripts 目录${currentGameDir ? `（已检查游戏目录：${esc(currentGameDir)}）` : ''}。${g.id === 'gta6' ? '先到「路径与适配」确认游戏目录，并安装 VODKA 或 VISE 加载器。' : '先确认游戏目录后再重新扫描。'}`}</div>`}</div>`;
  return `${locked ? calibBannerHTML(g, profile) : ''}
  <div class="section-head">
    <div><h3 class="section-title">Mod 管理</h3><p class="section-desc">${counts.total || 0} 个入口 · 已启用 ${counts.enabled || 0} · 已停用 ${(counts.disabled != null ? counts.disabled : Math.max(0, (counts.total || 0) - (counts.enabled || 0)))}${locked ? ' · 精校后解锁启停与写入' : ''}${scanNote}</p></div>
    <div class="xi-mod-toolbar">
      ${viewToggle}
      ${existingDir ? `<button class="btn small" data-action="open-dir" data-dir="${escAttr(existingDir)}" title="${escAttr(existingDir)}">${ic('folder', 14)} ${openDirLabel}</button>` : ''}
      <button class="btn small ghost" data-action="xi-life-open" data-id="${escAttr(g.id)}" title="查看安装记录、可更新版本与回滚快照">${ic('shield', 14)} 更新与回滚</button>
      <button class="btn small ghost" data-action="xi-col-open" title="管理 Mod 集合、加载顺序与分享码">${ic('cube', 14)} 集合与顺序</button>
      <button class="btn small ghost" data-action="refresh-topic">${ic('refresh', 14)} 重新扫描</button>
    </div>
  </div>
  ${missingExe ? `<div class="calib-banner" style="margin-bottom:14px"><span class="cb-icon">${ic('warn', 18)}</span><div class="grow"><b>没有在 ${esc(currentGameDir)} 里找到游戏启动文件</b><small>当前目录${diag ? `共 ${diag.entryCount} 项` : ''}：${entryPreview ? esc(entryPreview) : '空目录'}${diag && diag.entryCount > 10 ? ' 等' : ''}。游戏目录要选到包含 GTA6.exe 或 game_scarlett_master.exe 的那一层；保存路径后会自动重新识别。</small></div><button class="btn small soft" data-action="go-tab" data-tab="adapter">去路径与适配</button>${currentGameDir ? `<button class="btn small ghost" data-action="open-dir" data-dir="${escAttr(currentGameDir)}">打开当前目录</button>` : ''}</div>` : ''}
  ${locked ? '' : avBarHTML(g, mods, modsData.antivirus)}
  ${locked ? '' : bodyHTML}
  ${locked ? `<div class="empty" style="margin-top:16px"><b>完成精校后显示 Mod 列表</b>${mods.length ? `已找到 ${mods.length} 个候选入口。` : '完成精校后会扫描 Mod 目录。'}</div>` : ''}`;
}
/* ------------------------- Mod 卡片详情 / 原站入口 ------------------------- */
function xiModDetailHTML(g, m) {
  const avTone = m.av ? escAttr(m.av.statusTone || avToneFor(m.av.status)) : '';
  const features = Array.isArray(m.features) ? m.features.filter(Boolean).slice(0, 8) : [];
  const usage = Array.isArray(m.usage) ? m.usage.filter(Boolean).slice(0, 6) : [];
  const paths = Array.isArray(m.paths) && m.paths.length ? m.paths : (m.abs ? [m.abs] : []);
  const src = String(m.sourceUrl || '').trim();
  const srcName = m.sourceName || (src ? (() => { try { return new URL(src).hostname.replace(/^www\./, ''); } catch { return '原站'; } })() : '');
  return `<div class="xi-mod-detail">
    <div class="xi-mod-detail-hero">
      <span class="xi-mod-ico">${ic('cube', 22)}</span>
      <div class="grow">
        <h3 title="${escAttr(m.originalName || m.name)}">${esc(m.name)}${m.version ? ` <span class="pill">${/^v/i.test(m.version) ? '' : 'v'}${esc(m.version)}</span>` : ''}</h3>
        <div class="meta">
          <span class="pill ${m.enabled ? 'ok' : ''}">${m.enabled ? '已启用' : '已停用'}</span>
          ${m.category ? `<span class="pill">${esc(m.category)}</span>` : ''}
          ${m.typeLabel ? `<span class="pill">${esc(m.typeLabel)}</span>` : ''}
          ${m.author ? `<span class="pill">${esc(m.author)}</span>` : ''}
          ${m.av ? `<button class="pill av-pill ${avTone}" data-action="xi-av-result" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" title="查看查毒报告">${ic('shield', 11)} ${esc(m.av.statusLabel)}</button>` : `<span class="pill av-pill none">未查毒</span>`}
        </div>
      </div>
    </div>
    <div class="xi-mod-detail-sec"><b>简介</b><p>${esc(m.summary || '本地扫描到的 Mod 入口。暂无更多说明，可点击下方查看原站或在 Mod 浏览中搜索同款。')}</p></div>
    ${features.length ? `<div class="xi-mod-detail-sec"><b>功能特性</b><div class="xi-mod-detail-tags">${features.map(f => `<span class="pill">${esc(f)}</span>`).join('')}</div></div>` : ''}
    ${usage.length ? `<div class="xi-mod-detail-sec"><b>使用提示</b><p>${usage.map(esc).join('<br>')}</p></div>` : ''}
    ${paths.length ? `<div class="xi-mod-detail-sec"><b>安装位置</b><div class="xi-mod-detail-paths">${paths.map(p => `<span>${esc(p)}</span>`).join('')}</div></div>` : ''}
    <div class="xi-mod-detail-sec"><b>原站与详情</b>
      <div class="xi-mod-detail-actions">
        ${src ? `<button class="btn small primary" data-action="open-url" data-url="${escAttr(src)}">${ic('external', 14)} 打开原站${srcName ? ' · ' + esc(srcName) : ''}</button><button class="btn small" data-action="copy-link" data-url="${escAttr(src)}">复制原站链接</button>` : `<span class="faint" style="font-size:12px;margin-right:4px">该入口是本地扫描的，没有记录原站地址。</span>`}
        <button class="btn small soft" data-action="xi-mod-find-online" data-q="${escAttr(m.name)}">${ic('search', 13)} 在 Mod 浏览中查找原站</button>
        <button class="btn small ghost" data-action="xi-av-scan" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" data-name="${escAttr(m.name)}">${ic('shield', 13)} ${m.av ? '重新查毒' : '查毒检测'}</button>
      </div>
    </div>
    <div class="modal-foot">
      <button class="btn ghost" data-action="close-modal">关闭</button>
      <button class="btn ${m.enabled ? '' : 'primary'}" data-action="xi-mod-detail-toggle" data-game="${escAttr(g.id)}" data-mod="${escAttr(m.id)}" data-enabled="${m.enabled ? '0' : '1'}">${m.enabled ? '停用此 Mod' : '启用此 Mod'}</button>
    </div>
  </div>`;
}
function xiOpenModDetail(gameId, modId) {
  const T = state.topic || {};
  const g = T.game || gameById(gameId);
  const list = (T.mods && T.mods.mods) || [];
  const m = list.find(x => String(x.id) === String(modId));
  if (!g || !m) { toast('没有找到这个 Mod，可能已被移除或重新扫描', 'warn'); return; }
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">MOD DETAIL · ${esc(g.short || g.name || '')}</div><h3 class="modal-title">Mod 详情</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body">${xiModDetailHTML(g, m)}</div>`, { wide: true });
}
/* ------------------------- 2.3.6 库内 Mod 查毒检测 ------------------------- */
function avToneFor(status) { return status === 'threat' ? 'err' : status === 'suspicious' ? 'warn' : status === 'clean' ? 'ok' : status === 'partial' ? 'info' : ''; }
function avStatusText(status) {
  return { threat: '发现威胁', suspicious: '可疑特征', clean: '未发现威胁', partial: '部分检测', no_engine: '仅静态体检', error: '检测失败', unavailable: '不可用', unknown: '未收录', skipped: '未查询' }[status] || status || '';
}
function avEngineChipsHTML(av) {
  av = av || {};
  const d = av.defender || {}, v = av.virustotal || {}, c = av.clamav || {};
  return `<span class="pill ${d.available ? 'ok' : 'warn'}" title="${escAttr(d.reason || 'Windows Defender 本机扫描可用')}">Defender ${d.available ? '可用' : '未启用'}</span>
    <span class="pill ${v.configured ? 'ok' : 'warn'}" title="${escAttr(v.note || '')}">VirusTotal ${v.configured ? '已配置' : '未配置'}</span>
    <span class="pill ${c.available ? 'ok' : ''}" title="${escAttr(c.reason || c.version || 'ClamAV 本机扫描可用')}">ClamAV ${c.available ? '可用' : '未安装'}</span>`;
}
function avBarHTML(g, mods, av) {
  av = av || {};
  const ready = [av.defender && av.defender.available, av.clamav && av.clamav.available, av.virustotal && av.virustotal.configured].some(Boolean);
  const reasons = [];
  if (!(av.defender && av.defender.available)) reasons.push('Windows Defender ' + ((av.defender && av.defender.disabled) ? '被系统关闭' : '不可用'));
  if (!(av.clamav && av.clamav.available)) reasons.push('未安装 ClamAV');
  if (!(av.virustotal && av.virustotal.configured)) reasons.push('未配置 VirusTotal Key');
  const checked = mods.filter(m => m.av).length;
  return `<div class="av-bar">
    <div class="av-bar-main">
      <div class="av-bar-title">${ic('shield', 15)} <b>Mod 查毒检测</b><span class="muted">本机引擎 + 静态体检 · 已查 ${checked}/${mods.length}</span></div>
      <div class="av-chips">${avEngineChipsHTML(av)}</div>
    </div>
    <div class="av-bar-actions">
      <button class="btn small primary" data-action="xi-av-scan-all" data-game="${escAttr(g.id)}" ${mods.length ? '' : 'disabled'}>${ic('shield', 14)} 一键查毒全部</button>
      <button class="btn small ghost" data-action="xi-av-status">${ic('info', 14)} 引擎状态</button>
    </div>
    ${ready ? '' : `<div class="av-noengine">${ic('warn', 14)} <span>未启用杀毒引擎（${reasons.join('、')}），仅进行静态体检。</span><button class="btn small ghost" data-action="xi-av-status">查看 / 配置</button></div>`}
    <div class="av-progress" id="avProgress"></div>
  </div>`;
}
function avSetProgress(text) { const el = $('#avProgress'); if (el) { el.textContent = text || ''; el.style.display = text ? 'flex' : 'none'; } }
async function avScanOne(gameId, modId, name, btn) {
  if (state.avBusy) { toast('正在查毒中，请等待当前任务完成', 'warn'); return; }
  state.avBusy = true;
  const old = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 查毒中'; }
  avSetProgress(`正在查毒：${name || modId} … 正在枚举文件、计算哈希并调用引擎`);
  try {
    const r = await api('/api/v2/antivirus/scan', { method: 'POST', body: { gameId, modId } });
    await refreshTopicOnly();
    toast(`查毒完成：${name || modId} · ${r.result.statusLabel}`, r.result.status === 'threat' ? 'err' : r.result.status === 'suspicious' ? 'warn' : r.result.status === 'clean' ? 'ok' : '');
    avOpenResultModal(r.result);
  } catch (e) {
    toast('查毒失败：' + e.message, 'err');
    if (btn) { btn.disabled = false; btn.innerHTML = old; }
  } finally { state.avBusy = false; avSetProgress(''); }
}
async function avScanAll(btn) {
  if (state.avBusy) { toast('正在查毒中，请等待当前任务完成', 'warn'); return; }
  const g = state.topic && state.topic.game;
  const mods = (state.topic && state.topic.mods && state.topic.mods.mods) || [];
  if (!g || !mods.length) { toast('当前没有可查毒的 Mod', 'warn'); return; }
  state.avBusy = true;
  const old = btn ? btn.innerHTML : '';
  if (btn) btn.disabled = true;
  const counts = { threat: 0, suspicious: 0, clean: 0, partial: 0, no_engine: 0, error: 0 };
  let firstBad = null;
  for (let i = 0; i < mods.length; i++) {
    const m = mods[i];
    if (btn) btn.innerHTML = `<span class="spinner" style="width:12px;height:12px"></span> 查毒 ${i + 1}/${mods.length}`;
    avSetProgress(`正在查毒 ${i + 1}/${mods.length}：${m.name}（${m.av ? '重查' : '首次'}）`);
    try {
      const r = await api('/api/v2/antivirus/scan', { method: 'POST', body: { gameId: g.id, modId: m.id } });
      const st = r.result && r.result.status || 'error';
      counts[st] = (counts[st] || 0) + 1;
      if (!firstBad && (st === 'threat' || st === 'suspicious')) firstBad = r.result;
    } catch (e) { counts.error++; }
  }
  await refreshTopicOnly();
  state.avBusy = false; avSetProgress('');
  if (btn) { btn.disabled = false; btn.innerHTML = old; const nb = document.querySelector('[data-action="xi-av-scan-all"]'); if (nb) { nb.disabled = false; nb.innerHTML = old; } }
  const summary = `全部查毒完成：发现威胁 ${counts.threat} · 可疑 ${counts.suspicious} · 未发现威胁 ${counts.clean} · 部分检测 ${counts.partial} · 仅静态体检 ${counts.no_engine} · 失败 ${counts.error}`;
  toast(summary, counts.threat ? 'err' : counts.suspicious ? 'warn' : counts.clean ? 'ok' : '');
  if (firstBad) avOpenResultModal(firstBad);
}
async function avOpenResult(gameId, modId) {
  openModal(`<div class="modal-head"><div><div class="eyebrow">ANTIVIRUS REPORT</div><h3 class="modal-title">正在读取查毒报告…</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="skeleton-card" style="height:180px"></div></div>`, { wide: true });
  try {
    const r = await api('/api/v2/antivirus/result?gameId=' + encodeURIComponent(gameId) + '&modId=' + encodeURIComponent(modId));
    if (!r.result) { openModal(`<div class="modal-head"><div><h3 class="modal-title">还没有查毒报告</h3><p class="modal-sub">这个 Mod 尚未查毒，点击列表里的「查毒」开始检测。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn" data-action="close-modal">关闭</button></div>`); return; }
    avOpenResultModal(r.result);
  } catch (e) {
    openModal(`<div class="modal-head"><div><h3 class="modal-title">读取报告失败</h3><p class="modal-sub">${esc(e.message)}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn" data-action="close-modal">关闭</button></div>`);
  }
}
function avEngineStatusPill(status) {
  const tone = status === 'clean' ? 'ok' : status === 'threat' ? 'err' : status === 'suspicious' ? 'warn' : status === 'error' ? 'err' : '';
  return `<span class="pill ${tone}">${esc(avStatusText(status))}</span>`;
}
function avResultHTML(res) {
  const tone = res.status === 'threat' ? 'err' : res.status === 'suspicious' ? 'warn' : res.status === 'clean' ? 'ok' : res.status === 'partial' ? 'info' : '';
  const d = res.defender || {}, c = res.clamav || {}, vt = res.vt || {}, sa = res.staticAudit || {};
  const when = (() => { try { return new Date(res.scannedAt).toLocaleString(); } catch { return res.scannedAt || ''; } })();
  const engineRow = (name, kind, status, message, extra) => `<div class="av-engine-row">
      <div class="av-engine-head"><b>${esc(name)}</b><span class="pill ${kind === 'local' ? '' : ''}">${kind === 'local' ? '本机引擎' : '在线引擎'}</span>${avEngineStatusPill(status)}</div>
      <div class="av-engine-msg">${esc(message || '未返回说明')}</div>${extra || ''}
    </div>`;
  let dExtra = '';
  if (d.threats && d.threats.length) dExtra += `<div class="av-threat-list">${d.threats.map(t => `<div class="av-threat-item">${ic('warn', 13)} <b>${esc(typeof t === 'string' ? t : t.name)}</b>${t.target ? ` <span class="muted">· ${esc(t.target)}</span>` : ''}</div>`).join('')}</div>`;
  if (d.targets && d.targets.length) dExtra += `<div class="av-small">扫描目标：${res.targets.map(t => `<code>${esc(t.name)}</code>`).join(' ')}${d.targets.map(t => t.ms != null ? ` · ${Math.round(t.ms)}ms` : '').slice(0, 1).join('')}</div>`;
  let cExtra = '';
  if (c.threats && c.threats.length) cExtra += `<div class="av-threat-list">${c.threats.map(t => `<div class="av-threat-item">${ic('warn', 13)} <b>${esc(typeof t === 'string' ? t : t.name)}</b>${t.target ? ` <span class="muted">· ${esc(t.target)}</span>` : ''}</div>`).join('')}</div>`;
  let vtExtra = '';
  if (vt.configured) {
    vtExtra += `<div class="av-vt-stats"><span class="pill ${vt.detections && vt.detections.length ? 'err' : 'ok'}">已查哈希 ${vt.checked}</span><span class="pill">未收录 ${vt.unknown || 0}</span><span class="pill">查询失败 ${vt.errors || 0}</span>${vt.truncated ? '<span class="pill warn">免费 Key 限速：只查了优先文件</span>' : ''}${vt.rateLimited ? '<span class="pill err">触发 429 限速</span>' : ''}</div>`;
    if (vt.errorMessages && vt.errorMessages.length) vtExtra += `<div class="av-small av-err-text">${esc(vt.errorMessages.slice(0, 3).join('；'))}</div>`;
    if (vt.checks && vt.checks.length) vtExtra += `<div class="av-vt-checks">${vt.checks.map(ch => `<div class="av-vt-check"><span class="pill ${ch.status === 'threat' ? 'err' : ch.status === 'suspicious' ? 'warn' : ch.status === 'clean' ? 'ok' : ''}">${esc(avStatusText(ch.status))}</span><span class="av-vt-file" title="${esc(ch.sha256 || '')}">${esc(ch.file)}</span><span class="muted">${esc(ch.message || '')}</span>${ch.webUrl && ch.status !== 'unknown' ? `<button class="btn small ghost" data-action="open-url" data-url="${escAttr(ch.webUrl)}">VirusTotal ${ic('external', 11)}</button>` : ''}</div>`).join('')}</div>`;
    if (vt.detections && vt.detections.length) vtExtra += `<div class="av-threat-list">${vt.detections.map(dt => `<div class="av-threat-item">${ic('warn', 13)} <b>${esc(dt.file)}</b>：${dt.malicious} 个引擎判恶意 / ${dt.undetected || 0} 个未检出 · ${esc((dt.detections || []).slice(0, 4).map(x => x.engine + ': ' + x.result).join('；'))}${dt.webUrl ? ` <button class="btn small ghost" data-action="open-url" data-url="${escAttr(dt.webUrl)}">查看报告 ${ic('external', 11)}</button>` : ''}</div>`).join('')}</div>`;
    vtExtra += `<div class="av-small">VirusTotal 免费 API 每次最多查询 4 个未缓存文件哈希；未上传 Mod 文件本体，只按 SHA-256 查询已有公开报告。</div>`;
  }
  const vtMsg = vt.configured
    ? (vt.status === 'clean' ? 'VirusTotal 已收录并多引擎未检出' : vt.status === 'partial' ? 'VirusTotal 只完成部分文件哈希查询' : vt.status === 'unknown' ? 'VirusTotal 尚未收录这些文件哈希' : vt.status === 'threat' ? 'VirusTotal 有引擎判定恶意' : vt.status === 'suspicious' ? 'VirusTotal 有引擎标记可疑' : vt.status === 'not_configured' ? '未配置 API Key' : 'VirusTotal 查询失败')
    : '未配置 VirusTotal API Key（设置 → 来源与网络 → VirusTotal API Key）';
  const risky = (sa.riskyExts || []).map(r => `<span class="pill ${r.severity === 'medium' ? 'warn' : ''}" title="${escAttr(r.note || '')}">${esc(r.ext)} ×${r.count} · ${esc(r.kindLabel || r.kind)}</span>`).join('');
  const hits = (sa.hits || []).map(h => `<div class="av-hit ${escAttr(h.severity || '')}"><span class="pill ${h.severity === 'high' ? 'err' : h.severity === 'medium' ? 'warn' : ''}">${h.severity === 'high' ? '高危' : h.severity === 'medium' ? '中危' : '提示'}</span><div class="grow"><b>${esc(h.label || h.ruleId)}</b><span class="av-hit-file">${esc(h.file || '')}${h.line ? ' : 第 ' + h.line + ' 行' : ''}</span>${h.snippet ? `<code class="av-hit-code">${esc(h.snippet)}</code>` : ''}</div></div>`).join('');
  const rules = (sa.rulesTriggered || []).map(r => `<span class="pill ${r.severity === 'high' ? 'err' : r.severity === 'medium' ? 'warn' : ''}">${esc(r.label || r.id)} ×${r.count}</span>`).join('');
  return `<div class="modal-head"><div><div class="eyebrow">ANTIVIRUS REPORT · XI MOD ${esc(res.version || '2.3.12')}</div><h3 class="modal-title">查毒报告 · ${esc(res.modName || res.modId)}</h3><p class="modal-sub">扫描时间 ${esc(when)} · 用时 ${((res.durationMs || 0) / 1000).toFixed(1)} 秒 · 检查 ${res.files ? res.files.total : 0} 个文件（${fmtBytes(res.files ? res.files.totalBytes : 0)}）</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
  <div class="modal-body av-report">
    <div class="av-verdict ${escAttr(tone)}"><div class="av-verdict-head">${ic('shield', 20)} <b>${esc(res.statusLabel || avStatusText(res.status))}</b><span class="pill ${escAttr(tone)}">${esc(res.status === 'no_engine' ? '未检测' : res.status === 'partial' ? '部分检测' : res.status === 'threat' ? '不要直接启用' : res.status === 'suspicious' ? '建议先停用' : '参考结果')}</span></div><p>${esc(res.summary || '')}</p><small>${esc(res.note || '')}</small></div>
    <div class="av-stats">
      <div><span>文件</span><b>${res.files ? res.files.total : 0}</b></div>
      <div><span>大小</span><b>${fmtBytes(res.files ? res.files.totalBytes : 0)}</b></div>
      <div><span>已算哈希</span><b>${res.files ? res.files.hashed : 0}</b></div>
      <div><span>静态特征</span><b>高 ${sa.high || 0} / 中 ${sa.medium || 0}</b></div>
      <div><span>引擎</span><b>${res.status === 'clean' ? '有通过' : res.status === 'partial' || res.status === 'threat' || res.status === 'suspicious' ? '有结果' : '无结论'}</b></div>
    </div>
    ${res.files && res.files.truncated ? `<div class="av-small av-err-text">文件数量或体积超过单次扫描上限，只检查了前 ${res.files.total} 个文件 / 800 MB。</div>` : ''}
    <h4 class="av-h">杀毒引擎与在线哈希库</h4>
    <div class="av-engines">
      ${engineRow('Windows Defender', 'local', d.status || 'unavailable', d.message || (d.availabilityReason || '不可用'), dExtra)}
      ${engineRow('ClamAV', 'local', c.status || 'unavailable', c.message || (c.availabilityReason || '未安装'), cExtra)}
      ${engineRow('VirusTotal', 'online', vt.configured ? (vt.status || 'skipped') : 'unavailable', vtMsg, vtExtra)}
    </div>
    <h4 class="av-h">静态风险体检</h4>
    <div class="av-static">
      ${risky ? `<div class="av-chips">${risky}</div>` : '<div class="av-small">没有可执行 / 脚本 / 快捷方式等需要留意的文件类型。</div>'}
      ${rules ? `<div class="av-chips" style="margin-top:8px">${rules}</div>` : ''}
      ${hits ? `<div class="av-hits">${hits}</div>` : '<div class="av-small" style="margin-top:8px">未命中静态可疑特征。</div>'}
      ${sa.hitsTruncated ? '<div class="av-small av-err-text">命中条目过多，仅展示前 100 条。</div>' : ''}
      <div class="av-small">${esc(sa.disclaimer || '静态特征提示，供安装前参考。')}</div>
    </div>
    <details class="av-files"><summary>检查范围与文件哈希（${res.files ? res.files.total : 0}）</summary>
      <div class="av-small">目标：${(res.targets || []).map(t => `<code>${esc(t.path || t.name)}</code>`).join(' ')}</div>
      <div class="av-file-list">${(res.fileList || []).map(f => `<div class="av-file"><span class="ellipsis">${esc(f.rel)}</span><span class="muted">${esc(f.sizeText)}</span><span class="muted ellipsis" title="${escAttr(f.sha256 || '')}">${f.sha256 ? 'SHA-256 ' + esc(f.sha256.slice(0, 16)) + '…' : esc(f.hashSkip || '未计算哈希')}</span></div>`).join('')}</div>
    </details>
    <div class="av-disclaimer">${ic('info', 13)} 结果来自本机杀毒引擎、VirusTotal 哈希库与静态特征规则，仅供安装前参考。</div>
  </div>
  <div class="modal-foot"><button class="btn ghost" data-action="xi-av-goto-settings">${ic('settings', 14)} 查毒引擎设置</button><button class="btn" data-action="close-modal">关闭</button></div>`;
}
function avOpenResultModal(res) { if (!res) return; openModal(avResultHTML(res), { wide: true }); }
async function avOpenStatusModal() {
  openModal(`<div class="modal-head"><div><div class="eyebrow">ANTIVIRUS ENGINES</div><h3 class="modal-title">查毒引擎状态</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="skeleton-card" style="height:180px"></div></div>`, { wide: true });
  try {
    const st = await api('/api/v2/antivirus/status');
    const d = st.defender || {}, c = st.clamav || {}, v = st.virustotal || {};
    const row = (name, ok, statusText, reason, extra) => `<div class="av-engine-row"><div class="av-engine-head"><b>${esc(name)}</b><span class="pill ${ok ? 'ok' : 'warn'}">${ok ? '可用' : '不可用'}</span></div><div class="av-engine-msg">${esc(reason || statusText || '')}</div>${extra || ''}</div>`;
    openModal(`<div class="modal-head"><div><div class="eyebrow">ANTIVIRUS ENGINES</div><h3 class="modal-title">查毒引擎状态</h3><p class="modal-sub">仅列出当前可用的引擎；未启用项会显示原因。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
      <div class="modal-body av-report">
        <div class="av-engines">
          ${row('Windows Defender', !!d.available, '', d.available ? ('可用 · 签名版本 ' + (d.signatureVersion || '未知') + (d.path ? ' · ' + d.path : '')) : (d.reason || '不可用'), d.disabled ? '<div class="av-small">Windows Defender 防病毒功能已被系统或策略关闭，可在 Windows 安全中心确认后重新检测。</div>' : '')}
          ${row('ClamAV', !!c.available, '', c.available ? ('已安装 · ' + (c.version || c.path || '')) : (c.reason || '未安装 ClamAV'), '')}
          ${row('VirusTotal API v3', !!v.configured, '', v.configured ? ('已配置 API Key · 尾号 ' + (v.keyTail || '****') + ' · 按文件 SHA-256 查询已有公开报告，不上传文件本体') : (v.note || '未配置 VirusTotal API Key'), v.configured ? '' : `<div class="av-small">到 VirusTotal 官网免费注册后复制 API Key，点下方「去设置填写 Key」保存并测试。<button class="btn small ghost" data-action="open-url" data-url="${escAttr(v.docsUrl || 'https://www.virustotal.com/gui/my-apikey')}">打开 VirusTotal ${ic('external', 11)}</button></div>`)}
        </div>
        <div class="av-disclaimer">${ic('info', 13)} ${esc(st.disclaimer || '查毒结果反映检测时刻的已知威胁。')}</div>
      </div>
      <div class="modal-foot"><button class="btn ghost" data-action="xi-av-status">${ic('refresh', 13)} 重新检测引擎</button><button class="btn primary" data-action="xi-av-goto-settings">${ic('settings', 14)} 去设置填写 VirusTotal Key</button><button class="btn" data-action="close-modal">关闭</button></div>`, { wide: true });
  } catch (e) {
    openModal(`<div class="modal-head"><div><h3 class="modal-title">引擎检测失败</h3><p class="modal-sub">${esc(e.message)}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn" data-action="close-modal">关闭</button></div>`);
  }
}
function renderPrereqsPanel(g, pre) {
  const items = pre.items || [];
  const sum = preSummary(pre);
  const prof = pre.profile || {};
  const row = (i) => {
    const tone = preTone(i);
    const icon = i.status === 'blocked' ? 'shield' : tone === 'ok' ? 'check' : tone === 'info' ? 'info' : 'warn';
    return `<div class="list-row prereq-row">
      <span class="row-icon ${tone}">${ic(icon, 17)}</span>
      <div class="row-main">
        <div class="row-title">${esc(i.name || i.id)} ${i.version ? `<span class="pill">${esc(i.version)}</span>` : ''} <span class="pill req-pill req-${escAttr(i.required || 'none')}">${esc(preReqLabel(i))}</span> <span class="pill ${prePillClass(i)}">${esc(i.pill || (i.ok ? '正常' : '待处理'))}</span></div>
        <div class="row-sub">${esc(i.detail || '')}</div>
        ${i.description && i.description !== i.detail ? `<div class="row-desc">${esc(i.description)}</div>` : ''}
        ${i.installTo ? `<div class="row-path">建议位置：${esc(i.installTo)}</div>` : ''}
        ${i.path ? `<div class="row-path">检测路径：${esc(i.path)}</div>` : ''}
      </div>
      <div class="row-side prereq-side">${preFixBtn(i, g)}</div>
    </div>`;
  };
  const groups = [
    ['dependency', 'Mod 前置依赖', '必需项必须安装；按 Mod 类型的项只在用到时安装；在线反作弊游戏不支持 Mod。'],
    ['base', '基础定位', '游戏目录、启动文件与存档目录。'],
    ['location', 'Mod 放置位置', '不同格式/加载器真正读取的文件夹。'],
    ['note', '提示与工具', '按需工具与安全提醒。'],
  ];
  return `<div class="section-head prereq-head">
    <div>
      <div class="eyebrow">${esc(prof.engine || 'REAL PREREQ CHECK')}</div>
      <h3 class="section-title">${esc(prof.title || '前置环境')}</h3>
      <p class="section-desc">${esc(prof.summary || '按本机加载器与文件检测。')}</p>
      <div class="prereq-chips">
        ${sum.hasBlocked ? '<span class="pill err">不支持 Mod</span>' : `<span class="pill ${sum.checkedTotal && sum.checkedOk === sum.checkedTotal ? 'ok' : sum.requiredMissing ? 'err' : 'warn'}">前置就绪 ${sum.checkedOk}/${sum.checkedTotal}</span>`}
        ${sum.requiredTotal ? `<span class="pill">必需 ${sum.requiredOk}/${sum.requiredTotal}</span>` : ''}
        ${sum.requiredMissing ? `<span class="pill err">核心缺少 ${sum.requiredMissing}</span>` : ''}
      </div>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn small" data-action="refresh-topic">${ic('refresh', 14)} 重新检测</button><button class="btn small ghost" data-action="go-tab" data-tab="adapter">${ic('settings', 14)} 去路径与适配</button></div>
  </div>
  ${pre.error ? `<div class="empty"><b>检测失败</b>${esc(pre.error)}</div>` : items.length ? `<div class="prereq-groups">${groups.map(([key, label, desc]) => {
    const gs = items.filter(i => (i.group || 'dependency') === key);
    if (!gs.length) return '';
    return `<section class="prereq-group"><div class="prereq-group-head"><b>${label}</b><span>${desc}</span></div><div class="list-rows">${gs.map(row).join('')}</div></section>`;
  }).join('')}</div>` : `<div class="empty"><b>暂无前置项目</b>请先运行按需精校，或检查游戏目录。</div>`}`;
}
function launcherMetricsHTML(r) {
  const parts = [];
  const sc = Number(r.score);
  if (Number.isFinite(sc) && sc > 0) parts.push(`<span class="pill accent">社区分 ${esc(String(r.score))}</span>`);
  else parts.push('<span class="pill">本期未评分</span>');
  if (r.fps != null && Number.isFinite(Number(r.fps))) parts.push(`<span class="pill">${esc(String(r.fps))} FPS</span>`);
  if (r.fidelity) parts.push(`<span class="pill">保真 ${esc(String(r.fidelity))}%</span>`);
  if (r.crashes != null && Number.isFinite(Number(r.crashes))) parts.push(`<span class="pill">崩溃 ${esc(String(r.crashes))}/h</span>`);
  if (r.testers != null && Number.isFinite(Number(r.testers))) parts.push(`<span class="pill">${esc(String(r.testers))} 人测试</span>`);
  if (r.vramRam && r.vramRam !== '—' && r.vramRam !== '— / —') parts.push(`<span class="pill">显存/内存 ${esc(String(r.vramRam))}</span>`);
  return parts.join('');
}
function launcherBoardRowHTML(r, i, isOffBoard) {
  const name = r.name || r.launcher || r.title || r.id || ('第 ' + (i + 1) + ' 名');
  const version = r.version || r.launcherVersion || '';
  const rankNo = isOffBoard ? (r.rank ? '往期 #' + r.rank : '候补') : (r.rank || i + 1);
  const platforms = Array.isArray(r.platforms) ? r.platforms : [];
  const gpuTags = Array.isArray(r.gpuTags) ? r.gpuTags : [];
  const links = Array.isArray(r.links) ? r.links : [];
  const score = Number(r.score);
  const scoreHtml = Number.isFinite(score) && score > 0
    ? `<div class="launcher-score-box"><b>${esc(String(r.score))}</b><small>社区分</small></div>`
    : `<div class="launcher-score-box muted"><b>—</b><small>未评分</small></div>`;
  const currentPill = r.isCurrent ? '<span class="pill ok">本机当前</span>' : '';
  const livePill = isOffBoard ? '<span class="pill">往期 / 候选</span>' : (r.live === false ? '<span class="pill warn">离线快照</span>' : '<span class="pill accent">今日主榜</span>');
  return `<div class="list-row launcher-row launcher-board-row ${isOffBoard ? 'offboard' : ''}">
    <span class="row-icon launcher-rank ${i === 0 && !isOffBoard ? 'ok' : ''}">${isOffBoard ? '<span class="launcher-rank-tag">备选</span>' : `<b style="font-family:var(--font-display);font-size:15px">${esc(String(rankNo))}</b>`}</span>
    <div class="row-main">
      <div class="row-title">${esc(name)} ${version ? `<span class="pill">${esc(String(version))}</span>` : ''} ${platforms.map(p => `<span class="pill">${esc(String(p))}</span>`).join('')} ${gpuTags.slice(0, 2).map(p => `<span class="pill">${esc(String(p))}</span>`).join('')} ${currentPill} ${livePill} ${r.badge ? `<span class="pill accent">${esc(String(r.badge))}</span>` : ''}</div>
      ${r.tagline ? `<div class="row-sub">${esc(r.tagline)}</div>` : ''}
      <div class="launcher-metrics">${launcherMetricsHTML(r)}</div>
      ${r.status ? `<div class="row-sub launcher-status-line">状态：${esc(r.status)}${r.delta ? ' · 名次变化：' + esc(r.delta) : ''}</div>` : ''}
      ${links.length ? `<div class="launcher-links">${links.slice(0, 3).map(l => `<button class="btn small ghost launcher-link" data-action="open-link" data-url="${escAttr(l.url)}">${ic('globe', 13)} ${esc(l.label)} ${ic('external', 11)}</button>`).join('')}</div>` : ''}
    </div>
    <div class="row-side launcher-side">${scoreHtml}${links.length ? `<button class="btn small soft" data-action="open-link" data-url="${escAttr(links[0].url)}">${ic('globe', 13)} 项目页</button>` : ''}</div>
  </div>`;
}
function launcherExtraRowHTML(x) {
  const link = x.link || (Array.isArray(x.links) && x.links[0] && x.links[0].url) || '';
  const linkLabel = x.linkLabel || (Array.isArray(x.links) && x.links[0] && x.links[0].label) || '介绍页';
  const title = x.name || x.role || '启动器 / 工具';
  const kind = x.kind || x.role || '';
  const note = x.note || x.summary || '';
  const version = x.version ? `<span class="pill">${esc(String(x.version))}</span>` : '';
  return `<div class="list-row launcher-extra-row">
    <span class="row-icon">${ic('folder', 15)}</span>
    <div class="row-main">
      <div class="row-title">${esc(title)} ${version}${kind ? `<span class="pill accent">${esc(kind)}</span>` : ''}</div>
      ${note ? `<div class="row-sub">${esc(note)}</div>` : ''}
    </div>
    <div class="row-side"><span class="pill">社区第三方</span>${link ? `<button class="btn small soft" data-action="open-link" data-url="${escAttr(link)}">${ic('globe', 13)} ${esc(linkLabel)}</button>` : ''}</div>
  </div>`;
}
function renderLaunchersPanel(g, data) {
  if (!data) return `<div class="section-head"><div><h3 class="section-title">启动器排行</h3><p class="section-desc">正在获取 GTA VI 社区实时启动器排行…</p></div></div><div class="empty"><span class="spinner"></span></div>`;
  if (data.error && !data.report) return `<div class="empty"><b>排行加载失败</b>${esc(data.error)}<div style="margin-top:14px"><button class="btn" data-action="refresh-launchers">重试</button></div></div>`;
  const rep = data.report || {};
  const community = rep.community || {};
  const ranking = (Array.isArray(rep.ranking) && rep.ranking.length) ? rep.ranking : (community.ranking || []);
  const offBoardItems = Array.isArray(rep.offBoardItems) ? rep.offBoardItems : (Array.isArray(community.offBoardItems) ? community.offBoardItems : []);
  const current = rep.current || {};
  const live = community.live || {};
  const snap = community.snapshot || {};
  const liveOk = !!(live && live.ok);
  const reportDate = live.reportDate || (snap.primary && snap.primary.date) || '';
  const genAt = community.live && live.fetchedAt ? live.fetchedAt : (rep.generatedAt || (snap && snap.checkedAt) || '');
  const top = ranking[0] || null;
  const rows = ranking.map((r, i) => launcherBoardRowHTML(r, i, false)).join('');
  const offRows = offBoardItems.map((r, i) => launcherBoardRowHTML(r, i, true)).join('');
  const extras = Array.isArray(community.extras) ? community.extras : [];
  const modTools = Array.isArray(community.modTools) ? community.modTools : [];
  const curName = current && (current.displayVersion || current.launcher || current.label) || '';
  const curPath = current && current.path || '';
  const curMods = current && current.counts ? (current.counts.total || 0) : 0;
  const liveNote = liveOk ? ((live.cached ? '本地缓存' : '刚刚联网抓取') + (reportDate ? ' · 日报 ' + reportDate : '')) : ('内置离线快照' + (reportDate ? ' · ' + reportDate : ''));
  return `<div class="section-head">
    <div><h3 class="section-title">启动器排行 · GTA VI 社区实测榜</h3><p class="section-desc">榜单来自 Vice Port Radar 公开日报（并交叉参考 gta6pclab），按社区测试综合分排序 · ${esc(liveNote)}${genAt ? ' · 更新于 ' + timeAgo(genAt) : ''}${top ? ' · 本期 ' + ranking.length + ' 款上榜' : ''}。本机当前环境单独显示，不参与排名。</p></div>
    <button class="btn small" data-action="refresh-launchers" data-refresh="1">${ic('refresh', 14)} 刷新实时排行</button>
  </div>
  ${top ? `<div class="calib-banner launcher-champ" style="margin-bottom:14px"><span class="cb-icon">${ic('shield', 19)}</span><div class="grow"><b>社区主榜第一：${esc(top.name || top.launcher || '—')}${top.score != null ? ' · ' + esc(String(top.score)) + ' 分' : ''}${(top.platforms || []).length ? ' · ' + esc(top.platforms.join(' / ')) : ''}</b><small>${esc(top.tagline || top.summary || 'Vice Port Radar 社区综合评分第一')}${top.fps != null ? ' · 参考 ' + esc(String(top.fps)) + ' FPS' : ''}${top.testers != null ? ' · ' + esc(String(top.testers)) + ' 人测试' : ''}${reportDate ? '（' + esc(reportDate) + ' 日报）' : ''}</small></div>${curName ? `<button class="btn small soft" data-action="go-tab" data-tab="adapter">当前环境：${esc(curName)}</button>` : ''}<button class="btn primary small" data-action="launch" data-id="gta6">${ic('play', 14)} 启动游戏</button></div>` : ''}
  ${curName ? `<div class="launcher-current-strip"><span class="row-icon ok">${ic('check', 15)}</span><div class="grow"><b>你当前正在使用：${esc(curName)}${current && current.label ? ' · ' + esc(current.label) : ''}</b><small>${curPath ? esc(curPath) : '加载器路径未设置'}${curMods ? ' · ' + curMods + ' 个 Mod 入口' : ''}</small></div><span class="pill ok">本机当前</span><button class="btn small soft" data-action="go-tab" data-tab="adapter">路径与适配</button></div>` : ''}
  <div class="launcher-board-head"><b>本期社区主榜</b><small>按 Vice Port Radar 综合分从高到低排列；分数、帧率与样本数随每日测试变化</small></div>
  ${rows ? `<div class="list-rows launcher-board">${rows}</div>` : `<div class="empty"><b>暂无排行数据</b>点击「刷新实时排行」重试；若社区源不可达会保留最近快照。</div>`}
  ${extras.length ? `<div class="launcher-board-head launcher-extra-head"><b>其他社区启动器与整合工具（${extras.length}）</b><small>GTA 6 Hub、AmericasLauncher、VI Launcher、Tequila 等第三方启动器与中文整合工具，独立于内核性能排行。点开看作者说明。</small></div>
  <div class="list-rows launcher-extra-list">${extras.map(launcherExtraRowHTML).join('')}</div>` : ''}
  ${offRows ? `<details class="launcher-offboard"><summary><b>今日主榜之外 · 往期上榜 / 候选（${offBoardItems.length}）</b><small>${esc((snap.primary && snap.primary.date) || '往期快照')} 等早期榜单里出现过、但不在本次主榜中的项目，分数为往期资料，仅作备选参考</small></summary><div class="list-rows launcher-board offboard">${offRows}</div></details>` : ''}
  ${modTools.length ? `<details class="launcher-offboard launcher-modtools"><summary><b>配套 Mod 管理器 / 脚本框架（${modTools.length}）</b><small>VISE、ViceHook、Play 'n' Mod、VISE Mod Studio、VIse-Manager 等，按需搭配使用</small></summary><div class="list-rows">${modTools.map(launcherExtraRowHTML).join('')}</div></details>` : ''}
  ${!liveOk && live && live.error ? `<div class="engine-note">实时刷新未成功（${esc(live.error)}），当前展示最近缓存或内置快照。</div>` : ''}
  ${community.note ? `<div class="engine-note">${esc(community.note)}</div>` : ''}`;
}
function renderSavesPanel(g, saves) {
  const dirs = saves.saveDirs || [];
  const backups = saves.backups || [];
  return `<div class="section-head">
    <div><h3 class="section-title">存档备份</h3><p class="section-desc">存档快照保存在本机；可从当前存档读取并还原。</p></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn small ghost" data-action="pick-save-dir" data-id="${escAttr(g.id)}">${ic('folder', 14)} ${dirs.length ? '更换存档目录' : '指定存档目录'}</button>
      <button class="btn small primary" data-action="paste-save-dir" data-id="${escAttr(g.id)}" title="从剪贴板粘贴存档路径">粘贴路径</button>
      ${dirs[0] ? `<button class="btn small" data-action="open-dir" data-dir="${escAttr(dirs[0])}" title="${escAttr(dirs[0])}">${ic('folder', 14)} 打开存档目录</button>` : ''}
      <button class="btn small primary" data-action="backup-saves" data-id="${escAttr(g.id)}" ${dirs.length ? '' : 'disabled'}>${ic('shield', 14)} 立即备份</button>
    </div>
  </div>
  ${dirs.length ? `<div class="soft-block" style="padding:16px 18px;margin-bottom:16px"><div class="kv-list">${dirs.map(d => `<div class="kv"><b>存档路径</b><span>${esc(d)} <button class="btn small ghost" data-action="copy-path" data-value="${escAttr(d)}" title="复制这个路径" style="margin-left:8px">复制</button></span></div>`).join('')}</div></div>` : `<div class="calib-banner" style="margin-bottom:16px"><span class="cb-icon">${ic('info', 18)}</span><div class="grow"><b>尚未定位存档目录</b><small>点「指定存档目录」可直接粘贴路径（也可以浏览选择）；保存后即可读取、备份与还原。</small></div><button class="btn small primary" data-action="paste-save-dir" data-id="${escAttr(g.id)}">粘贴路径并指定</button></div>`}
  <div class="section-head" style="margin-top:22px"><div><h3 class="section-title">备份时间线</h3><p class="section-desc">${backups.length ? backups.length + ' 个快照' : '还没有备份'}</p></div></div>
  ${backups.length ? `<div class="list-rows">${backups.map(b => `<div class="list-row"><span class="row-icon ok">${ic('shield', 17)}</span><div class="row-main"><div class="row-title">${esc(b.name)} ${String(b.name).startsWith('pre-restore-') ? '<span class="pill warn">还原前自动快照</span>' : ''}</div><div class="row-sub">${b.files || 0} 个文件 · ${fmtBytes(b.size || 0)} · ${timeAgo(b.createdAt)}</div></div><div class="row-side"><button class="btn small soft" data-action="restore-saves" data-id="${escAttr(g.id)}" data-name="${escAttr(b.name)}">${ic('restart', 13)} 还原</button><button class="btn small ghost" data-action="open-dir" data-dir="${escAttr(b.path)}">${ic('folder', 14)} 打开</button></div></div>`).join('')}</div>` : `<div class="empty"><b>暂无备份</b>${dirs.length ? '点击「立即备份」生成存档快照。' : '先选择存档目录，再点「立即备份」。'}</div>`}`;
}
function renderAdapterPanel(g, profile) {
  const p = profile && profile.adapter ? profile.adapter : {};
  const modDirsList = (g.modDirsExisting && g.modDirsExisting.length) ? g.modDirsExisting : ((p && p.modDirs) || g.modDirs || []);
  const saveDirVal = (g.saveDirs && g.saveDirs[0]) || (p && p.saveDirs && p.saveDirs[0]) || '';
  const gtaLoaderMissing = g.id === 'gta6' && !(g.loaderDir || p.loaderDir || '');
  const diag = g.diagnostics || null;
  const entryPreview = diag && Array.isArray(diag.entries) ? diag.entries.slice(0, 10).map(e => e.name + (e.isDir ? '/' : '')).join('、') : '';
  return `<div class="section-head"><div><h3 class="section-title">路径与适配</h3><p class="section-desc">设置游戏安装目录、加载器目录与启动文件；每行都可直接粘贴、复制路径，点「浏览」打开的窗口顶部地址栏也支持粘贴路径。${g.id === 'gta6' ? '切换启动器时修改加载器目录，再保存。' : ''}</p></div></div>
  ${g.gameDir && !g.exePath ? `<div class="calib-banner" style="margin-bottom:14px"><span class="cb-icon">${ic('warn', 18)}</span><div class="grow"><b>${esc(g.gameDir)} 内没有找到游戏启动文件</b><small>当前目录${diag ? `共 ${diag.entryCount} 项` : ''}：${entryPreview ? esc(entryPreview) : '空目录'}${diag && diag.entryCount > 10 ? ' 等' : ''}。请把游戏安装目录改到包含 exe 的那一层；如果 D:\\GTA6 只是父文件夹，请选择其内部的游戏子目录。</small></div><button class="btn small ghost" data-action="open-dir" data-dir="${escAttr(g.gameDir)}">打开当前目录</button></div>` : ''}
  <div class="soft-block">
    <div class="form-grid">
      <div class="full"><label class="field-label">游戏安装目录</label><div class="path-input-row"><input id="adGameDir" class="input" value="${escAttr(g.gameDir || p.gameDir || '')}" placeholder="例如 D:\\GTA6（可直接粘贴路径）"><button class="btn small" data-action="pick-folder" data-target="#adGameDir">浏览</button><button class="btn small primary" data-action="paste-path" data-target="#adGameDir">粘贴</button><button class="btn small ghost" data-action="copy-path" data-target="#adGameDir">复制</button></div><div class="path-box">当前检测：${esc(g.gameDir || '未定位')}${g.exePath ? ' · 启动文件：' + esc(g.exePath) : ''}</div></div>
      <div class="full"><label class="field-label">加载器 / 启动器目录${g.id === 'gta6' ? '（VODKA / Vodka Continued / LMB / LarpCity / VIctory / Darner / VISE 独立版 / 通用目录）' : '（可选）'}</label><div class="path-input-row"><input id="adLoaderDir" class="input" value="${escAttr(g.loaderDir || p.loaderDir || '')}" placeholder="${g.id === 'gta6' ? '例如 D:\\VODKA、D:\\LarpMoreBetter 或 D:\\LarpCity（可直接粘贴路径）' : '可选'}"><button class="btn small" data-action="pick-folder" data-target="#adLoaderDir">浏览</button><button class="btn small primary" data-action="paste-path" data-target="#adLoaderDir">粘贴</button><button class="btn small ghost" data-action="copy-path" data-target="#adLoaderDir">复制</button></div>${g.id === 'gta6' ? `<div class="path-box">${gtaLoaderMissing ? '未找到加载器目录。选择包含启动 exe（如 vodka-launcher.exe、larp-launcher.exe、series-x.cmd）或 mods、plugins 文件夹的目录。' : '已使用：' + esc(g.loaderDir || p.loaderDir || '') + (g.launchLabel ? ' · 识别为 ' + esc(g.launchLabel) : '') + (g.launchManual ? ' · 手动指定启动文件' : '（同盘启动器会自动查找）')}</div>` : ''}</div>
      <div class="full"><label class="field-label">存档目录（可选，留空自动查找 VODKA / LMB data 与 Rockstar Documents）</label><div class="path-input-row"><input id="adSaveDir" class="input" value="${escAttr(saveDirVal)}" placeholder="例如 E:\\vodka\\data\\<账号ID>\\saves（可直接粘贴路径）"><button class="btn small" data-action="pick-folder" data-target="#adSaveDir">浏览</button><button class="btn small primary" data-action="paste-path" data-target="#adSaveDir">粘贴</button><button class="btn small ghost" data-action="copy-path" data-target="#adSaveDir">复制</button></div></div>
      <div class="full"><label class="field-label">启动 exe / cmd（可选，留空自动识别；手动填写后优先使用）</label><div class="path-input-row"><input id="adLaunchExe" class="input" value="${escAttr((p && p.launchPath) || g.launchPath || '')}" placeholder="留空自动识别，支持 .exe / .cmd / .bat"><button class="btn small" data-action="pick-file" data-target="#adLaunchExe">选择</button><button class="btn small primary" data-action="paste-path" data-target="#adLaunchExe">粘贴</button><button class="btn small ghost" data-action="copy-path" data-target="#adLaunchExe">复制</button><button class="btn small ghost" data-action="clear-path" data-target="#adLaunchExe">清空</button></div></div>
      <div class="full"><div class="kv-list">
        <div class="kv"><b>已识别 exe</b><span>${esc(g.exePath || (p && p.exePath) || '未识别')}</span></div>
        <div class="kv"><b>启动器</b><span>${esc(g.launchLabel || (gtaLoaderMissing ? '未识别' : (g.loaderDir || p.loaderDir || '未识别')))}</span></div>
        <div class="kv"><b>Mod 目录</b><span>${modDirsList.map(esc).join('<br>') || '未发现'}</span></div>
        <div class="kv"><b>存档目录</b><span>${(g.saveDirs || []).map(esc).join('<br>') || '未定位'}</span></div>
      </div></div>
    </div>
    <div class="form-actions"><button class="btn primary" data-action="save-adapter" data-id="${escAttr(g.id)}">保存路径</button><button class="btn" data-action="calibrate" data-id="${escAttr(g.id)}">${ic('shield', 14)} 保存并重新精校</button></div>
  </div>`;
}
async function refreshTopicOnly() {
  if (state.nav !== 'topic') return { total: 0, error: '当前不在游戏专题页' };
  const id = state.gameId;
  const data = await api('/api/v2/games/' + encodeURIComponent(id)).catch(() => null);
  if (data) {
    const old = state.topic || {}; state.topic = { ...old, game: data.game, profile: data.profile || null };
    if (Array.isArray(boot.games)) { const i = boot.games.findIndex(x => x && x.id === id); if (i >= 0) boot.games[i] = { ...boot.games[i], ...data.game }; }
  }
  const rs = await Promise.all([
    api('/api/v2/games/' + encodeURIComponent(id) + '/prereqs').catch(e => ({ items: [], error: e.message })),
    api('/api/v2/games/' + encodeURIComponent(id) + '/mods').catch(e => ({ mods: [], counts: {}, error: e.message })),
    api('/api/v2/games/' + encodeURIComponent(id) + '/saves').catch(e => ({ backups: [], saveDirs: [] })),
  ]);
  if (state.nav !== 'topic' || state.gameId !== id) return { total: 0, error: '已离开当前游戏' };
  state.topic.prereqs = rs[0]; state.topic.mods = rs[1]; state.topic.saves = rs[2];
  const total = (rs[1].counts && rs[1].counts.total != null) ? rs[1].counts.total : ((rs[1].mods || []).length);
  state.topic.lastScan = { at: Date.now(), total };
  if (rs[1].diagnostics && state.topic.game) state.topic.game.diagnostics = rs[1].diagnostics;
  renderCurrentTopicPanel();
  return { total, error: rs[1].error || '' };
}
function renderCurrentTopicPanel() {
  if (state.nav !== 'topic' || !state.topic) return;
  const v = $('#view'); const sc = v ? v.scrollTop : 0;
  const html = renderTopicHTML();
  $('#view').innerHTML = html;
  const pg = $('#view .page'); if (pg) pg.classList.add('shared-enter');
  if (v) v.scrollTop = sc;
  if (state.tab === 'launchers' && state.gameId === 'gta6') loadLauncherReport(false);
  if (state.tab === 'progress') loadGameProgress(state.gameId);
}
async function loadLauncherReport(refresh) {
  try {
    const r = await api('/api/v2/games/gta6/launcher-report' + (refresh ? '?refresh=1' : ''));
    if (state.nav !== 'topic' || state.gameId !== 'gta6' || state.tab !== 'launchers') return;
    if (state.topic) state.topic.launcher = r;
    const panel = $('#topicPanel'); if (panel) panel.innerHTML = renderLaunchersPanel(state.topic.game, r);
    if (refresh) toast('启动器实时排行已刷新', 'ok');
  } catch (e) { toast('排行刷新失败：' + e.message, 'err'); }
}
/* ------------------------------ 启动方式：启动器 / 游戏本体（记住选择） ------------------------------ */
function launchModesPrefs() {
  try { const j = JSON.parse(localStorage.getItem('xi_launch_modes') || '{}'); return j && typeof j === 'object' ? j : {}; } catch { return {}; }
}
function launchChoiceAvailable(g) {
  const a = String((g && g.launchPath) || '').toLowerCase();
  const b = String((g && g.exePath) || '').toLowerCase();
  return !!(a && b && a !== b);
}
function launchModeForGame(g) {
  const id = g && g.id || '';
  const saved = launchModesPrefs()[id];
  const hasL = !!(g && g.launchPath), hasB = !!(g && g.exePath);
  if (saved === 'game' && hasB) return 'game';
  if (saved === 'launcher' && hasL) return 'launcher';
  return hasL ? 'launcher' : (hasB ? 'game' : 'launcher');
}
function launchExeBase(p) { return String(p || '').split(/[\\/]/).filter(Boolean).pop() || String(p || ''); }
function fmtPlaytimeMinutes(m) {
  m = Number(m) || 0;
  if (m < 1) return '暂无记录';
  if (m < 60) return Math.round(m) + ' 分钟';
  const h = m / 60;
  return (h >= 100 ? h.toFixed(0) : h.toFixed(1).replace(/\.0$/, '')) + ' 小时';
}
function playtimeCardHTML(g) {
  const pt = (g && g.playtime) || {};
  const total = Number(pt.totalMinutes) || 0;
  const bits = [];
  if (pt.steamMinutes) bits.push((pt.steamSource || 'Steam') + ' ' + fmtPlaytimeMinutes(pt.steamMinutes));
  if (pt.saveMinutes) bits.push('存档 ' + fmtPlaytimeMinutes(pt.saveMinutes));
  if (pt.trackedMs >= 60000) bits.push('本机计时 ' + fmtPlaytimeMinutes(pt.trackedMs / 60000));
  const detail = pt.active ? '正在计时 · 关闭游戏后自动结算' : (bits.length ? bits.join(' · ') : '启动任意游戏（不限 Steam）会自动计时，也可读取 Steam 与存档时长');
  return `<div class="topic-rail-card xi-playtime-card">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><b>${ic('play', 14)} 游玩时长</b><button class="btn ghost small" data-action="xi-playtime-sync" data-id="${escAttr(g.id || '')}" title="重新读取 Steam 本地记录、存档记录和本机计时">${ic('refresh', 12)} 同步时长</button></div>
    <div style="font-size:19px;font-weight:700;margin:7px 0 3px">${esc(fmtPlaytimeMinutes(total))}</div>
    <div class="faint" style="line-height:1.55">${esc(detail)}</div>
  </div>`;
}
function renderLaunchControlHTML(g) {
  const id = (g && g.id) || '';
  if (!launchChoiceAvailable(g)) return `<button class="btn primary lg" data-action="launch" data-id="${escAttr(id)}">${ic('play', 17)} 启动游戏</button>`;
  const mode = launchModeForGame(g);
  const opt = (m, title, sub) => `<button class="launch-opt ${mode === m ? 'on' : ''}" type="button" role="menuitemradio" aria-checked="${mode === m}" data-action="launch-mode-set" data-id="${escAttr(id)}" data-mode="${m}">
      <span class="lo-main"><b>${title}</b><small>${esc(sub)}</small></span><span class="lo-check">${ic('check', 14)}</span>
    </button>`;
  return `<div class="launch-split" data-id="${escAttr(id)}">
    <button class="btn primary lg launch-main" data-action="launch" data-id="${escAttr(id)}" title="按当前记住的启动方式启动">${ic('play', 17)}<span>启动游戏</span><em class="launch-mode-tag">${mode === 'game' ? '本体' : '启动器'}</em></button>
    <button class="btn primary lg launch-more" type="button" data-action="launch-menu" data-id="${escAttr(id)}" aria-haspopup="menu" aria-expanded="false" title="选择启动方式：启动器或游戏本体（会记住选择）" aria-label="选择启动方式">${ic('down', 14)}</button>
    <div class="launch-menu" id="launchMenu" role="menu" aria-label="选择启动方式">
      <div class="lm-title">启动方式<small>自动记住你的选择</small></div>
      ${opt('launcher', '通过启动器启动', (g.launchLabel ? g.launchLabel + ' · ' : '') + launchExeBase(g.launchPath) + ' · 加载启动器环境与 Mod')}
      ${opt('game', '直接启动游戏本体', launchExeBase(g.exePath) + ' · 不经过启动器')}
      <div class="lm-note">依赖启动器加载的 Mod，只有通过启动器启动才会生效。</div>
    </div>
  </div>`;
}
function closeLaunchMenu() {
  document.querySelectorAll('.launch-menu.open').forEach(m => m.classList.remove('open'));
  document.querySelectorAll('.launch-more[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
}
function toggleLaunchMenu() {
  const menu = $('#launchMenu'); if (!menu) return;
  const open = menu.classList.contains('open');
  closeLaunchMenu();
  if (!open) {
    menu.classList.add('open');
    const btn = menu.closest('.launch-split') && menu.closest('.launch-split').querySelector('.launch-more');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }
}
function setLaunchModePref(id, mode) {
  if (!id || !['launcher', 'game'].includes(mode)) return;
  const prefs = launchModesPrefs(); prefs[id] = mode;
  try { localStorage.setItem('xi_launch_modes', JSON.stringify(prefs)); } catch {}
  closeLaunchMenu();
  document.querySelectorAll('.launch-split').forEach(sp => {
    if (sp.dataset.id !== id) return;
    const tag = sp.querySelector('.launch-mode-tag'); if (tag) tag.textContent = mode === 'game' ? '本体' : '启动器';
    sp.querySelectorAll('.launch-opt').forEach(o => { const on = o.dataset.mode === mode; o.classList.toggle('on', on); o.setAttribute('aria-checked', String(on)); });
  });
  toast('已记住启动方式：' + (mode === 'game' ? '直接启动游戏本体' : '通过启动器启动'), 'ok');
}
async function launchGame(id, btn) {
  if (!id) return;
  closeLaunchMenu();
  const g = gameById(id) || (state.topic && state.topic.game && state.topic.game.id === id ? state.topic.game : null);
  const mode = launchChoiceAvailable(g) ? launchModeForGame(g) : 'auto';
  const oldHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:13px;height:13px"></span> 正在启动…'; }
  try {
    const r = await api('/api/v2/games/' + encodeURIComponent(id) + '/launch', { method: 'POST', body: { mode } });
    if (r && r.ok) {
      toast(r.note || '已启动游戏', 'ok');
    } else {
      const code = (r && r.code) || '';
      if (code === 'ALREADY_RUNNING') toast((r && r.error) || '游戏已在运行', 'warn');
      else if (code === 'NO_EXE' || code === 'EXE_OUTSIDE' || code === 'NO_LAUNCHER') {
        toast((r && r.error) || '还没找到启动文件，请在「路径与适配」里指定加载器目录或启动 exe', 'err');
        navigateSync(hashFor('topic', id, 'adapter'));
      } else toast((r && r.error) || '启动失败：未找到可启动的程序', 'err');
    }
  } catch (e) {
    if (e.code === 'ALREADY_RUNNING') toast(e.message, 'err');
    else if (e.code === 'NO_EXE') { toast('还没找到启动文件，请在「路径与适配」里指定游戏目录或 exe', 'err'); navigateSync(hashFor('topic', id, 'adapter')); }
    else toast('启动失败：' + e.message, 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.innerHTML = oldHtml; }
  }
}

/* ------------------------------ 按需精校弹窗 ------------------------------ */
function openModal(html, opts) {
  opts = opts || {};
  const r = $('#modalRoot');
  if (state.modalCloseTimer) { clearTimeout(state.modalCloseTimer); state.modalCloseTimer = null; }
  r.classList.remove('closing');
  r.innerHTML = `<div class="modal-backdrop" data-action="close-modal"></div><div class="modal ${opts.picker ? 'game-picker' : opts.xwide ? 'xwide' : opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  r.classList.remove('hidden'); r.setAttribute('aria-hidden', 'false');
}
function closeModal(force) {
  const r = $('#modalRoot'); if (!r || r.classList.contains('hidden') || r.classList.contains('closing')) return;
  const B = state.importBox;
  if (B && B.open && !force) {
    if (B.busy) { toast('正在处理文件，请稍候…', 'warn'); return; }
    const id = B.inspect && B.inspect.id; const engine = B.engine || (B.inspect && B.inspect.engine);
    resetImportBox();
    if (id) api('/api/v2/import/discard', { method: 'POST', body: { id, engine } }).catch(() => {});
  }
  const finish = () => {
    if (state.modalCloseTimer) { clearTimeout(state.modalCloseTimer); state.modalCloseTimer = null; }
    r.classList.remove('closing');
    r.classList.add('hidden'); r.setAttribute('aria-hidden', 'true'); r.innerHTML = '';
  };
  if (state.reduceMotion) { finish(); return; }
  r.classList.add('closing');
  const modal = r.querySelector('.modal');
  let done = false;
  const end = () => { if (done) return; done = true; finish(); };
  if (modal) modal.addEventListener('animationend', ev => { if (ev.target === modal) end(); }, { once: true });
  state.modalCloseTimer = setTimeout(end, 150);
}
function calibStepsHTML(steps) {
  return steps.map((s, i) => `<div class="cal-step" style="animation-delay:${i * 70}ms"><span class="cal-step-ic ${s.status === 'ok' ? 'ok' : s.status === 'warn' ? 'warn' : s.status === 'fail' ? 'fail' : ''}">${s.status === 'ok' ? ic('check', 12) : s.status === 'warn' ? ic('warn', 12) : s.status === 'fail' ? ic('x', 12) : '·'}</span><div class="grow"><b>${esc(s.label)}</b><small>${esc(s.evidence || '')}${s.detail ? ' · ' + esc(s.detail) : ''}</small></div></div>`).join('');
}
function calibResultHTML(game, profile) {
  const ready = profile.status === 'ready';
  const statusText = ready ? '精校完成' : profile.status === 'partial' ? '还有几项待确认' : '补充确认后启用 Mod 管理';
  const questions = profile.questions || [];
  const qHtml = (!ready && questions.length) ? questions.map(q => {
    const opts = q.options || [];
    return `<div class="cal-q"><label>${esc(q.label)}</label>${opts.length ? `<select class="input" data-cal-q="${escAttr(q.id)}" style="margin-bottom:8px">${opts.map(o => `<option value="${escAttr(o)}">${esc(o)}</option>`).join('')}<option value="">跳过</option></select>` : ''}<input class="input" data-cal-manual="${escAttr(q.id)}" placeholder="或输入完整路径"></div>`;
  }).join('') : '';
  const hasSavesWarn = (profile.steps || []).some(s => s && s.id === 'saves' && s.status !== 'ok');
  return `<div class="cal-score"><div class="cal-score-num">${profile.confidence}%</div><div><b>${ready ? '已精校' : profile.status === 'partial' ? '部分精校' : '待确认'}</b><br><small>${esc(statusText)} · ${profile.source === 'deep-preset' ? '深度预设' : '本机探测'}</small></div></div>
    <div class="cal-steps" style="margin-top:8px">${calibStepsHTML(profile.steps || [])}</div>
    ${qHtml}
    ${hasSavesWarn ? `<div class="calib-banner" style="margin-top:10px"><span class="cb-icon">${ic('folder', 18)}</span><div class="grow"><b>还没找到存档目录？</b><small>可以直接粘贴存档路径，或运行游戏生成存档后再试。</small></div><button class="btn small primary" data-action="pick-save-dir" data-id="${escAttr(game.id)}">指定存档目录</button></div>` : ''}
    <div class="modal-foot"><button class="btn ghost" data-action="close-modal">稍后再精校</button>${(!ready && questions.length) ? `<button class="btn primary" data-action="calib-submit" data-id="${escAttr(game.id)}">提交确认并保存精校</button>` : `<button class="btn primary" data-action="calib-done" data-id="${escAttr(game.id)}">完成</button>`}</div>`;
}
async function runCalibration(gameId, answers) {
  if (state.calibrating) return;
  const g = gameById(gameId) || (state.topic && state.topic.game && state.topic.game.id === gameId ? state.topic.game : null);
  const name = g ? (g.short || g.name) : gameId;
  if (!answers) {
    openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">ON-DEMAND CALIBRATION</div><h3 class="modal-title">按需精校 · ${esc(name)}</h3><p class="modal-sub">正在检测本机目录与启动文件…</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="cal-progress"><span class="spinner"></span><span>正在探测安装目录、启动链、Mod 目录、加载器、存档路径…</span></div><div class="skeleton-card" style="height:140px"></div></div>`, { wide: true });
  }
  state.calibrating = true;
  let resp;
  try { resp = await api('/api/v2/games/' + encodeURIComponent(gameId) + '/calibrate', { method: 'POST', body: { answers: answers || {} } }); }
  catch (e) { state.calibrating = false; openModal(`<div class="modal-head"><div><h3 class="modal-title">精校失败</h3><p class="modal-sub">${esc(e.message)}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn" data-action="close-modal">关闭</button></div>`); return; }
  state.calibrating = false;
  const profile = resp.profile;
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">ON-DEMAND CALIBRATION</div><h3 class="modal-title">按需精校 · ${esc(name)}</h3><p class="modal-sub">${profile.status === 'ready' ? '关键项已确认。' : '确认下方项目后启用 Mod 管理。'}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body">${calibResultHTML({ id: gameId }, profile)}</div>`, { wide: true });
  await reloadBoot(true);
}
async function finishCalibration(gameId) {
  closeModal();
  await reloadBoot(true);
  if (state.nav === 'topic' && state.gameId === gameId) await renderTopic();
  else await render();
  toast('精校档案已保存到本机', 'ok');
}
function submitCalibAnswers(gameId) {
  const modal = $('#modalRoot .modal'); if (!modal) return;
  const answers = {};
  $$('[data-cal-q]', modal).forEach(sel => { const k = sel.dataset.calQ; const manual = $(`[data-cal-manual="${k}"]`, modal); const v = (manual && manual.value.trim()) || sel.value; if (v) answers[k] = v; });
  $$('[data-cal-manual]', modal).forEach(inp => { const k = inp.dataset.calManual; const v = inp.value.trim(); if (v) answers[k] = v; });
  runCalibration(gameId, answers);
}

/* ============================== 进度排行（Steam 风格） ============================== */
function renderProgressPageHTML() {
  const P = state.progress; const D = P.data;
  const head = `<div class="page">
    <div class="page-head prog-page-head">
      <div><div class="eyebrow">PROGRESS & ACHIEVEMENTS</div><h1 class="page-title">进度<em>排行</em></h1><p class="page-sub">按就绪度查看各游戏进度与 Steam 成就。</p></div>
      <div class="head-actions"><button class="btn primary" data-action="progress-refresh">${ic('refresh', 15)} 刷新进度</button><button class="btn soft" data-action="sync-steam">${ic('play', 15)} 同步 Steam</button></div>
    </div>`;
  if (P.error && !D) return head + `<div class="empty"><b>进度读取失败</b>${esc(P.error)}<div style="margin-top:14px"><button class="btn" data-action="progress-refresh">重试</button></div></div></div>`;
  if (!D) return head + `<div class="prog-loading"><span class="spinner"></span> 正在同步 Steam 清单与游戏库进度…</div></div>`;
  const T = D.totals || {};
  const acc = (D.accounts || [])[0];
  const rank = D.ranking || [];
  const top = rank.slice(0, 3);
  return head + `
    <div class="steam-stats">
      <div class="steam-stat"><span class="ss-ico">${ic('cube', 18)}</span><b>${T.games || 0}</b><small>库内游戏</small></div>
      <div class="steam-stat"><span class="ss-ico">${ic('folder', 18)}</span><b>${T.installed || 0}</b><small>本机已安装</small></div>
      <div class="steam-stat"><span class="ss-ico">${ic('shield', 18)}</span><b>${T.calibrated || 0}</b><small>已精校</small></div>
      <div class="steam-stat"><span class="ss-ico">${ic('star', 18)}</span><b>${T.modsCatalog || 0}</b><small>库内 Mod 条目</small></div>
      <div class="steam-stat"><span class="ss-ico">${ic('play', 18)}</span><b>${(D.accounts || []).length}</b><small>Steam 账号</small></div>
    </div>
    <div class="prog-layout">
      <div class="prog-rank-main">
        <div class="section-head"><div><h3 class="section-title">游戏进度排行</h3><p class="section-desc">按本机就绪度排序 · 依据安装、启动、精校与 Mod 状态</p></div><span class="pill">${rank.length} 款</span></div>
        ${top.length ? `<div class="prog-podium">${top.map((g, i) => `<button class="podium-card rank-${i + 1}" data-action="progress-open" data-id="${escAttr(g.id)}" style="--p-color:${escAttr(g.palette.primary)}">${coverImgTag(g, 'podium-cover', false)}<span class="podium-rank">${i + 1}</span><div class="podium-info"><b>${esc(g.short || g.name)}</b><small>${esc(g.typeLabel || '游戏')}</small><div class="podium-bar"><i style="width:${g.percent}%"></i></div><div class="podium-foot"><span>${g.percent}%</span><span class="pill ${g.percent >= 75 ? 'ok' : ''}">${esc((g.level && g.level.label) || '')}</span></div></div></button>`).join('')}</div>` : ''}
        <div class="prog-rank-list">
          ${rank.map((g, i) => `<div class="prog-rank-row" data-action="progress-open" data-id="${escAttr(g.id)}" role="button" tabindex="0">
            <span class="pr-rank ${i < 3 ? 'top' : ''}">${String(i + 1).padStart(2, '0')}</span>
            <div class="pr-cover">${coverImgTag(g, 'pr-cover-img', false)}</div>
            <div class="pr-main"><div class="pr-title"><b>${esc(g.short || g.name)}</b>${g.typeLabel ? `<span class="pill">${esc(g.typeLabel)}</span>` : ''}${g.installed ? '<span class="pill ok">已安装</span>' : ''}${g.calibrated ? '<span class="pill accent">已精校</span>' : ''}<span class="grow"></span><span class="pr-pct">${g.percent}%</span></div>
              <div class="pr-bar"><i style="width:${g.percent}%"></i></div>
              <div class="pr-sub"><span>${g.modCount || 0} 个 Mod 入口</span>${g.steamAppId ? `<span>Steam ${esc(String(g.steamAppId))}</span>` : ''}${g.lastPlayed ? `<span>最近启动 ${timeAgo(g.lastPlayed)}</span>` : ''}${g.sizeOnDisk ? `<span>${(g.sizeOnDisk / 1073741824).toFixed(1)} GB</span>` : ''}${((g.modSupport && g.modSupport.level === 'none') ? '<span>网游 · 无 Mod 目录</span>' : '')}</div>
            </div>
            <button class="btn small soft pr-btn" data-action="progress-open" data-id="${escAttr(g.id)}">进度成就 ${ic('arrowRight', 12)}</button>
          </div>`).join('')}
        </div>
      </div>
      <aside class="prog-side">
        <div class="soft-block steam-sync-card">
          <div class="section-head"><div><h3 class="section-title">${ic('refresh', 15)} Steam 同步</h3><p class="section-desc">读取本机 Steam 清单与目录</p></div></div>
          <div class="kv-list md-kv">
            <div class="kv"><b>Steam 目录</b><span>${(D.roots || []).map(esc).join('<br>') || '未找到'}</span></div>
            <div class="kv"><b>本机账号</b><span title="SteamID64 已做脱敏展示">${acc ? esc(String(acc.steamId64 || '').replace(/^(\d{4})\d+(\d{4})$/, '$1••••$2') || '未发现') : '未发现'}</span></div>
            <div class="kv"><b>识别 Steam 游戏</b><span>${rank.filter(x => x.steamAppId).length} 款已匹配</span></div>
            <div class="kv"><b>最近同步</b><span>${D.scannedAt ? timeAgo(D.scannedAt) : '—'}</span></div>
          </div>
          <button class="btn primary" style="width:100%;margin-top:12px" data-action="sync-steam">${ic('refresh', 15)} 重新同步 Steam 进度</button>
        </div>
        <div class="soft-block">
          <h3 class="section-title">Steam 成就怎么来？</h3>
          <p class="section-desc" style="margin:8px 0 12px">在游戏专题的「进度与成就」填写 Steam Web API Key 与 SteamID64，可读取成就清单与解锁进度；未填写时显示本机进度任务。</p>
          <ul class="prog-help"><li>成就数据来自 Steam 官方 <code>GetPlayerAchievements</code> 接口</li><li>Steam 私密资料会提示无法读取</li><li>网游仅统计安装与可启动状态</li></ul>
        </div>
      </aside>
    </div>
  </div>`;
}
async function loadProgressOverview(force) {
  const P = state.progress; if (P.loading) return;
  if (P.data && !force) { refreshLibraryProgressDOM(); if (state.nav === 'progress') { const v = $('#view'); if (v) v.innerHTML = renderProgressPageHTML(); } return; }
  P.loading = true; P.error = '';
  try { P.data = await api('/api/v2/progress/overview'); P.error = ''; }
  catch (e) { P.error = e.message || String(e); }
  P.loading = false;
  if (state.nav === 'library') refreshLibraryProgressDOM();
  if (state.nav === 'progress') { const v = $('#view'); if (v) { v.innerHTML = renderProgressPageHTML(); v.scrollTop = 0; } }
}
async function syncSteamProgress(btn) {
  if (btn) { btn.disabled = true; const old = btn.innerHTML; btn.innerHTML = '<span class="spinner" style="width:14px;height:14px"></span> 正在同步 Steam…'; try {
    const r = await api('/api/v2/steam/sync', { method: 'POST', body: {} });
    await reloadBoot(true);
    state.progress.data = null;
    if (state.nav === 'progress') await loadProgressOverview(true);
    else if (state.nav === 'library') { const v = $('#view'); if (v) { v.innerHTML = renderLibraryHTML(); afterLibraryRender(); } await loadProgressOverview(true); }
    else { await render(); }
    toast(`Steam 已同步：识别 ${r.manifestCount} 个清单，${(r.accounts || []).length} 个账号`, 'ok');
  } catch (e) { toast('Steam 同步失败：' + e.message, 'err'); } btn.disabled = false; btn.innerHTML = old; }
}

/* ============================== 拖拽 / 选择文件导入 Mod ============================== */
function importContextGameId() {
  if (state.nav === 'topic' && state.gameId) return state.gameId;
  if (state.nav === 'discover' && state.rec.tab === 'lib' && state.rec.game) return state.rec.game;
  return '';
}
function resetImportBox(patch) {
  state.importBox = Object.assign({ open: false, busy: false, busyText: '', busyPct: 0, files: [], paths: [], fileNames: [], gameId: '', inspect: null, engine: '', error: '', errorCode: '', password: '', overwrite: [], needsConfirm: false, installed: false, mode: 'folder', catalogId: '', source: '', preflight: null }, patch || {});
}
function openImportPicker() {
  const inp = $('#modFileInput'); if (!inp) return;
  inp.value = '';
  const ctx = importContextGameId();
  inp.dataset.contextGame = ctx || '';
  inp.click();
}
async function openImportForFiles(files) {
  const list = Array.from(files || []).filter(Boolean);
  if (!list.length) return;
  const ctx = importContextGameId();
  if (ctx) { startImportAnalysis(ctx, list); return; }
  resetImportBox({ open: true, files: list });
  renderImportModal();
}
function renderImportTargetListHTML() {
  const B = state.importBox;
  const games = boot.games.slice().sort((a, b) => Number(b.installed) - Number(a.installed) || Number(b.calibrated) - Number(a.calibrated) || String(a.short || a.name).localeCompare(String(b.short || b.name), 'zh-CN'));
  return `<div class="import-target-list">${games.map(g => `<button class="import-target ${B.gameId === g.id ? 'on' : ''}" data-action="import-pick-game" data-id="${escAttr(g.id)}">
    ${coverImgTag(g, '', false)}
    <span class="it-meta"><b>${esc(g.short || g.name)}</b><small>${g.installed ? '已安装' : '未安装'}${g.calibrated ? ' · 已精校' : ' · 待精校'}${g.gameDir ? ' · ' + esc(g.gameDir) : ''}</small></span>
    ${g.calibrated ? '<span class="pill ok">就绪</span>' : '<span class="pill warn">需先精校</span>'}
  </button>`).join('')}</div>`;
}
function renderImportModalInner() {
  const B = state.importBox;
  const pf = B.preflight;
  const pfHtml = pf ? `<div class="import-preflight" style="margin:10px 0;padding:12px 14px;border-radius:14px;background:rgba(121,214,255,.06);border:1px solid rgba(121,214,255,.16)"><div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b>导入前体检</b><span class="pill ${pf.ready ? 'ok' : 'warn'}">${pf.ready ? '关键项就绪' : '有需要确认的项目'}</span></div>${(pf.checks || []).map(c => `<div style="display:flex;gap:8px;font-size:12px;padding:2px 0;color:${c.ok ? 'var(--muted)' : 'var(--warn, #ffb26b)'}"><span>${c.ok ? '✓' : '!'}</span><b style="min-width:110px;font-weight:600">${esc(c.label)}</b><span>${esc(c.detail || '')}</span></div>`).join('')}</div>` : '';
  const game = gameById(B.gameId);
  let body = '', foot = '';
  if (B.busy) {
    body = `<div class="import-inspect"><div class="import-summary" style="display:flex;align-items:center;gap:9px"><span class="spinner" style="width:16px;height:16px"></span><b>${esc(B.busyText || '正在处理…')}</b></div><div class="import-progress"><i style="width:${Math.max(0, Math.min(100, B.busyPct || 0))}%"></i></div><p class="faint" style="font-size:11px;margin:0">${B.fileNames && B.fileNames.length ? '文件：' + esc(B.fileNames.slice(0, 4).join('、')) + (B.fileNames.length > 4 ? ` 等 ${B.fileNames.length} 个` : '') : ''}</p></div>`;
    foot = `<button class="btn ghost" disabled>处理中…</button>`;
  } else if (B.error) {
    const needPwd = /密码|password|encrypted|加密/i.test(B.error + ' ' + (B.errorCode || ''));
    body = `<div class="import-inspect"><div class="import-alert danger"><b>导入失败：</b>${esc(B.error)}</div>${needPwd ? `<div><label class="field-label">压缩包密码</label><input id="importPasswordInput" class="input" type="password" placeholder="输入密码后重试" value="${escAttr(B.password || '')}"></div>` : ''}<p class="faint" style="font-size:11px;line-height:1.7;margin:0">请确认文件未损坏、格式为 .zip / .7z / .rar 或普通文件；加密压缩包需要正确密码；仅解压复制文件。</p></div>`;
    foot = `<button class="btn ghost" data-action="import-cancel">${B.inspect || B.paths.length ? '取消' : '关闭'}</button>${needPwd ? `<button class="btn primary" data-action="import-retry-pwd">${ic('refresh', 14)} 带密码重试</button>` : `<button class="btn primary" data-action="import-retry-files">${ic('refresh', 14)} 重试</button>`}`;
  } else if (!B.inspect) {
    body = `<div class="import-inspect">
      <p class="import-summary">已经把 ${B.files.length} 个文件 / 文件夹加入导入队列（${esc(B.files.slice(0, 3).map(f => f._rel || f.webkitRelativePath || f.name).join('、') || '')}${B.files.length > 3 ? ' 等' : ''}）。先选择要导入到的游戏，再开始识别与安装。</p>
      <div><label class="field-label">导入到哪款游戏？</label>${renderImportTargetListHTML()}</div>
      ${B.gameId && game && !game.calibrated ? `<div class="import-alert">${esc(game.short || game.name)} 尚未精校，安装目录未确认时会被拦截。</div>` : ''}
      ${pfHtml}
      ${B.source && B.source !== 'local-import' ? `<div class="rp-note">来源：${esc(REC_SITE_NAMES[B.source] || B.source)}${B.catalogId ? ' · 目录 ID ' + esc(B.catalogId) : ''}；安装后会生成更新检查与回滚记录。</div>` : ''}
    </div>`;
    foot = `<button class="btn ghost" data-action="import-cancel">取消</button><button class="btn primary" data-action="import-confirm-target" ${B.gameId ? '' : 'disabled'}>${ic('check', 15)} 开始识别</button>`;
  } else {
    const I = B.inspect; const engine = B.engine || I.engine || 'generic'; const plan = I.plan || [];
    const warn = I.warnings || [];
    const blocked = !I.canInstall;
    const ow = B.overwrite && B.overwrite.length ? B.overwrite : null;
    const owCount = ow ? ow.length : (I.overwriteCount || 0);
    let badges = `<span class="import-badge ${I.canInstall ? 'ok' : 'err'}">${I.canInstall ? '可以安装' : '需要处理'}</span><span class="import-badge">${esc(I.type === 'generic' ? '通用导入引擎' : 'GTA VI 深度识别')}</span><span class="import-badge">${plan.length} 个文件</span><span class="import-badge">${fmtBytes(I.totalSize || 0)}</span>${owCount ? `<span class="import-badge warn">${owCount} 个覆盖</span>` : ''}`;
    let controls = '';
    if (engine === 'generic') {
      controls = `<div class="import-dir-pick"><span>放置方式</span><div class="segmented"><button class="${I.mode !== 'merge' ? 'on' : ''}" data-action="import-replan" data-mode="folder" data-dir="${I.modDirIndex || 0}">独立子文件夹</button><button class="${I.mode === 'merge' ? 'on' : ''}" data-action="import-replan" data-mode="merge" data-dir="${I.modDirIndex || 0}">合并到 Mod 目录</button></div></div>
      ${(I.modDirs || []).length > 1 ? `<div class="import-dir-pick"><span>目标 Mod 目录</span><select id="importModDirSelect">${(I.modDirs || []).map((d, i) => `<option value="${i}" ${Number(I.modDirIndex) === i ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></div>` : `<div class="import-dir-pick"><span>目标 Mod 目录</span><code style="font-size:10.5px;color:var(--muted);word-break:break-all">${esc(I.targetModDir || '—')}</code></div>`}`;
    }
    const verDisplay = I.version ? (/^v/i.test(String(I.version)) ? esc(I.version) : 'v' + esc(I.version)) : '';
    body = `<div class="import-inspect">
      <div><div class="eyebrow" style="margin-bottom:5px">${esc((I.gameName || (game && (game.short || game.name)) || ''))} · ${engine === 'gta6' ? 'GTA VI 识别计划' : '本地 Mod 识别'}</div><h3 class="modal-title" style="font-size:20px;margin:0 0 4px">${esc(I.title || I.name || '未命名 Mod')}</h3><div class="faint" style="font-size:11px">${I.author ? '作者 ' + esc(I.author) : ''}${verDisplay ? (I.author ? ' · ' : '') + verDisplay : ''}${I.originalName ? ' · ' + esc(I.originalName) : ''}</div></div>
      ${pfHtml}
      <div class="import-badges">${badges}</div>
      <p class="import-summary">${esc(I.summary || '')}</p>
      ${blocked ? `<div class="import-alert danger"><b>暂时无法安装：</b>${esc(I.blockReason || (I.missing && I.missing.length ? '缺少前置：' + I.missing.map(x => x.short || x.name).join('、') : '安装计划为空'))}</div>` : ''}
      ${I.installerDir ? `<div class="import-alert"><b>这个包自带安装器：</b>${esc(I.installerScript || 'install.bat')} 会修改游戏文件，仅复制 ${esc(I.installerMainFile || '主文件')} 不会生效。完全退出游戏后，在安装器文件夹里按 README 手动运行它。<div style="margin-top:8px"><button class="btn small primary" data-action="open-dir" data-dir="${escAttr(I.installerDir)}">${ic('folder', 14)} 打开安装器文件夹</button></div></div>` : ''}
      ${(I.missing && I.missing.length) ? `<div class="import-alert">缺少前置组件：${esc(I.missing.map(x => x.short || x.name).join('、'))}。请先在游戏专题页或前置管理里安装前置，再回来重新识别。</div>` : ''}
      ${warn.map(w => `<div class="import-alert">${esc(w)}</div>`).join('')}
      ${controls}
      ${owCount ? `<div class="import-alert"><b>将覆盖 ${owCount} 个已有文件。</b> 安装前会备份到 <code>data/v2/import-backups/</code>。</div>${ow ? `<div class="import-plan">${ow.slice(0, 30).map(o => `<div class="import-plan-row"><span class="ip-dest">${esc(o.destRel || o.path || '')}</span><span class="ip-ow">已有文件</span></div>`).join('')}</div>` : ''}` : ''}
      <div><label class="field-label">安装计划 · 将写入 ${plan.length} 个文件${I.skipped && I.skipped.length ? `（跳过 ${I.skipped.length} 个安装器 / 嵌套压缩包）` : ''}</label><div class="import-plan">${plan.slice(0, 120).map(p => `<div class="import-plan-row"><span class="ip-dest" title="${escAttr(p.destAbs || p.destRel)}">${esc(p.destRel || p.dest || '')}</span>${p.exists ? '<span class="ip-ow">覆盖</span>' : ''}<span class="ip-size">${fmtBytes(p.size || 0)}</span></div>`).join('')}${plan.length > 120 ? `<div class="import-plan-row"><span class="ip-dest faint">…还有 ${plan.length - 120} 个文件</span></div>` : ''}${!plan.length ? '<div class="import-plan-row"><span class="ip-dest faint">没有可执行的文件</span></div>' : ''}</div></div>
      <p class="faint" style="font-size:10.5px;line-height:1.6;margin:0">${engine === 'gta6' ? '按 VODKA 目录生成安装计划。' : '仅复制 Mod 文件，已跳过可执行文件。'}</p>
    </div>`;
    foot = `<button class="btn ghost" data-action="import-cancel">取消</button>${blocked ? (I.installerDir ? `<button class="btn primary" data-action="open-dir" data-dir="${escAttr(I.installerDir)}">${ic('folder', 15)} 打开安装器文件夹</button>` : (engine === 'generic' ? `<button class="btn primary" data-action="import-goto-calibrate" data-id="${escAttr(B.gameId)}">${ic('shield', 15)} 去完成按需精校</button>` : '')) : `<button class="btn primary ${owCount ? 'warn' : ''}" data-action="import-install" data-confirm="${owCount ? '1' : '0'}">${ic(owCount ? 'shield' : 'check', 15)} ${owCount ? '备份并覆盖安装' : '安装到游戏'}</button>`}`;
  }
  return `<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">IMPORT MOD · 拖入 / 选择文件</div><h3 class="modal-title">导入 Mod${game ? ' · ' + esc(game.short || game.name) : ''}</h3><p class="modal-sub">识别压缩包后生成安装计划，覆盖前自动备份。</p></div><button class="modal-close" data-action="import-cancel">${ic('x', 16)}</button></div><div class="modal-body">${body}</div><div class="modal-foot">${foot}</div>`;
}
function renderImportModal() {
  const root = $('#modalRoot'); if (!root) return;
  if (state.importBox.open) {
    if (root.classList.contains('hidden')) openModal(renderImportModalInner(), { wide: true });
    else { const m = root.querySelector('.modal'); if (m) m.innerHTML = renderImportModalInner(); else openModal(renderImportModalInner(), { wide: true }); }
  } else if (!root.classList.contains('hidden')) closeModal();
  // 重新绑定 select 变更
  const sel = $('#importModDirSelect'); if (sel) sel.addEventListener('change', () => { replanImport({ modDirIndex: Number(sel.value) }); });
}
function uploadOneFile(file, rel, onProgress, batch) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const q = 'name=' + encodeURIComponent(file.name || 'mod-file') + (rel ? '&rel=' + encodeURIComponent(rel) : '') + (batch ? '&batch=' + encodeURIComponent(batch) : '');
    xhr.open('POST', '/api/upload?' + q);
    xhr.setRequestHeader('X-XI-Token', xiToken());
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');
    xhr.upload.onprogress = ev => { if (ev.lengthComputable) onProgress(ev.loaded, ev.total); };
    xhr.onload = () => { let j = null; try { j = JSON.parse(xhr.responseText); } catch {} if (xhr.status >= 200 && xhr.status < 300 && j && j.ok) resolve(j); else reject(new Error((j && j.error) || ('上传失败（HTTP ' + xhr.status + '）'))); };
    xhr.onerror = () => reject(new Error('上传失败：无法连接本地服务'));
    xhr.ontimeout = () => reject(new Error('上传超时'));
    xhr.send(file);
  });
}
async function startImportAnalysis(gameId, files, meta) {
  const list = Array.from(files || []).filter(Boolean);
  if (!gameId || !list.length) return;
  meta = meta || {};
  resetImportBox({ open: true, busy: true, gameId, files: list, fileNames: list.map(f => f._rel || f.webkitRelativePath || f.name), busyText: '正在上传文件…', busyPct: 0, catalogId: meta.catalogId || '', source: meta.source || '' });
  const B = state.importBox;
  renderImportModal();
  api('/api/v2/import/preflight', { method: 'POST', body: { gameId, filename: list[0].name || '', catalogId: B.catalogId, source: B.source || 'local-import' } }).then(pf => { B.preflight = pf; if (B.open && !B.busy) renderImportModal(); else if (B.open && B.inspect) renderImportModal(); }).catch(() => {});
  try {
    const total = Math.max(1, list.reduce((s, f) => s + (f.size || 1), 0));
    const folderBatch = list.length > 1 || list.some(f => { const rel = String(f._rel || f.webkitRelativePath || ''); return rel.includes('/'); });
    const batchId = 'imp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
    let done = 0; const paths = []; let batchDir = '';
    for (let i = 0; i < list.length; i++) {
      const f = list[i]; const rel = f._rel || f.webkitRelativePath || '';
      const r = await uploadOneFile(f, rel, (loaded, tot) => {
        const pct = Math.min(99, Math.round(((done + (tot ? loaded / tot * (f.size || 1) : 0)) / total) * 100));
        state.importBox.busyPct = pct; const bar = $('#modalRoot .import-progress i'); if (bar) bar.style.width = pct + '%';
      }, (folderBatch || list.length > 1) ? batchId : '');
      done += (f.size || 1); paths.push(r.path); if (!batchDir && r.batchDir) batchDir = r.batchDir;
    }
    /* 文件夹 / 多文件：把整个上传批次目录交给导入器，保留相对目录层级；单个压缩包仍按压缩包解压 */
    const analyzePaths = (folderBatch && batchDir) ? [batchDir] : paths;
    B.paths = analyzePaths; B.busyText = '正在解压并识别 Mod 内容…'; B.busyPct = 98; renderImportModal();
    const r = await api('/api/v2/import/analyze', { method: 'POST', body: { gameId, paths: analyzePaths, mode: B.mode || 'folder', password: B.password || '', catalogId: B.catalogId || '', source: B.source || 'local-import' } });
    B.engine = r.engine; B.inspect = r.inspection; B.busy = false; B.busyPct = 100; B.error = ''; B.overwrite = []; renderImportModal();
  } catch (e) {
    B.busy = false; B.error = e.message || String(e); B.errorCode = e.code || ''; renderImportModal();
  }
}
async function retryImportWithPassword() {
  const B = state.importBox; const inp = $('#importPasswordInput'); if (inp) B.password = inp.value;
  if (!B.paths || !B.paths.length) { if (B.files && B.files.length) startImportAnalysis(B.gameId, B.files); return; }
  B.busy = true; B.busyText = '正在用密码解压并识别…'; B.busyPct = 92; B.error = ''; renderImportModal();
  try { const r = await api('/api/v2/import/analyze', { method: 'POST', body: { gameId: B.gameId, paths: B.paths, mode: B.mode || 'folder', password: B.password || '' } }); B.engine = r.engine; B.inspect = r.inspection; B.busy = false; renderImportModal(); }
  catch (e) { B.busy = false; B.error = e.message || String(e); B.errorCode = e.code || ''; renderImportModal(); }
}
async function replanImport(patch) {
  const B = state.importBox; if (!B.inspect || B.busy) return;
  B.busy = true; B.busyText = '正在更新安装计划…'; renderImportModal();
  try { const r = await api('/api/v2/import/replan', { method: 'POST', body: { id: B.inspect.id, engine: B.engine || B.inspect.engine, mode: patch.mode || B.inspect.mode || 'folder', modDirIndex: patch.modDirIndex != null ? patch.modDirIndex : (B.inspect.modDirIndex || 0) } }); B.inspect = r.inspection; B.engine = r.engine || B.engine; B.busy = false; B.overwrite = []; B.needsConfirm = false; renderImportModal(); }
  catch (e) { B.busy = false; B.error = e.message || String(e); renderImportModal(); }
}
async function doImportInstall(confirmOverwrite) {
  const B = state.importBox; if (!B.inspect || B.busy) return;
  B.busy = true; B.busyText = confirmOverwrite ? '正在备份原文件并覆盖安装…' : '正在安装 Mod 到游戏目录…'; B.busyPct = 100; B.error = ''; renderImportModal();
  try {
    const r = await api('/api/v2/import/install', { method: 'POST', body: { id: B.inspect.id, engine: B.engine || B.inspect.engine || 'generic', confirmOverwrite: !!confirmOverwrite, catalogId: B.catalogId || '', source: B.source || 'local-import' } });
    B.installed = true; B.busy = false; B.inspect = null; B.open = false; closeModal();
    toast(`安装完成：写入 ${r.installed || r.record && r.record.files || 0} 个文件${r.backups ? `，已备份 ${r.backups} 个原文件` : ''}`, 'ok');
    await reloadBoot(true);
    if (state.nav === 'library') await loadProgressOverview(true);
    await render();
  } catch (e) {
    B.busy = false;
    const raw = e.raw || {};
    if (e.code === 'OVERWRITE_CONFIRM_REQUIRED' || raw.code === 'OVERWRITE_CONFIRM_REQUIRED') {
      B.overwrite = raw.overwrites || e.overwrites || []; B.needsConfirm = true;
      if (raw.inspection) B.inspect = raw.inspection;
      toast('发现同名文件：请确认后备份并覆盖', 'warn'); renderImportModal(); return;
    }
    B.error = e.message || String(e); B.errorCode = e.code || ''; renderImportModal();
  }
}
async function cancelImport() {
  const B = state.importBox;
  if (B.busy) { toast('正在处理文件，请稍候…', 'warn'); return; }
  const id = B.inspect && B.inspect.id; const engine = B.engine || (B.inspect && B.inspect.engine);
  resetImportBox();
  closeModal(true);
  if (id) { try { await api('/api/v2/import/discard', { method: 'POST', body: { id, engine } }); } catch {} }
}
async function filesFromDataTransfer(dt) {
  const items = dt && dt.items ? Array.from(dt.items) : [];
  const entries = [];
  for (const it of items) { if (it.kind === 'file' && it.webkitGetAsEntry) { const en = it.webkitGetAsEntry(); if (en) entries.push(en); } }
  const out = [];
  const readAll = async dirEntry => {
    const reader = dirEntry.createReader();
    let batch = [];
    while (true) { const res = await new Promise(resolve => reader.readEntries(v => resolve(v || []), () => resolve([]))); if (!res.length) break; batch = batch.concat(Array.from(res)); }
    return batch;
  };
  const walkEntry = async (en, prefix) => {
    if (en.isFile) {
      const file = await new Promise((resolve, reject) => en.file(resolve, reject));
      try { Object.defineProperty(file, '_rel', { value: (prefix ? prefix + '/' : '') + en.name, configurable: true }); } catch { file._rel = (prefix ? prefix + '/' : '') + en.name; }
      out.push(file);
    } else if (en.isDirectory) {
      const children = await readAll(en);
      for (const c of children) await walkEntry(c, (prefix ? prefix + '/' : '') + en.name);
    }
  };
  if (entries.length) { for (const en of entries) await walkEntry(en, ''); if (out.length) return out; }
  return Array.from(dt && dt.files ? dt.files : []).map(f => { try { if (f.webkitRelativePath) Object.defineProperty(f, '_rel', { value: f.webkitRelativePath, configurable: true }); } catch {} return f; });
}
function showDropOverlay(show) { const o = $('#dropOverlay'); if (o) { o.classList.toggle('show', !!show); o.setAttribute('aria-hidden', show ? 'false' : 'true'); } }
let __dragDepth = 0;
function initImportDnD() {
  window.addEventListener('dragenter', ev => { if (state.nav === 'downloads') return; if (!ev.dataTransfer || !Array.from(ev.dataTransfer.types || []).includes('Files')) return; ev.preventDefault(); __dragDepth++; showDropOverlay(true); });
  window.addEventListener('dragover', ev => { if (state.nav === 'downloads') return; if (!ev.dataTransfer || !Array.from(ev.dataTransfer.types || []).includes('Files')) return; ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', ev => { if (state.nav === 'downloads') return; if (!ev.dataTransfer || !Array.from(ev.dataTransfer.types || []).includes('Files')) return; __dragDepth = Math.max(0, __dragDepth - 1); if (__dragDepth === 0) showDropOverlay(false); });
  window.addEventListener('drop', async ev => {
    if (state.nav === 'downloads') return;
    if (!ev.dataTransfer || !Array.from(ev.dataTransfer.types || []).includes('Files')) return;
    ev.preventDefault(); ev.stopPropagation(); __dragDepth = 0; showDropOverlay(false);
    try {
      const files = await filesFromDataTransfer(ev.dataTransfer);
      if (!files.length) { toast('没有读取到文件或文件夹，请改用页面上的选择文件按钮', 'warn'); return; }
      await openImportForFiles(files);
    } catch (e) {
      toast('导入文件读取失败：' + ((e && e.message) || e), 'err');
    }
  });
}

/* ============================== 手柄全界面导航（DS5 / Xbox / 通用） ============================== */
function gpFocusables() {
  const paletteOpen = state.paletteOpen;
  const modal = $('#modalRoot');
  const modalOpen = modal && !modal.classList.contains('hidden');
  const root = paletteOpen ? $('#paletteRoot') : (modalOpen ? modal.querySelector('.modal') || modal : null);
  const sel = 'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), .game-card, .rec-card';
  let list;
  if (root) list = Array.from(root.querySelectorAll(sel));
  else {
    list = [];
    const head = document.querySelector('.site-head'); if (head) list.push(...head.querySelectorAll(sel));
    const v = $('#view'); if (v) list.push(...v.querySelectorAll(sel));
  }
  return list.filter(el => {
    if (el.closest('[hidden]')) return false;
    if (el.closest('.modal-root.hidden')) return false;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 2 && r.height > 2;
  });
}
function gpClearFocus() { $$('.gp-focus').forEach(e => e.classList.remove('gp-focus')); state.gp.focusEl = null; }
function gpSetFocus(el, scroll) {
  if (!el) return;
  $$('.gp-focus').forEach(e => { if (e !== el) e.classList.remove('gp-focus'); });
  state.gp.focusEl = el; el.classList.add('gp-focus');
  try { el.focus({ preventScroll: true }); } catch {}
  if (scroll !== false) { try { el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: state.reduceMotion ? 'auto' : 'smooth' }); } catch {} }
}
function gpScopeRoot() {
  if (state.paletteOpen) return $('#paletteRoot');
  const m = $('#modalRoot'); if (m && !m.classList.contains('hidden')) return m.querySelector('.modal') || m;
  return null;
}
function gpMoveFocus(dx, dy) {
  const items = gpFocusables(); if (!items.length) return;
  let cur = state.gp.focusEl;
  if (!cur || !document.contains(cur) || !cur.getBoundingClientRect().width) {
    const active = document.activeElement;
    const scope = gpScopeRoot();
    if (active && items.includes(active) && (!scope || scope.contains(active))) cur = active;
  }
  if (!cur) {
    const scope = gpScopeRoot();
    const first = scope ? (items.find(e => e.matches('.btn.primary,.btn.warn')) || items[0]) : (items.find(e => e.classList.contains('game-card') || e.classList.contains('rec-card')) || items[0]);
    gpSetFocus(first, false); return;
  }
  const cr = cur.getBoundingClientRect();
  const cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
  let best = null, bestScore = Infinity;
  for (const el of items) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const ex = r.left + r.width / 2, ey = r.top + r.height / 2;
    const ddx = ex - cx, ddy = ey - cy;
    const primary = dx !== 0 ? ddx * dx : ddy * dy;
    if (primary <= 4) continue;
    const perp = dx !== 0 ? Math.abs(ddy) : Math.abs(ddx);
    // 同方向的元素优先：主方向距离 + 垂直偏移惩罚（避免跳到很远的不同栏目）
    const score = primary + perp * 2.4;
    if (score < bestScore) { bestScore = score; best = el; }
  }
  if (best) gpSetFocus(best);
}
function gpActivate(el) {
  if (!el) { gpMoveFocus(0, 0); return; }
  if (el.tagName === 'SELECT') {
    if (el.options && el.options.length) { el.selectedIndex = (el.selectedIndex + 1) % el.options.length; el.dispatchEvent(new Event('change', { bubbles: true })); if (state.gp.connected) gpToast('已切换：' + el.options[el.selectedIndex].textContent); }
    return;
  }
  if (el.tagName === 'INPUT' && el.type === 'range') { el.dispatchEvent(new Event('change', { bubbles: true })); return; }
  el.click();
}
function gpToast(msg) {
  const t = $('#gpToast'); if (!t) return;
  t.textContent = msg; t.classList.add('show');
  clearTimeout(gpToast._t); gpToast._t = setTimeout(() => t.classList.remove('show'), 2200);
}
function hideGpHud() { const h = $('#gpHud'); if (h) h.classList.remove('show'); }
function showGpHud(show) { const h = $('#gpHud'); if (h) h.classList.toggle('show', !!show); }
function gpScrollBy(dy) {
  const scope = gpScopeRoot();
  const cont = scope ? (scope.matches('.modal') ? scope.querySelector('.modal-body') || scope : scope) : $('#view') || document.scrollingElement;
  if (!cont) return;
  // 手柄右摇杆需要按住连续滚动，直接按帧累加比反复启动 smooth 动画更顺滑
  cont.scrollTop += dy;
}
function gpSwitchNav(dir) {
  const order = ['library', 'discover', 'downloads', 'ai', 'settings'];
  const i = Math.max(0, order.indexOf(state.nav));
  const next = order[(i + dir + order.length) % order.length];
  gpClearFocus(); navigate('#/' + next); gpToast('切换到 · ' + ({ library: '游戏库', discover: 'Mod 浏览', downloads: '下载', ai: 'AI 助手', settings: '设置' }[next]));
}
function initGamepad() {
  state.gp.supported = !!(navigator.getGamepads);
  let enabledPref = true;
  try { if (localStorage.getItem('vi_gamepad') === '0') enabledPref = false; } catch {}
  if (boot.settings && boot.settings.gamepad === false) enabledPref = false;
  state.gp.enabled = enabledPref;
  try { state.gp.virtualCursor = localStorage.getItem('xi_gp_cursor') === '1'; if (state.gp.virtualCursor) { state.gp.cursorX = innerWidth / 2; state.gp.cursorY = innerHeight / 2; } } catch {}
  if (state.gp.virtualCursor) { const c = $('#xiGpCursor'); if (c) { c.classList.add('on'); c.style.left = state.gp.cursorX + 'px'; c.style.top = state.gp.cursorY + 'px'; } }
  if (!state.gp.supported) return;
  window.addEventListener('gamepadconnected', ev => { const gp = ev.gamepad; state.gp.connected = true; state.gp.id = gp.id || '手柄'; if (state.gp.enabled) { showGpHud(true); gpToast('已连接手柄：' + (gp.id || '手柄')); } const s = $('#gpSettingStatus'); if (s) s.textContent = '已连接：' + (gp.id || '手柄'); });
  window.addEventListener('gamepaddisconnected', () => { state.gp.connected = false; state.gp.id = ''; gpClearFocus(); hideGpHud(); gpToast('手柄已断开'); const s = $('#gpSettingStatus'); if (s) s.textContent = '等待手柄连接…'; });
  // 2.3.2：无手柄时降低空转频率（约 4 次/秒），有手柄时 30fps，虚拟指针 60fps，后台标签页不执行
  let gpLastFrame = 0;
  const frame = ts => {
    const interval = state.gp.connected ? (state.gp.virtualCursor ? 16 : 33) : 240;
    if (!document.hidden && (ts - gpLastFrame) >= interval) {
      gpLastFrame = ts;
      try { gpTick(); } catch {}
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function gpTick() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null; for (const g of gps) { if (g && g.connected) { gp = g; break; } }
  const G = state.gp;
  if (!!gp !== !!G.connected) {
    G.connected = !!gp; G.id = gp ? (gp.id || '手柄') : '';
    if (G.connected && G.enabled) { showGpHud(true); gpToast('手柄已就绪'); } else hideGpHud();
    const s = $('#gpSettingStatus'); if (s) s.textContent = G.connected ? '已连接：' + (G.id || '手柄') : (navigator.getGamepads ? '等待手柄连接…' : '浏览器不支持');
  }
  if (!gp || !G.enabled) { if (!G.enabled) hideGpHud(); G.prev = []; return; }
  if (!document.hasFocus()) { G.dir = ''; G.prev = []; return; }
  showGpHud(true);
  const btns = gp.buttons || [];
  const b = i => !!(btns[i] && (btns[i].pressed || btns[i].value > 0.5));
  const prev = G.prev || [];
  const pressed = i => b(i) && !prev[i];
  // 欢迎幻灯片打开时：A / Start 翻页，B 跳过（优先拦截，避免误触底层界面）
  const welcomeEl = $('#xiWelcome');
  if (welcomeEl && welcomeEl.classList.contains('open')) {
    if (pressed(xiGpBind('confirm')) || pressed(9)) xiAdvanceWelcome();
    else if (pressed(xiGpBind('back'))) xiCloseWelcome();
    G.prev = btns.map(x => !!(x && (x.pressed || x.value > 0.5)));
    return;
  }
  // 手柄改键：捕获模式下按下任意新按键即绑定
  if (G.capture) {
    for (let i = 0; i < btns.length; i++) { if (pressed(i)) { const mp = xiGpMap(); mp[G.capture] = i; try { localStorage.setItem('xi_gp_map', JSON.stringify(mp)); } catch {} const act = G.capture; G.capture = ''; gpToast(`已绑定：${(XI_GP_ACTIONS.find(x => x[0] === act) || [act])[1]} → 手柄键 #${i}`); if (!$('#modalRoot').classList.contains('hidden')) openGpRemapModal(); G.prev = btns.map(x => !!(x && (x.pressed || x.value > 0.5))); return; } }
  }
  // 组合键：LB+RB 命令面板 / LT+RT 开关虚拟指针 / L3+R3 回游戏库
  const nowMs = performance.now();
  const lbHeld = b(4), rbHeld = b(5), ltHeld = b(6), rtHeld = b(7), l3Held = b(10), r3Held = b(11);
  let comboUsed = false;
  if (lbHeld && rbHeld) { if (!G._comboLB) { G._comboLB = true; comboUsed = true; if (state.paletteOpen) closePalette(); else openPalette(); gpToast('组合键 · 命令面板'); } }
  else G._comboLB = false;
  if (ltHeld && rtHeld) { if (!G._comboLT) { G._comboLT = true; comboUsed = true; xiToggleVirtualCursor(); } }
  else G._comboLT = false;
  if (l3Held && r3Held) { if (!G._comboL3) { G._comboL3 = true; comboUsed = true; state.paletteOpen && closePalette(); gpClearFocus(); navigate('#/library'); gpToast('组合键 · 返回游戏库'); } }
  else G._comboL3 = false;
  if (comboUsed) { G.prev = btns.map(x => !!(x && (x.pressed || x.value > 0.5))); return; }
  // DS5 / DualSense 触控板：优先读取浏览器暴露的触控点做手势，再退化为触控板按压键 #17
  {
    const tp = (gp.touchpads && gp.touchpads[0]) || gp.touchpad || null;
    const pts = tp && (tp.touchPoints || tp.touches || tp.points) || (gp.touchpadTouches || null);
    if (pts && pts.length) {
      const p = pts[0]; const x = Number(p.x != null ? p.x : p.clientX) || 0, y = Number(p.y != null ? p.y : p.clientY) || 0;
      if (!G._touchActive) { G._touchActive = true; G._touchStart = { x, y, t: nowMs }; }
      G._touchLast = { x, y };
      G.prev = btns.map(x => !!(x && (x.pressed || x.value > 0.5)));
      return;
    } else if (G._touchActive) {
      G._touchActive = false; const dx = (G._touchLast ? G._touchLast.x : 0) - G._touchStart.x, dy = (G._touchLast ? G._touchLast.y : 0) - G._touchStart.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 0.12) xiGpRunTouchGesture(Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      else xiGpRunTouchGesture('tap');
      G.prev = btns.map(x => !!(x && (x.pressed || x.value > 0.5)));
      return;
    }
    if (pressed(17)) xiGpRunTouchGesture('tap');
  }
  // 模态窗刚打开时，自动把焦点移到弹窗内
  const nowModal = !!(gpScopeRoot() && $('#modalRoot') && !$('#modalRoot').classList.contains('hidden'));
  if (nowModal && !G.modalWasOpen) { const items = gpFocusables(); if (items.length) gpSetFocus(items.find(e => e.matches('.btn.primary,.btn.warn')) || items[0], false); }
  if (!nowModal && G.modalWasOpen) gpClearFocus();
  G.modalWasOpen = nowModal;
  // 焦点校验：移除已消失的 DOM 元素
  if (G.focusEl && !document.contains(G.focusEl)) gpClearFocus();
  // 方向键 / 左摇杆
  const ax = gp.axes || [];
  const lx = ax[0] || 0, ly = ax[1] || 0;
  let dx = 0, dy = 0;
  if (b(xiGpBind('left')) || (Math.abs(lx) > 0.55 && Math.abs(lx) > Math.abs(ly))) dx = -1;
  else if (b(xiGpBind('right')) || (Math.abs(lx) > 0.55 && Math.abs(lx) >= Math.abs(ly))) dx = 1;
  else if (b(xiGpBind('up')) || (Math.abs(ly) > 0.55 && Math.abs(ly) > Math.abs(lx))) dy = -1;
  else if (b(xiGpBind('down')) || (Math.abs(ly) > 0.55 && Math.abs(ly) >= Math.abs(lx))) dy = 1;
  const dirKey = dx ? (dx < 0 ? 'l' : 'r') : dy ? (dy < 0 ? 'u' : 'd') : '';
  const now = performance.now();
  if (dirKey) {
    const isFirst = dirKey !== G.dir;
    if (isFirst) { G.dir = dirKey; G.nextRepeat = now + 380; }
    const fire = isFirst || now >= G.nextRepeat;
    if (fire) {
      if (!isFirst) G.nextRepeat = now + 115;
      const fe = G.focusEl;
      if (fe && fe.tagName === 'INPUT' && fe.type === 'range' && dx !== 0) {
        const step = (Number(fe.step) || 1) * 5;
        const min = Number(fe.min) || 0; const max = Number(fe.max) || 100;
        fe.value = String(Math.max(min, Math.min(max, (Number(fe.value) || 0) + dx * step)));
        fe.dispatchEvent(new Event('input', { bubbles: true }));
        fe.dispatchEvent(new Event('change', { bubbles: true }));
      } else gpMoveFocus(dx, dy);
    }
  } else { G.dir = ''; G.nextRepeat = 0; }
  // 右摇杆：开启虚拟鼠标指针时移动指针，否则滚动页面
  const rx = ax[2] || 0, ry = ax[3] || 0;
  if (G.virtualCursor) {
    let moved = false;
    if (Math.abs(rx) > 0.14 || Math.abs(ry) > 0.14) { G.cursorX += rx * 15; G.cursorY += ry * 15; moved = true; }
    if (moved) xiDrawGpCursor();
  } else if (Math.abs(ry) > 0.18) gpScrollBy(ry * 19);
  else if (Math.abs(rx) > 0.2) { const cont = gpScopeRoot() ? gpScopeRoot().querySelector('.modal-body') : $('#view'); if (cont) cont.scrollLeft += rx * 16; }
  // A 确认（虚拟指针模式下点击指针下的控件）
  if (pressed(xiGpBind('confirm'))) { if (G.virtualCursor) gpVirtualClick(); else gpActivate(G.focusEl || (gpFocusables()[0])); }
  // B 返回
  if (pressed(xiGpBind('back'))) {
    if (state.paletteOpen) closePalette();
    else if (!$('#modalRoot').classList.contains('hidden')) closeModal();
    else if (state.nav === 'topic') navigate('#/library');
    else if (state.nav !== 'library') navigate('#/library');
    else gpClearFocus();
  }
  // X 收藏
  if (pressed(xiGpBind('fav'))) {
    const el = G.focusEl;
    const recCard = el && el.closest ? el.closest('.rec-card') : null;
    const gameCard = el && el.closest ? el.closest('.game-card') : null;
    if (state.rec.selectedId && state.nav === 'discover' && state.rec.tab === 'lib') { toggleRecFavorite(state.rec.selectedId); }
    else if (recCard && recCard.dataset.id) { toggleRecFavorite(recCard.dataset.id); }
    else if (gameCard && gameCard.dataset.id) { toggleGameFavorite(gameCard.dataset.id); }
    else if (state.nav === 'topic' && state.gameId) { toggleGameFavorite(state.gameId); }
  }
  // Y 搜索
  if (pressed(xiGpBind('search'))) { if (state.paletteOpen) closePalette(); else openPalette(); }
  // LB / RB 切换顶部栏目
  if (pressed(xiGpBind('prev')) && !nowModal) gpSwitchNav(-1);
  if (pressed(xiGpBind('next')) && !nowModal) gpSwitchNav(1);
  // LT 上翻 / RT 下翻（单按，不是组合键）
  if (b(6)) gpScrollBy(-34);
  if (b(7)) gpScrollBy(34);
  if (G.virtualCursor) xiDrawGpCursor();
  G.prev = btns.map(x => !!(x && (x.pressed || x.value > 0.5)));
}

/* ============================== Mod 推荐（库内优先 + 全网搜索） ============================== */
const REC_SITE_NAMES = { libertycity: 'LibertyCity', github: 'GitHub', web: '网页聚合', nexus: 'Nexus Mods', moddb: 'ModDB', curse: 'CurseForge', thunderstore: 'Thunderstore', modrinth: 'Modrinth', gamebanana: 'GameBanana', gta6mod: 'GTA6MOD 中文社区', '3dm': '3DM MOD站', modio: 'mod.io', steam: 'Steam 创意工坊', itch: 'itch.io' };
/* 全游戏统一主分类（参考 Nexus Mods 的“主分类 + 标签”层级，界面与文案为自研） */
const REC_GROUPS = [
  { key: 'gameplay', label: '玩法与机制', short: '玩法', desc: '战斗手感 · 难度 · 任务 · 经济' },
  { key: 'characters', label: '角色与装备', short: '角色', desc: '角色 · 服装 · 武器 · 动作' },
  { key: 'world', label: '世界与载具', short: '世界', desc: '地图 · 场景 · 天气 · 载具' },
  { key: 'visuals', label: '画面与音频', short: '画面', desc: '画质光影 · 纹理模型 · 音效' },
  { key: 'interface', label: '界面与本地化', short: '界面', desc: 'HUD · 字体 · 翻译 · 按键' },
  { key: 'tools', label: '工具与框架', short: '工具', desc: '框架 · 管理器 · 修改器 · 存档' },
  { key: 'fixes', label: '修复与优化', short: '修复', desc: 'Bug 修复 · 兼容 · 性能优化' },
  { key: 'content', label: '内容扩展', short: '扩展', desc: '大型扩展 · 新内容 · 整合包' },
];
const REC_GROUP_MAP = Object.fromEntries(REC_GROUPS.map((g, i) => [g.key, Object.assign({ idx: String(i + 1).padStart(2, '0') }, g)]));
/* 外部来源登记：能免 Key 抓取的显示真实条数；需要账号/Key 或当前网络不可达的如实标为“待接入”，不伪造条目 */
const REC_SOURCE_REGISTRY = [
  { key: 'libertycity', label: 'LibertyCity', note: 'GTA VI 社区目录', integrated: true },
  { key: 'github', label: 'GitHub', note: '开源项目 / Release', integrated: true },
  { key: 'thunderstore', label: 'Thunderstore', note: '多游戏 Mod 平台', integrated: true },
  { key: 'modrinth', label: 'Modrinth', note: 'Minecraft / 跨游戏', integrated: true },
  { key: 'gamebanana', label: 'GameBanana', note: '多游戏社区目录', integrated: true },
  { key: 'gta6mod', label: 'GTA6MOD 中文社区', note: 'gta6mod.cc · GTA6 中文 Mod 社区', integrated: true },
  { key: '3dm', label: '3DM MOD站', note: 'mod.3dmgame.com · 约 18 万条公开目录 · 实时搜索', integrated: true },
  { key: 'nexus', label: 'Nexus Mods', note: '官方 GraphQL 公开目录 · 已匿名接入', integrated: true },
  { key: 'curse', label: 'CurseForge', note: '需个人 API Key' },
  { key: 'moddb', label: 'ModDB', note: '网页人机验证拦截', integrated: true },
  { key: 'modio', label: 'mod.io', note: '需 API Key' },
  { key: 'steam', label: 'Steam 创意工坊', note: '配置免费 Steam Web API Key 后可同步；未开启工坊的游戏自动跳过' },
];
function recSiteBadge(it) { const s = String(it.source || it.site || 'other').toLowerCase(); const label = REC_SITE_NAMES[s] || it.sourceLabel || it.siteName || s; return `<span class="site-badge ${escAttr(s)}">${esc(label)}</span>`; }
function recGameLabel(id) { if (!id) return '全部游戏'; const g = gameById(id); return g ? (g.short || g.name) : id; }
function recSourceLabel(s) { return s === 'all' ? '全部来源' : (REC_SITE_NAMES[s] || s); }
function parseCustomSources() {
  try {
    const raw = (boot.settings && boot.settings.customSources) || '';
    const arr = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(arr)) return [];
    return arr.filter(x => x && /^https?:\/\//i.test(String(x.url || ''))).map((x, i) => ({ id: String(x.id || ('cs' + i)), name: String(x.name || '自定义来源').slice(0, 40), url: String(x.url).trim().slice(0, 1000) })).slice(0, 24);
  } catch { return []; }
}
async function saveCustomSources(list) { return saveSetting({ customSources: JSON.stringify(list) }); }
function customSourceTargetUrl(src, q) {
  let url = String(src.url || '');
  const query = String(q || '').trim();
  const hasQ = /\{q\}|%s/i.test(url);
  if (hasQ) { if (!query) return ''; url = url.replace(/\{q\}/gi, encodeURIComponent(query)).replace(/%s/gi, encodeURIComponent(query)); }
  return /^https?:\/\//i.test(url) ? url : '';
}
async function openCustomSource(id) {
  const src = parseCustomSources().find(x => x.id === id); if (!src) { toast('这个自定义来源已不存在', 'err'); return; }
  const q = ((state.discover && state.discover.q) || ($('#discQ') && $('#discQ').value.trim()) || ($('#recQ') && $('#recQ').value.trim()) || '');
  const url = customSourceTargetUrl(src, q);
  if (!url) { toast('先在搜索框输入关键词，再点这个自定义来源', 'warn'); return; }
  try { await api('/api/open-url', { method: 'POST', body: { url } }); toast('已用系统浏览器打开：' + src.name, 'ok'); }
  catch (e) { toast('打开失败：' + e.message, 'err'); }
}
function openCustomSourcesModal() {
  const list = parseCustomSources();
  const rows = list.length ? list.map(s => `<div class="cs-row"><span class="cs-row-ic">${ic('globe', 15)}</span><div class="cs-row-main"><b>${esc(s.name)}</b><small>${esc(s.url)}${/\{q\}|%s/i.test(s.url) ? ' · 支持搜索关键词' : ' · 固定链接'}</small></div><button class="btn small ghost" data-action="custom-source-open" data-id="${escAttr(s.id)}">打开 ${ic('external', 12)}</button><button class="btn small ghost" data-action="custom-source-del" data-id="${escAttr(s.id)}">${ic('trash', 13)} 删除</button></div>`).join('') : `<div class="cs-empty">${ic('globe', 20)}<b>还没有自定义来源</b><span>添加常用 Mod 站或收藏的 Mod 页面，之后会在 Mod 推荐里直接出现。</span></div>`;
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">MOD RECOMMEND · CUSTOM SOURCES</div><h3 class="modal-title">自定义 Mod 站来源链接</h3><p class="modal-sub">把常用 Mod 站或具体的 Mod 页面加到 Mod 推荐里；搜索页会显示为快捷来源按钮。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
  <div class="modal-body cs-modal">
    <div class="cs-form"><input id="csName" class="input" maxlength="30" placeholder="来源名称（如：我的 Mod 站）"><input id="csUrl" class="input" maxlength="1000" placeholder="https://example.com/mods?q={q}  （{q} 会替换成搜索关键词）"><button class="btn primary" data-action="custom-source-add">${ic('plus', 14)} 添加来源</button></div>
    <div class="rp-note">链接里写 <b>{q}</b> 或 <b>%s</b> 表示把搜索框关键词拼进去；不写就是固定快捷链接。只用系统浏览器打开，不抓取站点内容，也不需要填 API Key。</div>
    <div class="cs-list-head"><b>已添加 ${list.length} 个</b><span class="faint">点击「打开」可测试链接</span></div>
    <div class="cs-list">${rows}</div>
  </div>
  <div class="modal-foot"><button class="btn ghost" data-action="close-modal">关闭</button></div>`, { wide: true });
}
async function refreshAfterCustomSourceChange() {
  if (state.nav === 'discover') { const view = $('#view'); const st = view ? view.scrollTop : 0; try { await render(); } catch {} if (view) view.scrollTop = st; }
}
function renderAdultNoticeHTML() {
  const on = !!(boot.settings && boot.settings.showAdult18);
  return `<div class="adult-notice ${on ? 'on' : ''}" role="note" tabindex="0">
    <span class="adult-ic">18+</span>
    <div class="adult-copy">
      <b>${on ? '已允许显示 18+ 内容：目录中的成人条目会带 18+ 标记显示' : '18+ 内容提示：默认不显示，并非被删掉'}</b>
      <span class="adult-teaser">${on ? '鼠标移上来展开来源与账号说明' : '鼠标移上来展开说明与开启方式'}</span>
      <div class="adult-details">
        <small>${on ? 'Nexus Mods 和 LibertyCity 的 18+ 条目已按来源识别并纳入目录；部分仅登录后可见或详情页受年龄限制的条目，仍需要去对应站点登录并开启成人内容。' : 'Nexus Mods、LibertyCity 等站点的 18+ / 成人内容默认不会出现在目录里。要显示需要在 XI MOD 里允许，并可能需要绑定该站点账号、在站点设置里开启成人内容。'}</small>
        ${on ? `<div class="adult-source-list">
          <span><b>Nexus Mods</b>：登录 Nexus 账号，在账号偏好设置（Adult content）里开启成人内容。</span>
          <span><b>LibertyCity</b>：XI MOD 尚未登录 LibertyCity 账号，读取的是站点公开目录；公开列表中标记为 18+ 的条目已纳入并显示 18+ 标记。部分仅登录后可见或受年龄限制详情页的内容，需在 LibertyCity 个人资料设置里确认年龄（你已勾选）。<button class="btn small soft" data-action="open-url" data-url="https://libertycity.net/user/profile/">打开 LibertyCity 账号设置 ${ic('external', 11)}</button><button class="btn small ghost" data-action="open-url" data-url="https://libertycity.net/user/login/">登录</button></span>
        </div>` : ''}
      </div>
    </div>
    <div class="adult-actions">
      <button class="btn small ${on ? 'ghost' : 'primary'}" data-action="toggle-adult18">${ic('shield', 12)} ${on ? '关闭 18+ 显示' : '允许显示 18+ 内容'}</button>
      <button class="btn small ghost" data-action="goto-sources">${ic('settings', 12)} 绑定账号 / 设置</button>
    </div>
  </div>`;
}
function renderDiscoverHTML() {
  const R = state.rec; const D = R.data;
  const isLib = R.tab === 'lib';
  const lead = isLib ? '选择游戏，按主分类与标签筛选；点卡片查看介绍、来源与安装说明。'
    : R.tab === 'web' ? '选来源并输入关键词，跨多个 Mod 网站搜索；结果可直接下载或打开原网页。'
    : '输入游戏名或修改器名，从 FLiNG 官网搜索并部署修改器。';
  return `<div class="page disc-page">
    <section class="disc-hero disc-hero-compact disc-title-card">
      <div class="disc-hero-copy">
        <div class="eyebrow">MOD DISPLAY · 所有游戏 · 所有来源</div>
        <h1 class="disc-title">全网 <em>Mod</em> 展示</h1>
        <p class="disc-lead">${lead}</p>
      </div>
    </section>
    <div class="rec-mode-bar" role="tablist" aria-label="Mod 推荐方式">
      <button class="rec-mode-tab ${R.tab === 'lib' ? 'on' : ''}" role="tab" aria-selected="${R.tab === 'lib'}" data-action="rec-tab" data-tab="lib">
        <span class="rmt-ic">${ic('library', 18)}</span>
        <span class="rmt-copy"><b>库内推荐</b><small>只看自己游戏库里已装的 Mod</small></span>
        ${R.tab === 'lib' ? '<span class="rmt-check">当前</span>' : ''}
      </button>
      <button class="rec-mode-tab ${R.tab === 'web' ? 'on' : ''}" role="tab" aria-selected="${R.tab === 'web'}" data-action="rec-tab" data-tab="web">
        <span class="rmt-ic">${ic('search', 18)}</span>
        <span class="rmt-copy"><b>全网搜索</b><small>跨多个 Mod 网站找新 Mod</small></span>
        ${R.tab === 'web' ? '<span class="rmt-check">当前</span>' : ''}
      </button>
      <button class="rec-mode-tab ${R.tab === 'fling' ? 'on' : ''}" role="tab" aria-selected="${R.tab === 'fling'}" data-action="rec-tab" data-tab="fling">
        <span class="rmt-ic">${ic('cube', 18)}</span>
        <span class="rmt-copy"><b>风灵月影修改器</b><small>从 FLiNG 官网搜索并部署修改器</small></span>
        ${R.tab === 'fling' ? '<span class="rmt-check">当前</span>' : ''}
      </button>
    </div>
    ${R.tab === 'lib' || R.tab === 'web' ? renderAdultNoticeHTML() : ''}
    ${R.tab === 'lib' ? renderRecBodyHTML() : R.tab === 'fling' ? renderFlingBodyHTML() : renderWebBodyHTML()}
  </div>`;
}

/* ------------------------- 2.3.6 风灵月影 FLiNG 修改器（官方站 flingtrainer.com） ------------------------- */
const FLING_SITE = 'https://flingtrainer.com/';
const FLING_EN_QUERY = { phantom_blade_zero: 'Phantom Blade Zero' };
function flingGameQuery(g) { if (!g) return ''; const n = String(g.name || g.short || ''); if (!/[A-Za-z]/.test(n) && FLING_EN_QUERY[g.id]) return FLING_EN_QUERY[g.id]; return n; }
function flingGameLabel(id) { const g = gameById(id); return g ? (g.short || g.name) : ''; }
function flingTargetGame() { return state.fling.targetGame || ''; }
function renderFlingBodyHTML() {
  const F = state.fling;
  const curG = state.rec.game ? gameById(state.rec.game) : null;
  const defaultQ = flingGameQuery(curG);
  return `<div class="fling-shell">
    <section class="fling-hero">
      <div class="fling-hero-main">
        <div class="eyebrow">FLiNG TRAINER · 风灵月影官方站接入</div>
        <h2 class="fling-title">风灵月影修改器 <span>官网搜索 · 下载 · 一键部署</span></h2>
        <p class="fling-lead">条目、版本、下载文件全部实时来自风灵月影英文官网 <b>flingtrainer.com</b>（WordPress 公开接口 + 官方下载入口）。XI MOD 不在本地伪造修改器列表；下载后校验 Windows 可执行文件（MZ/PE），再部署到所选游戏目录的 <code>Trainers</code> 子文件夹，不覆盖游戏本体。</p>
        <div class="fling-search">
          <div class="fling-search-input">${ic('search', 17)}<input id="flingQ" class="input" placeholder="输入游戏英文名，例如 Baldur's Gate 3、Cyberpunk 2077、Elden Ring…" value="${escAttr(F.q || defaultQ)}" autocomplete="off"></div>
          <button class="btn primary" data-action="fling-search">${ic('search', 15)} 搜索官网修改器</button>
          ${curG ? `<button class="btn ghost" data-action="fling-use-game" data-id="${escAttr(curG.id)}" title="用当前选中的游戏名搜索">用「${esc(curG.short || curG.name)}」搜索</button>` : ''}
          <button class="btn ghost fling-site-btn" data-action="open-url" data-url="${escAttr(FLING_SITE)}">${ic('external', 14)} 打开风灵月影官网</button>
        </div>
        <div class="fling-hints">
          <span class="pill">官方站 ${esc(FLING_SITE.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</span>
          <span class="pill">只走官方站搜索与下载</span>
          <span class="pill">部署目录：&lt;游戏目录&gt;/Trainers</span>
          <span class="pill warn">第三方 EXE · 仅单机使用 · 可能被杀软误报</span>
        </div>
      </div>
    </section>
    <div class="fling-layout">
      <section class="fling-results-wrap">
        <div id="flingResults">${renderFlingResultsHTML()}</div>
      </section>
      <aside class="fling-side">
        <div class="fling-side-head"><b>已部署的修改器</b><button class="btn small ghost" data-action="fling-refresh-deployed">${ic('refresh', 12)} 刷新</button></div>
        <div id="flingDeployed">${renderFlingDeployedHTML()}</div>
      </aside>
    </div>
  </div>`;
}
function renderFlingResultsHTML() {
  const F = state.fling;
  if (F.loading) return `<div class="fling-res-head"><b>正在请求风灵月影官网…</b></div><div class="fling-grid">${Array.from({ length: 6 }).map(() => '<div class="skeleton-card" style="height:210px"></div>').join('')}</div>`;
  if (F.error) return `<div class="fling-state err">${ic('warn', 18)} <div><b>搜索失败</b><p>${esc(F.error)}</p><button class="btn small" data-action="fling-search">${ic('refresh', 13)} 重试</button></div></div>`;
  if (!F.data) return `<div class="fling-state">${ic('search', 20)} <div><b>搜索风灵月影修改器</b><p>输入英文游戏名，搜索 flingtrainer.com 官网条目。</p></div></div>`;
  const items = F.data.items || [];
  if (!items.length) return `<div class="fling-state">${ic('info', 18)} <div><b>官网没有搜到「${esc(F.data.query || '')}」的修改器</b><p>可改用英文游戏名再试，或打开官网搜索。</p><div class="fling-state-actions"><button class="btn small" data-action="open-url" data-url="${escAttr(FLING_SITE)}">${ic('external', 12)} 打开风灵月影官网</button></div></div></div>`;
  return `<div class="fling-res-head"><b>官网搜索结果：${esc(F.data.query)}</b><span class="muted">共 ${items.length} 条 · 来源 ${esc(F.data.provider || 'flingtrainer.com')}${F.data.cached ? ' · 10 分钟缓存' : ''}</span><span class="grow"></span><button class="btn small ghost" data-action="open-url" data-url="${escAttr(FLING_SITE)}">${ic('external', 12)} 官网首页</button></div>
    <div class="fling-grid">${items.map(it => `<button class="fling-card" data-action="fling-detail" data-id="${it.id}" data-url="${escAttr(it.url)}" title="查看 ${escAttr(it.title)} 的官网下载版本">
      <span class="fling-cover">${it.cover ? `<img class="fling-cover-img" src="${escAttr(withToken('/api/v2/img?u=' + encodeURIComponent(it.cover)))}" alt="" loading="lazy">` : ''}<span class="fling-cover-fallback">FLiNG</span><span class="fling-badge">FLiNG Trainer</span></span>
      <span class="fling-info"><b class="fling-name">${esc(it.title)}</b><small>${it.optionsCount ? it.optionsCount + ' 项修改 · ' : ''}${it.gameVersion ? '对应游戏版本 ' + esc(it.gameVersion) + ' · ' : ''}更新 ${esc(it.updated || '—')}</small><span class="fling-open">查看官网版本与下载 ${ic('right', 12)}</span></span>
    </button>`).join('')}</div>`;
}
function renderFlingDeployedHTML() {
  const F = state.fling;
  if (F.deployedLoading) return `<div class="fling-side-empty"><span class="spinner" style="width:12px;height:12px"></span> 读取已部署记录…</div>`;
  const arr = F.deployed || [];
  if (!arr.length) return `<div class="fling-side-empty">还没有部署记录。<br>选择条目后点「下载并部署」，文件会保存到游戏目录的 <code>Trainers</code> 文件夹。</div>`;
  return `<div class="fling-deployed-list">${arr.slice(0, 30).map(x => `<div class="fling-deployed-item">
      <div class="fling-deployed-top"><b class="ellipsis" title="${escAttr(x.filename)}">${esc(x.title || x.filename)}</b><span class="pill ${x.targetKind === 'game-trainers' ? 'ok' : 'warn'}">${x.targetKind === 'game-trainers' ? '已部署到游戏目录' : '仅下载'}</span></div>
      <div class="fling-deployed-path ellipsis" title="${escAttr(x.exePath)}">${esc(x.exePath)}</div>
      <div class="fling-deployed-meta">${x.gameName ? esc(x.gameName) + ' · ' : ''}${esc(fmtBytes(x.size || 0))} · ${esc(timeAgo(x.deployedAt) || '')}</div>
      <div class="fling-deployed-actions"><button class="btn small ghost" data-action="open-dir" data-dir="${escAttr(x.dir)}">打开目录</button><button class="btn small soft" data-action="fling-launch" data-id="${escAttr(x.id)}">${ic('play', 12)} 启动修改器</button></div>
    </div>`).join('')}</div>`;
}
function flingRefreshResults() { const host = $('#flingResults'); if (host) host.innerHTML = renderFlingResultsHTML(); }
function flingRefreshDeployed() { const host = $('#flingDeployed'); if (host) host.innerHTML = renderFlingDeployedHTML(); }
async function flingLoadDeployed(silent) {
  const F = state.fling; F.deployedLoading = true; if (!silent) flingRefreshDeployed();
  try { const r = await api('/api/v2/fling/deployed'); F.deployed = r.items || []; } catch (e) { if (!silent) toast('读取已部署修改器失败：' + e.message, 'err'); }
  F.deployedLoading = false; flingRefreshDeployed();
}
async function flingInit() {
  const F = state.fling;
  if (!F.loaded) { F.loaded = true; F.targetGame = state.rec.game || state.gameId || ''; flingLoadDeployed(true); }
  if (!F.data && !F.loading && !F.q) {
    const curG = state.rec.game ? gameById(state.rec.game) : null;
    if (curG) { F.q = flingGameQuery(curG); flingDoSearch(); }
  } else if (!F.loadedDone) { flingLoadDeployed(true); }
  F.loadedDone = true;
}
async function flingDoSearch() {
  const F = state.fling; const inp = $('#flingQ');
  const q = (inp ? inp.value : F.q || '').trim();
  if (!q) { toast('请先输入游戏英文名，例如 Baldur\'s Gate 3', 'warn'); return; }
  F.q = q; F.loading = true; F.error = ''; F.data = null; flingRefreshResults();
  try { const r = await api('/api/v2/fling/search?q=' + encodeURIComponent(q)); F.data = r; }
  catch (e) { F.error = e.message || String(e); }
  F.loading = false; if (state.nav === 'discover' && state.rec.tab === 'fling') flingRefreshResults();
}
function flingDetailHTML(D) {
  const F = state.fling; const it = D.item || {}; const downloads = D.downloads || [];
  const targetId = F.targetGame || '';
  const targetName = targetId ? flingGameLabel(targetId) : '';
  const res = F.result;
  return `<div class="modal-head"><div><div class="eyebrow">FLiNG TRAINER · 风灵月影官网条目</div><h3 class="modal-title">${esc(it.title || '修改器详情')}</h3><p class="modal-sub">${it.optionsCount ? esc(String(it.optionsCount)) + ' 项修改 · ' : ''}${it.gameVersion ? '对应游戏版本 ' + esc(it.gameVersion) + ' · ' : ''}官网更新 ${esc(it.updated || '—')} · 来源 flingtrainer.com</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
  <div class="modal-body fling-detail">
    ${res ? `<div class="fling-result-box ${res.targetKind === 'game-trainers' ? 'ok' : 'warn'}">${ic(res.targetKind === 'game-trainers' ? 'check' : 'info', 15)} <div class="grow"><b>${esc(res.filename || '')}</b><span>${esc(res.targetKind === 'game-trainers' ? '已部署到游戏目录 Trainers 文件夹' : '已下载，但未部署到游戏目录')} · ${esc(fmtBytes(res.size || 0))}</span><div class="fling-result-path">${esc(res.exePath || res.dir || '')}</div>${res.note ? `<small>${esc(res.note)}</small>` : ''}</div><div class="fling-result-actions"><button class="btn small" data-action="open-dir" data-dir="${escAttr(res.dir || '')}">打开目录</button><button class="btn small soft" data-action="fling-launch" data-id="${escAttr(res.id || '')}">${ic('play', 12)} 启动</button></div></div>` : ''}
    <div class="fling-detail-top">
      <div class="fling-detail-cover">${it.cover ? `<img class="fling-cover-img" src="${escAttr(withToken('/api/v2/img?u=' + encodeURIComponent(it.cover)))}" alt="" loading="lazy">` : ''}<span class="fling-cover-fallback">FLiNG</span></div>
      <div class="fling-detail-info">
        ${it.excerpt && it.excerpt.trim() ? `<p>${esc(it.excerpt)}</p>` : `<p>官网共 ${downloads.length} 个下载附件${D.options && D.options.length ? '，下方列出前 ' + D.options.length + ' 项修改功能' : ''}。完整说明与热键请以官网为准。</p>`}
        <div class="fling-detail-actions"><button class="btn small ghost" data-action="open-url" data-url="${escAttr(D.pageUrl || it.url || FLING_SITE)}">${ic('external', 13)} 打开官网条目页</button><span class="pill">官网下载列表 ${downloads.length} 个文件</span></div>
        <div class="fling-note">${ic('info', 13)} ${esc(D.note || '')}</div>
      </div>
    </div>
    <h4 class="av-h">部署到哪款游戏</h4>
    <div class="fling-target-list">
      <button class="fling-target-chip ${!targetId ? 'on' : ''}" data-action="fling-pick-game" data-id="">仅下载（不部署）</button>
      ${boot.games.map(g => `<button class="fling-target-chip ${targetId === g.id ? 'on' : ''}" data-action="fling-pick-game" data-id="${escAttr(g.id)}">${esc(g.short || g.name)}</button>`).join('')}
    </div>
    <div class="fling-target-note">${targetId ? `部署到 <b>${esc(targetName)}</b> 的 <code>Trainers</code> 文件夹；未识别游戏目录时只下载。` : '仅下载到 XI MOD 修改器目录，不写入游戏目录。'}</div>
    ${(D.options && D.options.length) ? `<h4 class="av-h">修改项（官网正文，共 ${D.options.length} 条${D.options.length >= 40 ? '以上，仅列前 40' : ''}）</h4><div class="fling-options">${D.options.map(o => `<span>${esc(o)}</span>`).join('')}</div>` : ''}
    <h4 class="av-h">官网下载列表</h4>
    ${downloads.length ? `<div class="fling-dl-list">${downloads.map((d, i) => `<div class="fling-dl-row">
        <div class="grow"><b class="ellipsis" title="${escAttr(d.name)}">${i === 0 ? '<span class="pill ok">最新</span> ' : ''}${esc(d.name)}</b><small>${d.date ? '上传 ' + esc(d.date) + ' · ' : ''}${d.size ? esc(d.size) + ' · ' : ''}${d.downloads ? '官网下载量 ' + esc(d.downloads) : ''}</small></div>
        <button class="btn small primary" data-action="fling-deploy" data-idx="${i}" ${F.deploying ? 'disabled' : ''}>${F.deploying ? '<span class="spinner" style="width:12px;height:12px"></span> 下载部署中…' : (targetId ? ic('download', 12) + ' 下载并部署到 ' + esc(targetName || '游戏目录') : ic('download', 12) + ' 下载（仅下载）')}</button>
      </div>`).join('')}
      <div class="fling-note">${ic('warn', 13)} 将从 flingtrainer.com 下载第三方修改器 EXE，请仅用于单机游戏；可能被杀毒软件标记。</div>
    </div>` : `<div class="fling-state err">${ic('warn', 16)} <div><b>没有解析到下载附件</b><p>可打开官网条目页查看。</p></div></div>`}
  </div>
  <div class="modal-foot"><button class="btn" data-action="close-modal">关闭</button></div>`;
}
async function flingOpenDetail(id, url) {
  const F = state.fling; F.detailId = String(id || ''); F.detail = null; F.result = null;
  if (!F.targetGame) F.targetGame = state.rec.game || state.gameId || '';
  openModal(`<div class="modal-head"><div><div class="eyebrow">FLiNG TRAINER</div><h3 class="modal-title">正在读取官网条目与下载列表…</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="skeleton-card" style="height:220px"></div></div>`, { wide: true });
  try {
    const r = await api('/api/v2/fling/detail?id=' + encodeURIComponent(id || '') + '&url=' + encodeURIComponent(url || ''));
    if (F.detailId !== String(id || '')) return;
    F.detail = r; openModal(flingDetailHTML(r), { wide: true });
  } catch (e) {
    openModal(`<div class="modal-head"><div><h3 class="modal-title">读取修改器详情失败</h3><p class="modal-sub">${esc(e.message)}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn ghost" data-action="open-url" data-url="${escAttr(url || FLING_SITE)}">${ic('external', 13)} 打开官网条目</button><button class="btn" data-action="close-modal">关闭</button></div>`, { wide: true });
  }
}
async function flingDeploy(idx) {
  const F = state.fling; const D = F.detail; if (!D || !D.downloads) return;
  const dl = D.downloads[Number(idx)]; if (!dl) { toast('下载条目不存在', 'err'); return; }
  if (F.deploying) { toast('正在下载部署中，请稍候', 'warn'); return; }
  F.deploying = true; F.result = null; F.deployingIdx = Number(idx); openModal(flingDetailHTML(D), { wide: true });
  try {
    const body = { gameId: F.targetGame || '', downloadUrl: dl.url, filename: dl.name, title: D.item && D.item.title || dl.name, pageUrl: D.pageUrl || (D.item && D.item.url) || FLING_SITE };
    const r = await api('/api/v2/fling/deploy', { method: 'POST', body });
    F.result = r.item ? { ...r.item, deployed: r.deployed, targetKind: r.kind || (r.deployed ? 'game-trainers' : 'fallback'), note: r.note || r.item.note || '' } : r;
    await flingLoadDeployed(true);
    F.deploying = false;
    openModal(flingDetailHTML(D), { wide: true });
    toast(r.note || (r.deployed ? '已下载并部署到游戏目录 Trainers 文件夹' : '已下载到 XI MOD 修改器目录'), r.deployed ? 'ok' : 'warn');
  } catch (e) {
    F.deploying = false; openModal(flingDetailHTML(D), { wide: true });
    toast('下载部署失败：' + e.message, 'err');
  }
}
async function flingLaunch(id) {
  if (!id) return;
  try { const r = await api('/api/v2/fling/launch', { method: 'POST', body: { id } }); toast(r.message || '已启动修改器', 'ok'); }
  catch (e) { toast('启动失败：' + e.message, 'err'); }
}
function xiSrcState(key) {
  const S = state.sync.status; if (!S || !S.sources) return null;
  return S.sources.find(x => x.key === key) || null;
}
function renderXiSyncBarHTML() {
  const S = state.sync.status; const R = state.rec;
  const gname = R.game ? recGameLabel(R.game) : '';
  if (!S) return `<div class="xi-sync-bar" id="xiSyncBar"><span class="xi-sync-dot"></span><span class="muted">正在读取全站同步状态…</span><span class="grow"></span><button class="btn primary xi-refresh-btn" data-action="catalog-refresh" data-id="${escAttr(R.game || '')}">${ic('refresh', 14)} ${gname ? `刷新 ${esc(gname)} 目录` : '刷新 Mod 目录'}</button></div>`;
  const run = S.running || !!S.active || (S.queue && S.queue.length);
  const totalCached = S.cachedItems != null ? S.cachedItems : (S.totalCached || 0);
  const doneJobs = (S.jobs || []).filter(j => j.status === 'done').length;
  const partial = (S.jobs || []).filter(j => j.status === 'partial').length;
  const active = S.active;
  const actTxt = active ? `${recGameLabel(active.gameId)} × ${REC_SITE_NAMES[active.source] || active.source} · ${active.status === 'syncing' ? '同步中' : active.status}${active.count ? ' · ' + active.count + ' 条' : ''}${active.etaMs ? ' · 预计还需 ' + fmtEta(active.etaMs) : ''}` : '';
  let gameInfo = '';
  if (R.game) {
    const gs = (S.games || []).find(x => x.gameId === R.game);
    const jobs = gs ? Object.values(gs.jobs || {}) : [];
    const states = jobs.map(j => ({ key: j.source, status: j.status, count: j.count }));
    gameInfo = `<span class="pill">${esc(gname)}：已同步 ${jobs.reduce((a, j) => a + (j.count || 0), 0)} 条</span>` + states.slice(0, 6).map(j => `<span class="xi-src-mini" title="${escAttr(REC_SITE_NAMES[j.key] || j.key)} · ${escAttr(j.status)} · ${j.count || 0} 条"><span class="xi-sync-dot ${j.status === 'syncing' ? 'run' : (j.status === 'done' && j.count) ? 'ok' : (j.status === 'needs_key' || j.status === 'blocked' || j.status === 'unsupported') ? 'warn' : 'err'}"></span>${esc(REC_SITE_NAMES[j.key] || j.key)} ${j.count || 0}</span>`).join('');
  }
  return `<div class="xi-sync-bar" id="xiSyncBar">
    <span class="xi-sync-dot ${run ? 'run' : 'ok'}"></span>
    <b>${run ? '全站同步中' : '全站目录已就绪'}</b>
    <span class="muted">缓存 <b>${fmtNum(totalCached)}</b> 条 · ${doneJobs} 个来源任务完成${partial ? ` · ${partial} 个可续跑` : ''}${run && S.queue && S.queue.length ? ` · 队列 ${S.queue.length} 款游戏${S.queueEtaMs ? ' · 约 ' + fmtEta(S.queueEtaMs) : ''}` : ''}</span>
    ${active ? `<span class="xi-sync-job"><span class="spinner" style="width:11px;height:11px"></span>${esc(actTxt)}</span>` : ''}
    ${gameInfo}
    <span class="grow"></span>
    <button class="btn small soft" data-action="xi-sync-drawer" title="同步中心：ETA、单来源暂停/限速、缓存压缩、离线目录包">${ic('cube', 12)} 同步中心</button>
    ${run ? `<button class="btn small ghost" data-action="xi-sync-cancel">${ic('pause', 12)} 暂停同步</button>` : ''}
    <button class="btn primary xi-refresh-btn" data-action="catalog-refresh" data-id="${escAttr(R.game || '')}" title="${gname ? '重新抓取当前游戏在所有 Mod 站的最新目录' : '重新抓取全部游戏在所有 Mod 站的最新目录'}">${ic('refresh', 14)} ${gname ? `刷新 ${esc(gname)} 目录` : '刷新 Mod 目录'}</button>
    <button class="btn small ghost" data-action="xi-sync-panel" title="查看每个游戏和来源的同步状态">${ic('info', 12)} 同步明细</button>
  </div>`;
}
function renderRecHeroStatsHTML() {
  const D = state.rec.data; const allGames = boot.games || [];
  const withMods = allGames.filter(g => (g.catalogCount || 0) > 0).length || (D && D.gameFacet ? Object.keys(D.gameFacet).filter(k => D.gameFacet[k] > 0).length : 0);
  const total = D && D.totalAll ? D.totalAll : allGames.reduce((a, g) => a + (g.catalogCount || 0), 0);
  const S = state.sync.status;
  const srcN = D && D.facets && D.facets.sources ? Object.keys(D.facets.sources).filter(k => D.facets.sources[k] > 0 && REC_SOURCE_REGISTRY.some(s => s.key === k)).length : ((S && S.sources) ? S.sources.filter(x => (x.count || 0) > 0).length : 5);
  return `<div class="disc-stat"><b>${allGames.length || 0}</b><span>库内游戏</span></div><div class="disc-stat"><b>${withMods}</b><span>有 Mod 目录</span></div><div class="disc-stat"><b>${total || '—'}</b><span>已收录条目</span></div><div class="disc-stat"><b>${srcN}</b><span>有内容的来源</span></div>`;
}
function renderRecSearchBarHTML() {
  const R = state.rec;
  return `<div class="disc-searchbar disc-searchbar-main">
    <div class="disc-search-input">${ic('search', 18)}<input id="recQ" class="input" placeholder="搜全部游戏：中文/英文/多语言关键词都能搜（如“鲨鱼”自动译成 shark）…" value="${escAttr(R.q)}" autocomplete="off"></div>
    <button type="button" class="search-clear-btn search-clear-outside" data-action="clear-search" data-target="recQ" aria-label="清空搜索" title="清空搜索">${ic('x', 15)}</button>
    <span class="disc-sort-label" title="调整 Mod 排序方式">排序</span>
    <select id="recSort" class="input disc-sort" aria-label="排序方式" title="调整 Mod 排序方式">
      <option value="hot" ${R.sort === 'hot' ? 'selected' : ''}>${R.game ? '最热门' : '跨游戏精选'}</option>
      <option value="new" ${R.sort === 'new' ? 'selected' : ''}>最近更新</option>
      <option value="stars" ${R.sort === 'stars' ? 'selected' : ''}>点赞最多</option>
      <option value="downloads" ${R.sort === 'downloads' ? 'selected' : ''}>下载最多</option>
      <option value="name" ${R.sort === 'name' ? 'selected' : ''}>名称 A–Z</option>
    </select>
    <button class="btn primary disc-search-btn" data-action="rec-search">${ic('search', 15)} 搜索</button>
  </div>`;
}
function renderRecBodyHTML() {
  return `<div class="disc-shell">
    <aside class="disc-rail" id="recRail">${renderRecRailHTML()}</aside>
    <div class="disc-main">
      ${renderXiSyncBarHTML()}
      ${renderRecSearchBarHTML()}
      <section class="disc-tax" id="recTax">${renderRecTaxHTML()}</section>
      <div class="disc-toolbar" id="recToolbar">${renderRecToolbarHTML()}</div>
      <div class="rec-meta disc-meta" id="recMeta">${renderRecMetaHTML()}</div>
      <div id="recGrid">${renderRecGridHTML()}</div>
      <div id="recPager">${renderRecPagerHTML()}</div>
    </div>
  </div>`;
}
function renderRecRailHTML() {
  const R = state.rec; const D = R.data; const GF = (D && D.gameFacet) || null;
  const total = D ? (GF ? Object.values(GF).reduce((a, b) => a + (Number(b) || 0), 0) : (D.totalAll || 0)) : '…';
  const tile = g => {
    const n = GF ? (GF[g.id] || 0) : null;
    const on = R.game === g.id;
    return `<button class="disc-game-tile ${on ? 'on' : ''} ${n === 0 ? 'zero' : ''}" data-action="rec-set" data-key="game" data-val="${escAttr(g.id)}" title="${escAttr(g.name)} · ${escAttr(g.typeLabel || '')}">
      <span class="disc-game-thumb">${coverImgTag(g, 'disc-game-cover', false)}</span>
      <span class="disc-game-meta"><b class="ellipsis">${esc(g.short || g.name)}</b><small>${esc((g.typeLabel || '').split('·')[0].trim() || '游戏')}</small></span>
      <span class="disc-game-count">${n == null ? '…' : n}</span>
    </button>`;
  };
  const sortedGames = (boot.games || []).slice();
  return `<div class="disc-rail-head"><span>按游戏浏览</span><small>${boot.games.length || 0} 款库内游戏</small></div>
    <button class="disc-game-tile all ${!R.game ? 'on' : ''}" data-action="rec-set" data-key="game" data-val=""><span class="disc-game-thumb disc-all-thumb">${ic('globe', 18)}</span><span class="disc-game-meta"><b>全部游戏</b><small>跨游戏混合推荐</small></span><span class="disc-game-count">${total}</span></button>
    <div class="disc-game-list">${sortedGames.map(tile).join('')}</div>
    <div class="disc-rail-foot">没有你玩的游戏？<button data-action="open-scan">扫描本机</button> 或 <button data-action="add-game-open">添加</button></div>`;
}
function renderRecTaxHTML() {
  const R = state.rec; const D = R.data; const F = (D && D.facets) || {}; const GC = F.groups || {}; const TC = F.tags || {};
  const hasFilter = R.group !== 'all' || R.tag !== 'all';
  const groupBtn = g => {
    const on = R.group === g.key;
    return `<button class="disc-group-pill g-${g.key} ${on ? 'on' : ''}" data-action="rec-set" data-key="group" data-val="${on ? 'all' : g.key}" title="${escAttr(g.label)}：${escAttr(g.desc)}" aria-pressed="${on}">
      <span class="dgp-dot"></span><span>${esc(g.short)}</span><i>${GC[g.key] || 0}</i>
    </button>`;
  };
  const tagKeys = Object.keys(TC).sort((a, b) => (TC[b] || 0) - (TC[a] || 0));
  const limit = R.tagsOpen ? tagKeys.length : 10;
  const showTags = tagKeys.slice(0, limit); if (R.tag !== 'all' && !showTags.includes(R.tag)) showTags.unshift(R.tag);
  const totalAll = Object.values(GC).reduce((a, b) => a + b, 0);
  return `<div class="disc-tax-head">
      <div class="disc-tax-title"><b>主分类</b><span>8 个通用大类，选完后用细分标签收窄</span></div>
      <div class="disc-tax-actions">${hasFilter ? `<button class="disc-clear" data-action="rec-clear-tax">清空分类</button>` : ''}</div>
    </div>
    <div class="disc-group-pills" role="group" aria-label="主分类">
      <button class="disc-group-pill g-all ${R.group === 'all' ? 'on' : ''}" data-action="rec-set" data-key="group" data-val="all" aria-pressed="${R.group === 'all'}"><span class="dgp-dot"></span><span>全部</span><i>${totalAll}</i></button>
      ${REC_GROUPS.map(groupBtn).join('')}
    </div>
    <div class="disc-tag-line">
      <span class="disc-tag-label">标签</span>
      <div class="disc-tag-scroll ${R.tagsOpen ? 'open' : ''}">${showTags.length ? showTags.map(t => `<button class="disc-tag ${R.tag === t ? 'on' : ''}" data-action="rec-set" data-key="tag" data-val="${R.tag === t ? 'all' : escAttr(t)}">${esc(t)}<i>${TC[t] || 0}</i></button>`).join('') : '<span class="faint">当前范围暂无细分标签</span>'}</div>
      ${tagKeys.length > 10 ? `<button class="disc-tag-more" data-action="rec-tags-toggle" aria-expanded="${R.tagsOpen}">${R.tagsOpen ? '收起' : `全部 ${tagKeys.length}`} ${ic(R.tagsOpen ? 'up' : 'down', 12)}</button>` : ''}
    </div>`;
}
function renderRecToolbarHTML() {
  const R = state.rec; const D = R.data; const F = (D && D.facets) || {}; const SC = F.sources || {};
  const srcBtn = s => {
    const n = SC[s.key] || 0; const on = R.source === s.key; const st = xiSrcState(s.key);
    if (!n && st && st.blocked) return `<button class="disc-src-chip pending" data-action="xi-sync-panel" title="${escAttr(st.error || '来源站拦截了自动访问')}，暂无已同步条目">${esc(s.label)}<i>被拦截</i></button>`;
    if (!n && s.key === 'steam' && !(boot.settings && boot.settings.hasSteamKey)) return `<button class="disc-src-chip pending" data-action="goto-sources" title="Steam 创意工坊需要免费的 Steam Web API Key：点此前往「设置 → 站点与账号」填写；未开启工坊的游戏会自动跳过">${esc(s.label)}<i>需 Key</i></button>`;
    if (!n && st && (st.needs_key || (st.access === 'key' && !st.done))) return `<button class="disc-src-chip pending" data-action="goto-sources" title="${escAttr(st.note || s.note)} · 配置 Key 后可同步">${esc(s.label)}<i>需 Key</i></button>`;
    if (!n && !s.integrated) {
      return `<button class="disc-src-chip pending" data-action="goto-sources" title="${escAttr(s.note)}">${esc(s.label)}<i>待接入</i></button>`;
    }
    if (!n && st && st.unsupported && !st.error) return `<button class="disc-src-chip zero" disabled title="该来源没有这款游戏的对应分区">${esc(s.label)}<i>无分区</i></button>`;
    if (!n && s.integrated) {
      const tip = st ? `同步状态：${st.status || (st.done ? 'done' : '未同步')}${st.error ? ' · ' + st.error : (st.note ? ' · ' + st.note : '')}` : s.note;
      const stateTag = st && (st.syncing || st.partial) ? '<i>同步中</i>' : '<i>0</i>';
      return `<button class="disc-src-chip zero" data-action="xi-sync-game" data-id="${escAttr(R.game || '')}" title="${escAttr(tip)} · 点击尝试同步当前游戏">${esc(s.label)}${stateTag}</button>`;
    }
    return `<button class="disc-src-chip ${on ? 'on' : ''}" data-action="rec-set" data-key="source" data-val="${on ? 'all' : s.key}" title="${escAttr((st && (st.count + ' 条已同步，状态 ' + st.status)) || '')}">${esc(s.label)}<i>${n}</i></button>`;
  };
  const allOn = R.source === 'all';
  const showLive = !R.game || R.game === 'gta6';
  return `<div class="disc-source-row"><span class="disc-tag-label">来源</span><div class="disc-src-list"><button class="disc-src-chip ${allOn ? 'on' : ''}" data-action="rec-set" data-key="source" data-val="all">全部来源<i>${D ? Object.values(SC).reduce((a, b) => a + b, 0) : '…'}</i></button><button class="disc-src-chip disc-src-global" data-action="open-communities" title="全球 Mod 社区直达：中文、俄语、英文、日系共 ${modCommunities().length} 个站点">${ic('globe', 12)} 全球社区<i>${modCommunities().length || '…'}</i></button><button class="disc-src-chip disc-src-add" data-action="custom-sources" title="添加自定义 Mod 来源站点">＋ 添加来源</button>${REC_SOURCE_REGISTRY.map(srcBtn).join('')}</div></div>
    <div class="disc-quick-row">
      <button class="chip rec-toggle ${R.favorite ? 'on' : ''}" data-action="rec-toggle" data-key="favorite">♥ 我的收藏 <span class="facet-count">${F.favorite || 0}</span></button>
      <button class="chip rec-toggle ${R.installed ? 'on' : ''}" data-action="rec-toggle" data-key="installed">${ic('check', 12)} 已安装</button>
      <button class="chip rec-toggle ${R.coverOnly ? 'on' : ''}" data-action="rec-toggle" data-key="coverOnly" title="筛掉没有预览图的条目">${ic('palette', 12)} 仅看有封面</button>
      <button class="chip rec-toggle ${R.directOnly ? 'on' : ''}" data-action="rec-toggle" data-key="directOnly" title="只保留能直接下载文件的条目">${ic('download', 12)} 仅看可直下</button>
      ${showLive ? `<button class="chip rec-toggle ${R.live ? 'on' : ''}" id="recLiveBtn" data-action="rec-live" title="仅对 GTA VI：额外从 GitHub / 网页聚合实时补充">${R.liveLoading ? '补充中…' : (R.live ? 'GTA VI 实时补充已开' : 'GTA VI 实时补充')}</button>` : ''}
      <button id="recAutoTransBtn" class="chip rec-toggle ${R.autoTrans ? 'on' : ''}" data-action="rec-auto-trans" title="开启后自动把外文 Mod 标题和简介翻译为当前界面语言；关闭后显示原文">${ic('globe', 12)} ${R.transBusy ? `翻译中 ${R.transDone}/${R.transTotal || '…'}` : (R.autoTrans ? '自动翻译：开' : '翻译外文')}</button>
      ${R.transErr ? `<button class="chip rec-toggle" data-action="rec-trans-retry" title="重新翻译当前页未完成的条目">${esc(R.transErr)} · 重试</button>` : ''}
      <span class="grow"></span>
      <div class="rec-pagesize" id="recPageSizeWrap">
        <button type="button" class="chip rec-pagesize-btn" id="recPageSizeBtn" data-action="rec-pagesize-menu" aria-haspopup="listbox" aria-expanded="${R.pageSizeOpen ? 'true' : 'false'}" title="每页显示数量">每页 ${Number(R.pageSize) || 48} 条 ${ic('down', 12)}</button>
        <div class="rec-pagesize-menu ${R.pageSizeOpen ? 'open' : ''}" id="recPageSizeMenu" role="listbox" aria-label="每页显示数量">${[48, 96, 120].map(n => `<button type="button" class="rec-pagesize-opt ${Number(R.pageSize) === n ? 'on' : ''}" data-action="rec-pagesize-set" data-val="${n}" role="option" aria-selected="${Number(R.pageSize) === n ? 'true' : 'false'}">每页 ${n} 条${Number(R.pageSize) === n ? ` ${ic('check', 12)}` : ''}</button>`).join('')}</div>
      </div>
      ${(R.q || R.game || R.source !== 'all' || R.group !== 'all' || R.tag !== 'all' || R.favorite || R.installed || R.coverOnly || R.directOnly) ? `<button class="btn small ghost rec-reset" data-action="rec-reset">清空全部筛选</button>` : ''}
    </div>`;
}
/* ------------------------- 2.3.12 Mod 目录自动翻译（统一语言） ------------------------- */
const recTransCache = Object.create(null); // "目标语言\u0001原文" -> 译文（内存 + 后端 translations.json 持久缓存）
let recTransTimer = null;
let discoverTransTimer = null;
function recTransTarget() { return (window.XI18N && XI18N.translateModTarget) ? XI18N.translateModTarget() : { code: 'zh-CN', native: '中文' }; }
function recTextLang(s) {
  const t = String(s || '');
  if (/[\u3040-\u30ff]/.test(t)) return 'ja';
  if (/[\uac00-\ud7af]/.test(t)) return 'ko';
  if (/[\u0400-\u04ff]/.test(t)) return 'ru';
  if (/[\u0600-\u06ff]/.test(t)) return 'ar';
  if (/[\u0e00-\u0e7f]/.test(t)) return 'th';
  if (/[\u3400-\u9fff]/.test(t)) return 'zh-CN';
  if (/[A-Za-z]{3,}/.test(t)) return 'en';
  return '';
}
function recNeedsTrans(text, target) {
  const s = String(text || '').trim(); if (s.length < 2) return false;
  const lang = recTextLang(s); if (!lang) return false;
  const base = x => String(x || '').toLowerCase().split('-')[0];
  return base(lang) !== base(target);
}
function recTransKey(target, text) { return String(target || '') + '\u0001' + String(text || ''); }
function recTransGet(text, target) { return recTransCache[recTransKey(target || recTransTarget().code, text)] || ''; }
function recItemRaw(it) {
  return { title: String((it && (it.title || it.name)) || '未命名 Mod'), summary: String((it && (it.summaryClean || it.summary)) || '暂无简介') };
}
function recItemView(it) {
  const MT = recTransTarget(); const target = MT.code; const raw = recItemRaw(it);
  if (!state.rec.autoTrans) return { title: raw.title, summary: raw.summary, rawTitle: raw.title, rawSummary: raw.summary, titleTranslated: false, summaryTranslated: false };
  const tt = recTransGet(raw.title, target), ts = recTransGet(raw.summary, target);
  return { title: tt || raw.title, summary: ts || raw.summary, rawTitle: raw.title, rawSummary: raw.summary, titleTranslated: !!tt, summaryTranslated: !!ts };
}
function recVisibleMissing(items, target) {
  const out = []; const seen = new Set();
  for (const it of (items || [])) {
    const raw = recItemRaw(it);
    for (const text of [raw.title, raw.summary]) {
      if (!recNeedsTrans(text, target)) continue;
      const k = recTransKey(target, text);
      if (recTransCache[k] && recTransCache[k] !== text) continue;
      if (seen.has(k)) continue; seen.add(k); out.push({ key: k, text });
    }
  }
  return out;
}
function recTransPaint() {
  if (state.nav !== 'discover' || state.rec.tab !== 'lib') return;
  const R = state.rec;
  // 翻译进度只做局部文字更新：不重建卡片、封面和工具栏，避免自动翻译时整页闪烁、抢焦点和按键延迟。
  const btn = $('#recAutoTransBtn');
  if (btn) {
    btn.classList.toggle('on', !!R.autoTrans);
    btn.innerHTML = `${ic('globe', 12)} ${R.transBusy ? `翻译中 ${R.transDone}/${R.transTotal || '…'}` : (R.autoTrans ? '自动翻译：开' : '翻译外文')}`;
  }
  const errBtn = $('#recTransErrBtn');
  if (R.transErr) {
    if (errBtn) errBtn.innerHTML = `${esc(R.transErr)} · 重试`;
    else if (btn) btn.insertAdjacentHTML('afterend', `<button id="recTransErrBtn" class="chip rec-toggle" data-action="rec-trans-retry" title="重新翻译当前页未完成的条目">${esc(R.transErr)} · 重试</button>`);
  } else if (errBtn) errBtn.remove();
  const meta = $('#recMeta'); if (meta) meta.innerHTML = renderRecMetaHTML();
  const items = (R.data && R.data.items) || [];
  const byId = new Map(items.map(it => [String(it.id), it]));
  $$('#recGrid .atlas-card').forEach(card => {
    const it = byId.get(String(card.dataset.id || '')); if (!it) return;
    const V = recItemView(it);
    const titleEl = card.querySelector('.atlas-title');
    if (titleEl) {
      const wantTitle = V.titleTranslated ? V.rawTitle : V.title;
      if (titleEl.textContent !== V.title) titleEl.textContent = V.title;
      if (titleEl.title !== wantTitle) titleEl.title = wantTitle;
    }
    const sumEl = card.querySelector('.atlas-sum');
    if (sumEl && sumEl.textContent !== V.summary) sumEl.textContent = V.summary;
    const kicker = card.querySelector('.atlas-kicker');
    if (kicker) {
      const tag = kicker.querySelector('.atlas-trans-tag');
      const translated = V.titleTranslated || V.summaryTranslated;
      if (translated && !tag) { const grow = kicker.querySelector('.grow'); if (grow) grow.insertAdjacentHTML('beforebegin', '<span class="atlas-trans-tag" title="标题或简介已由机器翻译为当前界面语言">机翻</span>'); }
      else if (!translated && tag) tag.remove();
    }
    card.setAttribute('aria-label', V.title);
  });
}
async function translateRecPage(manual) {
  const R = state.rec;
  if (R.transBusy) return;
  const seq = R.seq;
  const items = (R.data && R.data.items) || [];
  const MT = recTransTarget(); const target = MT.code;
  if (!items.length) return;
  if (!xiNeedsRecPageLang(items, target)) { if (manual) toast('当前页内容已经是' + (target === 'zh-CN' ? '中文' : MT.native) + '，无需翻译', 'ok'); return; }
  const missing = recVisibleMissing(items, target);
  if (!missing.length) {
    R.transErr = '';
    if (manual) {
      const cached = items.some(it => { const raw = recItemRaw(it); return recTransGet(raw.title, target) || recTransGet(raw.summary, target); });
      toast(cached ? `当前页已显示${MT.native}译文` : '当前页没有需要翻译的外文', 'ok');
    }
    recTransPaint(); return;
  }
  R.transBusy = true; R.transDone = 0; R.transTotal = missing.length; R.transErr = '';
  recTransPaint();
  const batches = [];
  for (let i = 0; i < missing.length; i += 8) batches.push(missing.slice(i, i + 8));
  let cursor = 0, done = 0, failed = 0, lastPaint = 0;
  async function worker() {
    while (cursor < batches.length) {
      if (seq !== R.seq) return;
      const batch = batches[cursor++];
      if (recTransTarget().code !== target) return;
      try {
        const r = await api('/api/translate', { method: 'POST', body: { target, texts: batch.map(x => x.text), source: 'auto' } });
        if (seq !== R.seq) return;
        const results = (r && r.results) || [];
        batch.forEach((m, i) => {
          const out = results[i];
          if (out && out.translated && out.text && !out.error && out.text !== m.text) { recTransCache[m.key] = out.text; done++; }
          else if (out && out.unchanged) { recTransCache[m.key] = m.text; done++; }
          else failed++;
        });
      } catch (e) { if (seq !== R.seq) return; failed += batch.length; }
      R.transDone = done; R.transTotal = missing.length;
      const now = Date.now();
      if (now - lastPaint > 140) { lastPaint = now; recTransPaint(); }
    }
  }
  await Promise.all([worker(), worker()]);
  if (seq !== R.seq) return;
  R.transBusy = false;
  R.transDone = done;
  R.transErr = failed ? `${failed} 条未翻译` : '';
  if (manual) {
    if (failed) toast(`有 ${failed} 条译文未能获取（翻译接口限流或超时），这些条目保留原文`, 'warn');
    else toast(`当前页已翻译为${MT.native}`, 'ok');
  }
  recTransPaint();
}
function xiNeedsRecPageLang(items, target) {
  return (items || []).some(it => { const raw = recItemRaw(it); return recNeedsTrans(raw.title, target) || recNeedsTrans(raw.summary, target); });
}
function scheduleRecTranslate(delay) {
  if (recTransTimer) clearTimeout(recTransTimer);
  recTransTimer = setTimeout(() => {
    recTransTimer = null;
    if (state.nav !== 'discover' || state.rec.tab !== 'lib' || !state.rec.autoTrans) return;
    translateRecPage(false);
  }, delay == null ? 140 : delay);
}

/* 全网搜索结果自动翻译：与库内推荐共用同一份译文缓存与开关 */
function discoverTransPaint() {
  if (state.nav !== 'discover' || state.rec.tab !== 'web') return;
  const R = state.rec, D = state.discover;
  const btn = $('#recAutoTransBtn');
  if (btn) {
    btn.classList.toggle('on', !!R.autoTrans);
    btn.innerHTML = `${ic('globe', 12)} ${D.transBusy ? `翻译中 ${D.transDone}/${D.transTotal || '…'}` : (R.autoTrans ? '自动翻译：开' : '翻译外文')}`;
  }
  const meta = $('#discResultMeta'); if (meta) meta.innerHTML = discoverResultMetaInnerHTML();
  const items = (D.data && D.data.items) || [];
  $$('#discResults .web-mod-card').forEach(card => {
    const idx = Number(card.dataset.idx); const it = items[idx]; if (!it) return;
    const V = recItemView(it);
    const nameEl = card.querySelector('.mod-name');
    if (nameEl) {
      if (nameEl.textContent !== V.title) nameEl.textContent = V.title;
      const rawTitle = V.titleTranslated ? V.rawTitle : V.title;
      if (nameEl.title !== rawTitle) nameEl.title = rawTitle;
    }
    const sumEl = card.querySelector('.mod-summary'); if (sumEl && sumEl.textContent !== V.summary) sumEl.textContent = V.summary;
    const top = card.querySelector('.mod-top');
    if (top) {
      const tag = top.querySelector('.atlas-trans-tag'); const translated = V.titleTranslated || V.summaryTranslated;
      if (translated && !tag) top.insertAdjacentHTML('beforeend', '<span class="atlas-trans-tag" title="标题或简介已由机器翻译为当前界面语言">机翻</span>');
      else if (!translated && tag) tag.remove();
    }
  });
}
async function translateDiscoverPage(manual) {
  const D = state.discover; if (D.transBusy) return;
  const seq = D.seq || 0; const items = (D.data && D.data.items) || [];
  const MT = recTransTarget(); const target = MT.code;
  if (!items.length) { if (manual) toast('还没有搜索结果，先点「搜索」', 'warn'); return; }
  const missing = recVisibleMissing(items, target);
  if (!missing.length) {
    D.transErr = '';
    if (manual) {
      const cached = items.some(it => { const raw = recItemRaw(it); return recTransGet(raw.title, target) || recTransGet(raw.summary, target); });
      toast(cached ? `当前结果已显示${MT.native}译文` : '当前结果没有需要翻译的外文', 'ok');
    }
    discoverTransPaint(); return;
  }
  D.transBusy = true; D.transDone = 0; D.transTotal = missing.length; D.transErr = '';
  discoverTransPaint();
  const batches = [];
  for (let i = 0; i < missing.length; i += 8) batches.push(missing.slice(i, i + 8));
  let cursor = 0, done = 0, failed = 0, lastPaint = 0;
  async function worker() {
    while (cursor < batches.length) {
      if (seq !== D.seq) return;
      const batch = batches[cursor++];
      if (recTransTarget().code !== target) return;
      try {
        const r = await api('/api/translate', { method: 'POST', body: { target, texts: batch.map(x => x.text), source: 'auto' } });
        if (seq !== D.seq) return;
        const results = (r && r.results) || [];
        batch.forEach((m, i) => {
          const out = results[i];
          if (out && out.translated && out.text && !out.error && out.text !== m.text) { recTransCache[m.key] = out.text; done++; }
          else if (out && out.unchanged) { recTransCache[m.key] = m.text; done++; }
          else failed++;
        });
      } catch (e) { if (seq !== D.seq) return; failed += batch.length; }
      D.transDone = done; D.transTotal = missing.length;
      const now = Date.now();
      if (now - lastPaint > 140) { lastPaint = now; discoverTransPaint(); }
    }
  }
  await Promise.all([worker(), worker()]);
  if (seq !== D.seq) return;
  D.transBusy = false; D.transDone = done;
  D.transErr = failed ? `${failed} 条未翻译` : '';
  if (manual) {
    if (failed) toast(`有 ${failed} 条没翻译成功，已保留原文`, 'warn');
    else toast(`当前结果已翻译为${MT.native}`, 'ok');
  }
  discoverTransPaint();
}
function scheduleDiscoverTranslate(delay) {
  if (discoverTransTimer) clearTimeout(discoverTransTimer);
  discoverTransTimer = setTimeout(() => {
    discoverTransTimer = null;
    if (state.nav !== 'discover' || state.rec.tab !== 'web' || !state.rec.autoTrans) return;
    translateDiscoverPage(false);
  }, delay == null ? 140 : delay);
}
function renderRecMetaHTML() {
  const R = state.rec; const D = R.data;
  if (!D) return R.loading ? `<span class="muted"><span class="spinner" style="width:13px;height:13px;vertical-align:-2px"></span> ${/[^\x00-\x7f]/.test(R.q || '') ? '正在翻译关键词并搜索…' : '正在读取全游戏 Mod 目录…'}</span>` : '';
  const chips = [];
  chips.push(`<span class="disc-active-chip">${R.game ? esc(recGameLabel(R.game)) : '全部游戏'}</span>`);
  if (R.group !== 'all') { const gm = REC_GROUP_MAP[R.group]; chips.push(`<span class="disc-active-chip">${esc(gm ? gm.label : R.group)}</span>`); }
  if (R.tag !== 'all') chips.push(`<span class="disc-active-chip"># ${esc(R.tag)}</span>`);
  if (R.source !== 'all') chips.push(`<span class="disc-active-chip">${esc(recSourceLabel(R.source))}</span>`);
  if (R.q) chips.push(`<span class="disc-active-chip">“${esc(R.q)}”</span>`);
  const S = D.search || {};
  if (S.original && S.translated && String(S.original).toLowerCase() !== String(S.translated).toLowerCase()) chips.push(`<span class="disc-active-chip ai-search-chip trans-search-chip" title="自动把关键词翻译成英文后再搜索；同时保留原词匹配中文条目">${ic('globe', 12)} 关键词已翻译：${esc(S.original)} → ${esc(S.translated)}（${esc(S.translationSource === 'online' ? '在线翻译' : S.translationSource === 'local+online' ? '词典+在线' : '本地词典')}）</span>`);
  if (R.q && S.active && S.summary) chips.push(`<span class="disc-active-chip ai-search-chip" title="已自动扩展同义词、中英映射并支持拼写容错${(S.expanded || []).length ? '：' + escAttr((S.expanded || []).join(' / ')) : ''}">${ic('ai', 12)} ${esc(S.summary)}</span>`);
  if (R.favorite) chips.push('<span class="disc-active-chip">仅收藏</span>');
  if (R.installed) chips.push('<span class="disc-active-chip">仅已安装</span>');
  if (R.coverOnly) chips.push('<span class="disc-active-chip">仅看有封面</span>');
  if (R.directOnly) chips.push('<span class="disc-active-chip">仅看可直下</span>');
  const tail = [`当前显示 ${(D.items || []).length} / 共 ${D.total} 条`];
  if (R.live && D.liveCount != null) tail.push(`实时补充 ${D.liveCount} 条`);
  if (R.autoTrans) {
    const MT = recTransTarget();
    const n = (D.items || []).reduce((acc, it) => { const raw = recItemRaw(it); for (const t of [raw.title, raw.summary]) { if (recNeedsTrans(t, MT.code) && recTransGet(t, MT.code)) acc++; } return acc; }, 0);
    if (n) tail.push(`已自动译为${MT.code === 'zh-CN' ? '中文' : MT.native} ${n} 处 · 机器翻译`);
  } else if ((D.items || []).length) tail.push('外文自动翻译已关闭');
  if (D.fetchedAt) tail.push(`目录更新 ${timeAgo(D.fetchedAt)}`);
  const gname = R.game ? recGameLabel(R.game) : '';
  return `<div class="rec-meta-main">共 <b>${D.total}</b> 条 · ${chips.join(' ')}</div><div class="rec-meta-side"><span>${tail.join(' · ')}</span><button class="btn small primary xi-refresh-meta" data-action="catalog-refresh" data-id="${escAttr(R.game || '')}" title="${gname ? '重新抓取当前游戏在各 Mod 站的最新目录' : '重新抓取全部游戏在各 Mod 站的最新目录'}">${ic('refresh', 12)} 刷新目录</button></div>`;
}
function recCardHTML(it, active) {
  const R = state.rec;
  const group = REC_GROUP_MAP[it.catGroup] || REC_GROUP_MAP.content;
  const V = recItemView(it);
  const title = V.title;
  const summary = V.summary;
  const translated = V.titleTranslated || V.summaryTranslated;
  const author = it.author || it.owner || '社区作者';
  const stars = Number(it.stars) || 0; const downloads = Number(it.downloads) || 0; const views = Number(it.views) || 0;
  const g = it.gameId ? gameById(it.gameId) : null;
  const gameName = g ? (g.short || g.name) : (it.gameName || (it.gameId ? recGameLabel(it.gameId) : '多游戏'));
  const tags = (it.catTags || []).slice(0, 3);
  const cover = it.coverUrl ? `<img class="cover-img atlas-cover" loading="lazy" decoding="async" src="${escAttr(withToken(it.coverUrl))}" alt="${escAttr(title)} 预览图" data-fallback-text="${escAttr(group.short)}">` : '';
  return `<article class="atlas-card g-${group.key} ${active ? 'active' : ''}" data-action="rec-open-detail" data-id="${escAttr(it.id)}" tabindex="0" aria-label="${escAttr(title)}">
    <div class="atlas-visual">
      <div class="atlas-fallback"><span>${group.idx}</span><b>${esc(group.short)}</b><small>${esc(it.sourceLabel || 'MOD')}</small></div>
      ${cover}
      <div class="atlas-visual-top">${recSiteBadge(it)}${it.adult ? '<span class="pill warn adult-badge" title="18+ 成人内容">18+</span>' : ''}${it.installed ? '<span class="pill ok">已安装</span>' : ''}</div>
    </div>
    <div class="atlas-body">
      <div class="atlas-kicker"><span class="atlas-game">${esc(gameName)}</span><span class="atlas-group-pill">${group.idx} ${esc(group.label)}</span>${translated ? '<span class="atlas-trans-tag" title="标题或简介已由机器翻译为当前界面语言">机翻</span>' : ''}<span class="grow"></span>${it.favorite ? '<span class="atlas-fav-mark">♥ 已收藏</span>' : ''}</div>
      <h3 class="atlas-title" title="${escAttr(V.titleTranslated ? V.rawTitle : title)}">${esc(title)}</h3>
      <p class="atlas-sum">${esc(summary)}</p>
      <div class="atlas-tags">${tags.map(t => `<span># ${esc(t)}</span>`).join('')}</div>
      <div class="atlas-foot">
        <div class="atlas-metrics"><span>by ${esc(author)}</span>${stars > 0 ? `<span>♥ ${fmtNum(stars)}</span>` : ''}${downloads > 0 ? `<span>${fmtNum(downloads)} 下载</span>` : (views > 0 ? `<span>${fmtNum(views)} 浏览</span>` : '')}</div>
        <div class="atlas-actions">
          <button class="atlas-act fav ${it.favorite ? 'on' : ''}" data-action="rec-fav" data-id="${escAttr(it.id)}">${it.favorite ? '♥ 已收藏' : '♡ 收藏'}</button>
          <button class="atlas-act" data-action="open-url" data-url="${escAttr(it.url || '')}">来源页 ${ic('external', 11)}</button>
          <button class="atlas-act primary" data-action="rec-open-detail" data-id="${escAttr(it.id)}">查看详情 ${ic('arrowRight', 11)}</button>
        </div>
      </div>
    </div>
  </article>`;
}
function renderRecGridHTML() {
  const R = state.rec; const D = R.data;
  if (R.loading && !D) return `<div class="atlas-grid">${Array.from({ length: 6 }).map(() => `<div class="skeleton-card atlas-skeleton"></div>`).join('')}</div>`;
  if (R.error) return `<div class="empty"><b>读取推荐库失败</b>${esc(R.error)}<div style="margin-top:14px"><button class="btn" data-action="rec-retry">重试</button></div></div>`;
  if (!D) return '';
  const items = D.items || [];
  if (!items.length) {
    const rg = R.game ? gameById(R.game) : null; const online = rg && rg.contentType === 'online';
    if (R.game && D.total === 0 && R.group === 'all' && R.tag === 'all' && !R.q && R.source === 'all' && !R.favorite && !R.installed) {
      return `<div class="empty rec-empty disc-empty"><b>${online ? esc(recGameLabel(R.game)) + ' 是网游，没有 Mod 目录' : '还没有 ' + esc(recGameLabel(R.game)) + ' 的库内 Mod'}</b>${online ? '网游受反作弊与公平性限制，本 App 不提供 Mod。可以到游戏专题页查看「攻略玩法」与配装建议。' : '这款游戏的公开来源里暂时没有可收录的 Mod，可以先点「刷新目录」重新抓取，或切换到「全网搜索」查找。'}<div style="margin-top:16px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap">${!online ? `<button class="btn primary xi-refresh-empty" data-action="catalog-refresh" data-id="${escAttr(R.game)}">${ic('refresh', 14)} 刷新 ${esc(recGameLabel(R.game))} 目录</button>` : ''}${rg ? `<button class="btn ${online ? 'primary' : 'ghost'}" data-action="open-game-page" data-id="${escAttr(R.game)}">去 ${esc(recGameLabel(R.game))} 专题 ${ic('arrowRight', 14)}</button>` : ''}<button class="btn ghost" data-action="rec-reset">看全部游戏 Mod</button><button class="btn ghost" data-action="rec-to-web">去全网搜索</button></div></div>`;
    }
    if (R.favorite && !R.q && R.group === 'all' && R.tag === 'all') return `<div class="empty rec-empty disc-empty"><b>还没有收藏 Mod</b>点卡片上的「♡」即可收藏。</div>`;
    const S = D.search || {};
    const aiHint = R.q && S.active ? `<div class="rec-ai-hint">${ic('ai', 13)} ${esc(S.summary || '已启用智能语义搜索')}${(S.expanded || []).length ? `<span>可试试：${(S.expanded || []).slice(0, 5).map(t => `<button class="rec-ai-term" data-action="rec-ai-search" data-q="${escAttr(t)}">${esc(t)}</button>`).join('')}</span>` : ''}</div>` : '';
    return `<div class="empty rec-empty disc-empty"><b>${D.liveHint ? esc(D.liveHint) : '没有匹配的 Mod'}</b>${D.liveHint ? '<div class="rp-note" style="margin:6px 0 0">切到「全部来源」或其它社区再搜，或点下方按钮转到全网搜索。</div>' : aiHint}调整筛选，或切到「全部游戏」查看精选。<div style="margin-top:14px"><button class="btn" data-action="rec-reset">清空全部筛选</button><button class="btn ghost" data-action="rec-to-web">去全网搜索</button></div></div>`;
  }
  return `<div class="atlas-grid ${R.loading ? 'is-loading' : ''}">${items.map(it => recCardHTML(it, it.id === R.selectedId)).join('')}</div>${R.loading ? '<div class="rec-loading-bar"><span class="spinner"></span> 正在刷新推荐…</div>' : ''}`;
}
function renderRecPagerHTML() {
  const R = state.rec; const D = R.data; if (!D || D.total <= D.pageSize) return '';
  const pages = Math.max(1, Math.ceil(D.total / D.pageSize));
  const nextN = Math.min(pages, (D.page || 1) + 1);
  return `<div class="xi-loadmore"><button class="btn primary" data-action="rec-page" data-page="${nextN}" ${!D.hasMore ? 'disabled' : ''}>${D.hasMore ? `加载更多（继续加载第 ${nextN} 页 · 每页 ${D.pageSize} 条）` : '已加载全部结果'} ${ic('down', 14)}</button></div>
    <div class="rec-pager"><button class="btn small ghost" data-action="rec-page" data-page="1" ${D.page <= 1 ? 'disabled' : ''}>首页</button><button class="btn small ghost" data-action="rec-page" data-page="${D.page - 1}" ${D.page <= 1 ? 'disabled' : ''}>${ic('back', 13)} 上一页</button><span>第 <b>${D.page}</b> / ${pages} 页 · 每页 ${D.pageSize} 条</span><button class="btn small ghost" data-action="rec-page" data-page="${D.page + 1}" ${!D.hasMore ? 'disabled' : ''}>下一页 ${ic('right', 13)}</button><button class="btn small ghost" data-action="rec-page" data-page="${pages}" ${!D.hasMore ? 'disabled' : ''}>末页</button></div>`;
}
function refreshRecDOM(facets) {
  if (state.nav !== 'discover' || state.rec.tab !== 'lib') return;
  const put = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };
  put('#recRail', renderRecRailHTML());
  const sb = $('#xiSyncBar'); if (sb) sb.outerHTML = renderXiSyncBarHTML();
  put('#recTax', renderRecTaxHTML());
  put('#recToolbar', renderRecToolbarHTML());
  put('#recMeta', renderRecMetaHTML());
  put('#recGrid', renderRecGridHTML());
  put('#recPager', renderRecPagerHTML());
  put('#recHeroStats', renderRecHeroStatsHTML());
  const QI = $('#recQ'); if (QI && document.activeElement !== QI) QI.value = state.rec.q || '';
  const SS = $('#recSort'); if (SS) { const first = SS.options && SS.options[0]; if (first) first.textContent = state.rec.game ? '最热门' : '跨游戏精选'; SS.value = state.rec.sort || 'hot'; }
  scheduleRecTranslate(120);
}
function saveRecPrefs() {
  try {
    const R = state.rec;
    localStorage.setItem('vi_rec_prefs', JSON.stringify({ tab: R.tab, game: R.game, source: R.source, group: R.group, tag: R.tag, sort: R.sort, favorite: !!R.favorite, installed: !!R.installed, coverOnly: !!R.coverOnly, directOnly: !!R.directOnly, pageSize: R.pageSize || 48 }));
  } catch {}
}
function restoreRecPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem('vi_rec_prefs') || 'null'); if (!p || typeof p !== 'object') return;
    const R = state.rec;
    if (['lib', 'web'].includes(p.tab)) R.tab = p.tab;
    if (typeof p.game === 'string') R.game = p.game;
    if (typeof p.source === 'string') R.source = p.source;
    if (typeof p.group === 'string') R.group = p.group;
    if (typeof p.tag === 'string') R.tag = p.tag;
    if (typeof p.sort === 'string') R.sort = p.sort;
    R.favorite = !!p.favorite; R.installed = !!p.installed; R.coverOnly = !!p.coverOnly; R.directOnly = !!p.directOnly;
    if ([24, 48, 96, 120].includes(Number(p.pageSize))) R.pageSize = Number(p.pageSize) === 24 ? 48 : Number(p.pageSize);
  } catch {}
}
async function loadRec(opts) {
  opts = opts || {};
  const R = state.rec; if (R.loading && opts.soft) return;
  const seq = ++R.seq; R.loading = true; R.error = '';
  R.transBusy = false; R.transDone = 0; R.transTotal = 0; R.transErr = ''; R.transSig = '';
  if (state.nav === 'discover' && R.tab === 'lib') refreshRecDOM(false);
  const qs = new URLSearchParams({ q: R.q || '', game: R.game || '', source: R.source || 'all', group: R.group || 'all', tag: R.tag || 'all', sort: R.sort || 'hot', page: String(R.page || 1), pageSize: String(R.pageSize || 48) });
  if (R.favorite) qs.set('favorite', '1'); if (R.installed) qs.set('installed', '1'); if (R.live) qs.set('live', '1'); if (R.coverOnly) qs.set('cover', '1'); if (R.directOnly) qs.set('direct', '1');
  try {
    const data = await api('/api/v2/recommend?' + qs.toString());
    if (seq !== R.seq) return;
    if ((opts.append || opts.soft) && R.data && Array.isArray(R.data.items)) {
      const base = R.data.items; const incoming = data.items || [];
      if (data.page > (R.data.page || 1) || opts.append) { const seen = new Set(base.map(x => x.id)); R.data = Object.assign({}, data, { items: base.concat(incoming.filter(x => !seen.has(x.id))) }); }
      else { const map = new Map(base.map(x => [x.id, x])); incoming.forEach(x => map.set(x.id, x)); R.data = Object.assign({}, data, { items: Array.from(map.values()) }); }
    } else R.data = data;
    R.liveLoading = false;
    R.selectedId = '';
  } catch (e) { if (seq !== R.seq) return; R.liveLoading = false; R.error = e.message || String(e); }
  R.loading = false;
  if (state.nav === 'discover' && R.tab === 'lib' && seq === R.seq) refreshRecDOM(true);
}
let recDetailSeq = 0;
async function loadRecDetail(id, silent, recSeq) {
  if (!id) return; const R = state.rec; R.selectedId = id; R.detail = null; R.trans = ''; R.showOrig = false; R.detailLoading = true;
  if (state.nav === 'discover' && R.tab === 'lib') refreshRecDOM(false);
  const dseq = ++recDetailSeq;
  try {
    const res = await api('/api/v2/recommend/detail?id=' + encodeURIComponent(id));
    if (dseq !== recDetailSeq || R.selectedId !== id) return;
    R.detail = res; R.detailLoading = false;
  } catch (e) { if (dseq !== recDetailSeq) return; R.detailLoading = false; if (!silent) toast('详情加载失败：' + e.message, 'err'); }
  if (state.nav === 'discover' && R.tab === 'lib') refreshRecDOM(false);
}
function switchRecSelection(id) {
  const R = state.rec; if (!id || R.selectedId === id && R.detail) return; R.selectedId = id; R.detail = null;
  // 立即更新卡片选中态与预览骨架
  $$('#recGrid .rec-card').forEach(c => c.classList.toggle('active', c.dataset.id === id));
  loadRecDetail(id, false);
}
async function toggleRecFavorite(id) {
  try {
    const r = await api('/api/v2/favorites/toggle', { method: 'POST', body: { id } });
    const R = state.rec;
    const patch = it => { if (it && it.id === id) it.favorite = r.favorite; };
    if (R.data && R.data.items) R.data.items.forEach(patch); if (R.detail && R.detail.item) patch(R.detail.item);
    if (R.detail && R.detail.related) R.detail.related.forEach(patch);
    if (R.data) { R.data.favoriteCount = r.total; if (R.data.facets) R.data.facets.favorite = r.total; if (R.favorite && !R.favorite) {} }
    boot.favorites = r.favorite ? Array.from(new Set([...(boot.favorites || []), id])) : (boot.favorites || []).filter(x => x !== id);
    if (R.favorite) { await loadRec(); } else if (state.nav === 'discover' && R.tab === 'lib') refreshRecDOM(true);
    if (R.detail && R.detail.item && R.detail.item.id === id && !$('#modalRoot').classList.contains('hidden')) openModal(modDetailHTML(R.detail), { xwide: true });
    toast(r.favorite ? '已收藏到我的库' : '已取消收藏', 'ok');
    return r.favorite;
  } catch (e) { toast('收藏失败：' + e.message, 'err'); return null; }
}
function g6mDescHTML(md) {
  let h = esc(String(md || ''));
  h = h.replace(/^#{1,6}\s*(.+)$/gm, '<b>$1</b>').replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
  return h;
}
function g6mDetailBlockHTML(g6m) {
  if (!g6m) return '';
  const shots = (Array.isArray(g6m.screenshots) ? g6m.screenshots : []).map(s => typeof s === 'string' ? s : ((s && (s.url || s.src || s.image)) || '')).filter(Boolean).slice(0, 8);
  const links = (Array.isArray(g6m.downloadLinks) ? g6m.downloadLinks : []).filter(x => x && x.url).slice(0, 8);
  const desc = g6m.description || g6m.summary || '';
  const err = g6m.offline && g6m.error ? '<div class="rp-note">在线详情暂时读取失败，下面显示的是目录缓存简介；点「内置浏览器打开来源页」可查看完整页面。</div>' : '';
  if (!desc && !shots.length && !links.length && !err) return '';
  return `<div class="md-block g6m-block"><div class="md-block-head"><b>GTA6MOD 中文社区详情</b><span class="faint">gta6mod.cc · 毛豆6中文网</span></div>${err}
    ${desc ? `<div class="g6m-desc"><p>${g6mDescHTML(desc)}</p></div>` : ''}
    ${shots.length ? `<div class="g6m-shots">${shots.map(u => `<img class="g6m-shot" loading="lazy" src="${escAttr(withToken('/api/v2/img?u=' + encodeURIComponent(u)))}" alt="截图" data-action="open-url" data-url="${escAttr(u)}">`).join('')}</div>` : ''}
    ${links.length ? `<div class="g6m-links"><b>下载方式</b><div class="g6m-link-row">${links.map(l => `<button class="btn small soft" data-action="open-url" data-url="${escAttr(l.url)}">${ic('download', 13)} ${esc(l.channel || '网盘下载')}${l.code ? ' · 提取码 ' + esc(l.code) : ''}</button>`).join('')}</div><div class="rp-note">网盘链接来自 gta6mod.cc，请在系统浏览器中打开并自行下载；下载后的压缩包拖进 XI MOD 即可导入。</div></div>` : ''}
  </div>`;
}
function sourceDetailBlockHTML(d, opts) {
  if (!d) return '';
  opts = opts || {};
  const shots = (Array.isArray(d.screenshots) ? d.screenshots : []).map(s => typeof s === 'string' ? s : ((s && (s.url || s.src || s.image)) || '')).filter(Boolean).slice(0, 8);
  const links = (Array.isArray(d.downloadLinks) ? d.downloadLinks : []).filter(x => x && x.url).slice(0, 8);
  const desc = d.description || d.summary || d.body || '';
  const err = d.error ? `<div class="rp-note">在线详情读取失败：${esc(d.error)}；可点「内置浏览器打开来源页」查看完整页面。</div>` : '';
  if (!desc && !shots.length && !links.length && !err) return '';
  return `<div class="md-block g6m-block"><div class="md-block-head"><b>${esc(opts.title || '在线详情')}</b><span class="faint">${esc(opts.note || '')}</span></div>${err}
    ${desc ? `<div class="g6m-desc"><p>${g6mDescHTML(String(desc).slice(0, 4200))}</p></div>` : ''}
    ${shots.length ? `<div class="g6m-shots">${shots.map(u => `<img class="g6m-shot" loading="lazy" src="${escAttr(withToken('/api/v2/img?u=' + encodeURIComponent(u)))}" alt="截图" data-action="open-url" data-url="${escAttr(u)}">`).join('')}</div>` : ''}
    ${links.length ? `<div class="g6m-links"><b>下载文件</b><div class="g6m-link-row">${links.map(l => `<button class="btn small soft" data-action="mod-download" data-url="${escAttr(l.url)}" data-name="${escAttr(l.channel || 'mod.zip')}" data-game="${escAttr(opts.gameId || '')}">${ic('download', 13)} ${esc(l.channel || '下载')}${l.size ? ' · ' + esc(l.size) : ''}${l.version ? ' · v' + esc(l.version) : ''}</button>`).join('')}</div><div class="rp-note">${esc(opts.dlNote || '文件来自来源站公开下载地址，点按钮会直接加入 XI MOD 下载队列并导入。')}</div></div>` : ''}
  </div>`;
}
function tdmDetailBlockHTML(d) {
  return sourceDetailBlockHTML(d, { title: '3DM MOD站详情', note: 'mod.3dmgame.com · 公开接口', dlNote: '下载地址来自 3DM MOD站公开资源；原创/收费内容请遵守站点与作者授权。' });
}
function mrdDetailBlockHTML(d) {
  return sourceDetailBlockHTML(d, { title: 'Modrinth 详情', note: 'modrinth.com · 官方 API v2', dlNote: '文件来自 Modrinth 官方 CDN；请按页面版本要求选择对应游戏版本。' });
}
function modDetailHTML(res) {
  const R = state.rec; const it = res.item;
  const raw = recItemRaw(it);
  const MT = (window.XI18N && XI18N.translateModTarget) ? XI18N.translateModTarget() : { code: 'zh-CN', native: '中文' };
  const mtLabel = MT.code === 'zh-CN' ? '中文' : MT.native;
  const useTrans = !R.showOrig && (state.rec.autoTrans || R.detailShowTrans);
  const trTitle = useTrans ? recTransGet(raw.title, MT.code) : '';
  const trSummary = useTrans ? (recTransGet(raw.summary, MT.code) || R.trans || '') : (R.trans || '');
  const title = trTitle || raw.title;
  const text = trSummary ? (/^zh/i.test(MT.code) ? xiApplyTerms(trSummary) : trSummary) : raw.summary;
  const hasTrans = !!(trTitle || trSummary);
  const dirs = (res.profile && res.profile.modDirs) || ['mods', 'plugins', 'scripts'];
  const pre = res.prereqs || []; const related = res.related || [];
  return `<div class="modal-head md-head">
      <div><div class="eyebrow" style="margin-bottom:8px">MOD DETAIL · ${esc(REC_SITE_NAMES[String(it.source || '')] || it.sourceLabel || it.source || 'LIBRARY')}</div><h3 class="modal-title" style="font-size:24px">${esc(title)}</h3><div class="md-submeta"><span>${esc(it.author || '社区作者')}</span>${it.version ? `<span>v${esc(it.version)}</span>` : ''}<span>${esc(it.catGroupLabel || it.category || '其他')}</span>${(it.catTags || []).map(t => `<span># ${esc(t)}</span>`).join('')}${it.size ? `<span>${esc(String(it.size))}</span>` : ''}${res.fetchedAt ? `<span>目录更新 ${timeAgo(res.fetchedAt)}</span>` : ''}</div></div>
      <button class="modal-close" data-action="close-modal">${ic('x', 16)}</button>
    </div>
    <div class="md-body">
      <div class="md-hero"><div class="rec-cover-fallback"><i>✦</i><b>${esc(it.coverFallback || 'MOD')}</b><small>暂无预览图</small></div>${it.coverUrl ? `<img class="cover-img" src="${escAttr(withToken(it.coverUrl))}" alt="${escAttr(title)}" data-fallback-text="${escAttr(it.coverFallback || 'MOD')}">` : ''}<div class="md-hero-badges">${recSiteBadge(it)}<span class="pill">${esc(it.catGroupLabel || it.category || '其他')}</span>${it.installed ? '<span class="pill ok">本机已安装</span>' : ''}${it.favorite ? '<span class="pill accent">♥ 已收藏</span>' : ''}${res.compat ? `<span class="pill ${res.compat.level === 'ok' ? 'ok' : res.compat.level === 'warn' ? 'warn' : ''}" title="兼容性一眼看懂：游戏目录、启动程序、精校、前置依赖与安装方式">${res.compat.level === 'ok' ? '✓' : '!'} 兼容：${esc(res.compat.gameReady ? (res.compat.launchable && !res.compat.prereqMissing ? '可直接使用' : (res.compat.prereqMissing ? res.compat.prereqText : res.compat.launchText)) : '未找到游戏目录')}</span>` : ''}</div></div>
      <div class="md-actions">
        <button class="btn primary" data-action="open-link" data-url="${escAttr(it.url || '')}" data-game="${escAttr(res.gameId || it.gameId || '')}">${ic('globe', 15)} 内置浏览器打开来源页</button>
        <button class="btn ghost" data-action="open-url" data-url="${escAttr(it.url || '')}">${ic('external', 15)} 系统浏览器</button>
        <button class="btn ${it.favorite ? 'soft' : ''}" data-action="rec-fav" data-id="${escAttr(it.id)}">${it.favorite ? '♥ 已收藏' : '♡ 收藏到我的库'}</button>
        <button class="btn ghost" data-action="xi-col-add-current">${ic('plus', 14)} 加入集合</button>
        <button class="btn ghost" data-action="copy-link" data-url="${escAttr(it.url || '')}">${ic('cube', 14)} 复制来源链接</button>
        ${it.directDownload && it.directDownload !== 'True' ? '<button class="btn soft" data-action="mod-download" data-url="' + escAttr(it.directDownload) + '" data-name="' + escAttr(title) + '" data-game="' + escAttr(res.gameId || it.gameId || '') + '" data-catalog="' + escAttr(it.id) + '" data-source="' + escAttr(it.source || '') + '">' + ic('cube', 14) + ' 下载并导入</button>' : ''}
        ${(res.gameId || it.gameId) ? '<button class="btn ghost" data-action="rec-goto-game" data-id="' + escAttr(res.gameId || it.gameId) + '">' + ic('arrowRight', 14) + ' 去 ' + esc((res.game && (res.game.short || res.game.name)) || '游戏') + ' 专题</button>' : ''}
        ${it._live ? '<span class="pill accent" style="align-self:center">联网实时补充</span>' : ''}
      </div>
      <div class="md-grid">
        <div class="md-main">
          <div class="md-block"><div class="md-block-head"><b>Mod 介绍</b><div class="md-trans-tools"><button class="btn small ghost" data-action="mod-translate" data-id="${escAttr(it.id)}" ${R.transLoading ? 'disabled' : ''}>${R.transLoading ? '<span class="spinner" style="width:12px;height:12px"></span> 翻译中' : (hasTrans ? '重新翻译' : `翻译成 ${esc(mtLabel)}`)}</button>${hasTrans ? `<button class="btn small ghost" data-action="mod-orig-toggle">${R.showOrig ? `看${esc(mtLabel)}译文` : '看原文'}</button>` : ''}<button class="btn small ghost" data-action="xi-glossary-export" data-format="json" title="把所有翻译过的 Mod 简介导出成术语表 JSON">${ic('download', 12)} 导出术语表</button></div></div><p class="md-desc">${esc(text)}</p>${hasTrans && !R.showOrig ? `<div class="rp-note">${esc(mtLabel)}机器翻译，仅供参考，请以来源页原文为准。</div>` : `<div class="rp-note">简介来自来源目录，完整说明请以来源页为准。</div>`}</div>
          ${g6mDetailBlockHTML(res.gta6mod)}
          ${tdmDetailBlockHTML(res.tdm)}
          ${mrdDetailBlockHTML(res.modrinth)}
          <div class="md-block"><div class="md-block-head"><b>安装参考</b><span class="faint">当前游戏精校档案</span></div><ol class="md-steps"><li>打开来源页下载压缩包，或复制直链到「下载与任务」。</li><li>解压后放入对应目录：${dirs.map(d => `<code>${esc(d)}</code>`).join(' ')}。</li><li>回到游戏专题的「Mod 管理」重新扫描并启用。</li></ol></div>
        </div>
        <aside class="md-side">
          ${res.compat ? `<div class="md-block"><div class="md-block-head"><b>兼容性一眼看懂</b><span class="pill ${res.compat.level === 'ok' ? 'ok' : res.compat.level === 'warn' ? 'warn' : ''}">${res.compat.level === 'ok' ? '可直接用' : res.compat.level === 'warn' ? '有注意事项' : '需先处理'}</span></div><div class="md-compat-list">
            <div class="md-compat-row ${res.compat.gameReady ? 'ok' : 'bad'}"><i>${res.compat.gameReady ? '✓' : '!'}</i><span>游戏目录</span><b>${esc(res.compat.gameText)}</b></div>
            <div class="md-compat-row ${res.compat.launchable ? 'ok' : 'warn'}"><i>${res.compat.launchable ? '✓' : '!'}</i><span>启动程序</span><b>${esc(res.compat.launchText)}</b></div>
            <div class="md-compat-row ${res.compat.calibrated ? 'ok' : 'warn'}"><i>${res.compat.calibrated ? '✓' : '!'}</i><span>游戏精校</span><b>${esc(res.compat.profileText)}</b></div>
            <div class="md-compat-row ${res.compat.prereqMissing ? 'bad' : (res.compat.prereqs ? 'ok' : 'warn')}"><i>${res.compat.prereqMissing ? '!' : '✓'}</i><span>前置依赖</span><b>${esc(res.compat.prereqText)}</b></div>
            <div class="md-compat-row ok"><i>${res.compat.direct ? '✓' : 'i'}</i><span>安装方式</span><b>${esc(res.compat.installText)}</b></div>
          </div></div>` : ''}
          <div class="md-block"><div class="md-block-head"><b>前置检查</b><span class="pill ${pre.length && pre.every(x => x.ok) ? 'ok' : 'warn'}">${pre.length ? pre.filter(x => x.ok).length + ' / ' + pre.length + ' 正常' : '待检测'}</span></div><div class="rp-prereqs">${pre.length ? pre.map(p => `<span class="pill ${p.ok ? 'ok' : 'warn'}" title="${escAttr(p.detail || '')}">${p.ok ? '✓' : '!'} ${esc(p.name)}</span>`).join('') : '<span class="faint">在游戏专题的「前置环境」查看检测结果</span>'}</div></div>
          <div class="md-block"><div class="md-block-head"><b>来源信息</b></div><div class="kv-list md-kv"><div class="kv"><b>来源</b><span>${esc(it.sourceLabel || it.source || '—')}</span></div><div class="kv"><b>作者</b><span>${esc(it.author || '—')}</span></div><div class="kv"><b>版本</b><span>${esc(it.version || '—')}</span></div><div class="kv"><b>星标 / 下载</b><span>${Number(it.stars) || 0} / ${Number(it.downloads) || 0}</span></div><div class="kv"><b>更新时间</b><span>${esc(it.updatedAt || it.datePublished || '—')}</span></div><div class="kv"><b>ID</b><span>${esc(it.id)}</span></div></div></div>
        </aside>
      </div>
      ${modCommunityHTML(it, res)}
      ${(res.similar && res.similar.length ? res.similar : related).length ? `<div class="md-related"><div class="md-block-head"><b>相似 Mod 推荐</b><span class="faint">按同分类、同作者、同标签匹配 · 点开直接切换详情</span></div><div class="md-related-grid">${(res.similar && res.similar.length ? res.similar : related).slice(0, 6).map(r => { const rv = recItemView(r); return `<button class="md-related-card" data-action="rec-related-open" data-id="${escAttr(r.id)}"><div class="mdr-cover">${r.coverUrl ? `<img loading="lazy" src="${escAttr(withToken(r.coverUrl))}" alt="">` : ''}</div><div class="grow"><b class="ellipsis">${esc(rv.title)}</b><small>${esc(r._simReason || ((r.catGroupLabel || r.category || 'Mod') + (r.author ? ' · ' + r.author : '')))}</small></div></button>`; }).join('')}</div></div>` : ''}
    </div>`;
}
function modCommunityHTML(it, res) {
  const id = it.id; const c = state.community.data[id]; const loading = !!state.community.loading[id];
  const idn = xiCommunityIdentity(); const draft = state.community.drafts[id] || '';
  const comments = (c && c.comments) || [];
  const countText = c ? `${c.likes || 0} 人点赞 · ${c.commentsCount || comments.length} 条评论` : '读取中…';
  const rawTitle = String((res && res.item && (res.item.title || '')) || it.title || id);
  return `<div class="md-community" id="mdCommunity" data-mod="${escAttr(id)}">
    <div class="md-block-head"><b>玩家评论与点赞</b><span class="faint">${loading && !c ? '正在读取本机评论…' : countText}</span></div>
    <div class="md-comm-bar">
      <div class="md-comm-who">${ic('user', 14)} <b>${esc(idn.nickname)}</b><small>昵称可在「设置 → 反馈与建议」里改</small></div>
      <div class="md-comm-btns">
        <button class="btn small ${c && c.liked ? 'soft' : 'ghost'}" data-action="md-like" data-id="${escAttr(id)}" ${!c ? 'disabled' : ''}>${c && c.liked ? '♥ 已点赞' : '♡ 点赞'} <span>${c ? (c.likes || 0) : '…'}</span></button>
        <button class="btn small ghost" data-action="md-github-discuss" data-id="${escAttr(id)}" data-title="${escAttr(rawTitle)}">${ic('external', 12)} GitHub 公开讨论</button>
      </div>
    </div>
    <div class="md-comm-form">
      <textarea id="mdCommentInput" class="input" rows="2" maxlength="500" placeholder="写下你的使用体验、安装要点或提醒其他玩家的事…（最多 500 字）" data-id="${escAttr(id)}">${esc(draft)}</textarea>
      <button class="btn primary small" data-action="md-comment-send" data-id="${escAttr(id)}">${ic('arrowRight', 13)} 发布评论</button>
    </div>
    <div class="md-comm-list">
      ${loading && !c ? '<div class="md-comm-empty">正在读取评论…</div>' : (comments.length ? comments.map(cm => `<div class="md-comm-item"><div class="md-comm-item-head"><b>${esc(cm.nickname || '玩家')}</b><span>${esc(xiLocalTime(cm.at ? new Date(cm.at).toISOString() : ''))}</span><span class="pill">本机</span></div><p>${esc(cm.text || '')}</p></div>`).join('') : '<div class="md-comm-empty">还没有评论，来写第一条吧。评论和点赞保存在这台电脑的 XI MOD 数据里；想公开分享可点「GitHub 公开讨论」。</div>')}
    </div>
  </div>`;
}
async function loadModCommunity(id, force) {
  const C = state.community; if (!id) return;
  if (C.loading[id]) return; if (!force && C.data[id]) return;
  C.loading[id] = true;
  const idn = xiCommunityIdentity();
  try {
    const r = await api('/api/community?modId=' + encodeURIComponent(id) + '&userId=' + encodeURIComponent(idn.userId) + (force ? '&refresh=1' : ''));
    C.data[id] = r;
  } catch (e) { C.data[id] = { ok: false, likes: 0, liked: false, comments: [], commentsCount: 0, error: e.message || String(e) }; }
  C.loading[id] = false;
  const R = state.rec;
  if (R.detail && R.detail.item && R.detail.item.id === id && !$('#modalRoot').classList.contains('hidden')) rerenderModDetailModal(id);
}
function rerenderModDetailModal(id) {
  const R = state.rec; if (!R.detail || !R.detail.item || R.detail.item.id !== id) return;
  const old = $('#modalRoot .modal'); const sc = old ? old.scrollTop : 0;
  openModal(modDetailHTML(R.detail), { xwide: true });
  requestAnimationFrame(() => { const b = $('#modalRoot .modal'); if (b && sc) b.scrollTop = sc; });
}
async function mdLikeToggle(id) {
  if (!id) return; const C = state.community; const cur = C.data[id] || { likes: 0, liked: false, comments: [] }; const idn = xiCommunityIdentity();
  try {
    const r = await api('/api/community/like', { method: 'POST', body: { modId: id, userId: idn.userId, nickname: idn.nickname, on: !cur.liked } });
    C.data[id] = r; rerenderModDetailModal(id); toast(r.liked ? '已点赞' : '已取消点赞', 'ok');
  } catch (e) { toast('点赞失败：' + e.message, 'err'); }
}
async function mdSendComment(id) {
  if (!id) return; const inp = $('#mdCommentInput'); const text = inp ? inp.value.trim() : (state.community.drafts[id] || '').trim();
  if (!text) { toast('先写点评论内容', 'warn'); return; }
  const idn = xiCommunityIdentity();
  try {
    const r = await api('/api/community/comment', { method: 'POST', body: { modId: id, userId: idn.userId, nickname: idn.nickname, text } });
    state.community.data[id] = r; state.community.drafts[id] = ''; rerenderModDetailModal(id); toast('评论已发布', 'ok');
  } catch (e) { toast('发布评论失败：' + e.message, 'err'); }
}
function mdOpenGithubDiscuss(id, title) {
  const res = state.rec.detail; const it = (res && res.item) || {}; const idn = xiCommunityIdentity();
  let comments = '';
  const c = state.community.data[id];
  const draft = (($('#mdCommentInput') || {}).value || state.community.drafts[id] || '').trim();
  if (draft) comments = draft;
  else if (c && Array.isArray(c.comments) && c.comments.length) comments = c.comments.slice(-3).map(cm => `${cm.nickname || '玩家'}：${cm.text || ''}`).join('\n');
  const bodyText = `### XI MOD 玩家讨论\n\n- **Mod**：${title || it.title || id}\n- **游戏**：${(res && (res.gameId || it.gameId)) || '—'}\n- **来源**：${it.url || '—'}\n- **玩家**：${idn.nickname}\n\n### 我的评论\n\n${comments || '（写下你的评论、安装经验或问题）'}\n\n---\n由 XI MOD ${boot.version || '2.3.26'} 发起 · 作者 XxxX`;
  const url = `https://github.com/${xiGithubRepo()}/issues/new?title=${encodeURIComponent('[Mod讨论] ' + (title || it.title || id))}&body=${encodeURIComponent(bodyText)}`;
  api('/api/open-url', { method: 'POST', body: { url } }).then(() => toast('已打开 GitHub 新建讨论页，登录后提交即可公开', 'ok')).catch(e => toast('无法打开系统浏览器：' + e.message, 'err'));
}
async function openModDetail(id) {
  if (!id) return;
  state.rec.selectedId = id;
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">MOD DETAIL</div><h3 class="modal-title">正在打开 Mod 详情…</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="skeleton-card" style="height:240px"></div><div class="skeleton-card" style="height:80px"></div></div>`, { xwide: true });
  let res;
  try { res = await api('/api/v2/recommend/detail?id=' + encodeURIComponent(id)); }
  catch (e) { openModal(`<div class="modal-head"><div><h3 class="modal-title">详情加载失败</h3><p class="modal-sub">${esc(e.message)}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn" data-action="close-modal">关闭</button></div>`, { xwide: true }); return; }
  if (state.rec.selectedId !== id) return;
  state.rec.detail = res; state.rec.detailLoading = false; state.rec.trans = ''; state.rec.showOrig = false; state.rec.detailShowTrans = false; state.rec.transLoading = false;
  openModal(modDetailHTML(res), { xwide: true });
  loadModCommunity(id);
  if (state.rec.autoTrans) translateCurrentMod(true);
  if (state.nav === 'discover' && state.rec.tab === 'lib') refreshRecDOM(false);
}
async function translateCurrentMod(silent) {
  const R = state.rec; const res = R.detail; if (!res || !res.item || R.transLoading) return;
  const raw = recItemRaw(res.item);
  const MT = (window.XI18N && XI18N.translateModTarget) ? XI18N.translateModTarget() : { code: 'zh-CN', native: '中文' };
  const target = MT.code;
  const label = target === 'zh-CN' ? '中文' : MT.native;
  const needTitle = recNeedsTrans(raw.title, target) && !recTransGet(raw.title, target);
  const needSummary = recNeedsTrans(raw.summary, target) && !recTransGet(raw.summary, target);
  if (!needTitle && !needSummary) {
    if (!silent) toast(`当前内容已经是${label}或已有译文`, 'ok');
    return;
  }
  R.transLoading = true;
  if (!silent && R.detail === res && !$('#modalRoot').classList.contains('hidden')) openModal(modDetailHTML(res), { xwide: true });
  const texts = [], meta = [];
  if (needTitle) { texts.push(raw.title); meta.push({ kind: 'title', key: recTransKey(target, raw.title) }); }
  if (needSummary) { texts.push(raw.summary); meta.push({ kind: 'summary', key: recTransKey(target, raw.summary) }); }
  try {
    const r = await api('/api/translate', { method: 'POST', body: { target, texts, source: 'auto' } });
    const results = (r && r.results) || [];
    let okCount = 0, lastErr = '';
    results.forEach((out, i) => {
      const m = meta[i]; if (!m) return;
      if (out && out.translated && out.text && !out.error && out.text !== texts[i]) {
        const translatedText = /^zh/i.test(target) ? xiApplyTerms(out.text) : out.text;
        recTransCache[m.key] = translatedText;
        okCount++;
        if (m.kind === 'summary') { R.trans = translatedText; xiGlossaryAdd({ id: res.item.id, title: raw.title, orig: texts[i], trans: out.text, source: res.item.source || '' }); }
      } else if (out && out.error) lastErr = out.error;
    });
    if (okCount) {
      R.detailShowTrans = true; R.showOrig = false;
      if (!silent) {
        const n = xiGlossaryTerms().length;
        toast(`已翻译为${label}${n ? '（术语词典 ' + n + ' 条已应用）' : ''}`, 'ok');
      }
    } else if (!silent) toast('翻译未完成：' + (lastErr || '接口未返回译文'), 'err');
  } catch (e) { if (!silent) toast('翻译失败：' + e.message, 'err'); }
  R.transLoading = false;
  if (R.detail === res) {
    if (state.nav === 'discover' && R.tab === 'lib') refreshRecDOM(false);
    if (R.detail === res && !$('#modalRoot').classList.contains('hidden')) openModal(modDetailHTML(res), { xwide: true });
  }
}
/* ============================== XI MOD 2.3 · 全站同步 / 集合 / 生命周期 / 术语表 ============================== */
async function loadSyncStatus(force) {
  if (state.sync.loading && !force) return state.sync.status;
  state.sync.loading = true;
  try {
    const r = await api('/api/v2/catalog/sync/status');
    state.sync.status = r; state.sync.lastAt = Date.now(); boot.sync = r;
    const S = r; const run = S.running || !!S.active || (S.queue && S.queue.length);
    if (run) ensureSyncPolling(); else stopSyncPolling();
    if (state.nav === 'discover' && state.rec.tab === 'lib' && !state.rec.loading) {
      const sb = $('#xiSyncBar'); if (sb) sb.outerHTML = renderXiSyncBarHTML();
      const hs = $('#recHeroStats'); if (hs) hs.innerHTML = renderRecHeroStatsHTML();
    }
    if (state.sync.drawerOpen) {
      const ae = document.activeElement; const busy = ae && $('#xiSyncDrawer') && $('#xiSyncDrawer').contains(ae) && ['SELECT', 'INPUT'].includes(ae.tagName);
      if (!busy) renderSyncDrawer();
    }
  } catch (e) { /* 保留旧状态 */ }
  state.sync.loading = false;
  return state.sync.status;
}
function ensureSyncPolling() {
  if (state.sync.pollTimer) return;
  state.sync.pollTimer = setInterval(async () => {
    if (document.hidden) return;
    const before = state.sync.status ? state.sync.status.rev : null;
    const r = await loadSyncStatus(true);
    const run = r && (r.running || r.active || (r.queue && r.queue.length));
    if (!run) stopSyncPolling();
    if (r && r.rev !== before) {
      // 同步批次有更新：刷新目录数据（防抖：至少间隔 4 秒）
      if (Date.now() - (state.sync.lastReloadAt || 0) > 4000) { state.sync.lastReloadAt = Date.now(); if (state.nav === 'discover' && state.rec.tab === 'lib' && !state.rec.loading) loadRec({ soft: true }); }
      if (typeof reloadBoot === 'function') { reloadBoot(true).catch(() => {}); }
    }
  }, 2600);
}
function stopSyncPolling() { if (state.sync.pollTimer) { clearInterval(state.sync.pollTimer); state.sync.pollTimer = null; } }
async function startCatalogSyncUi(opts) {
  if (state.sync.starting) return;
  state.sync.starting = true;
  const body = opts || {};
  try {
    const r = await api('/api/v2/catalog/sync/start', { method: 'POST', body });
    let msg = r.queued != null ? `已加入全站同步队列：${r.queued} 款游戏` : (r.scheduled ? '已排队同步当前游戏的所有来源' : '已开始全站同步');
    if (body.force) msg = body.all ? '已开始重新抓取全部游戏目录' : `已开始重新抓取「${recGameLabel(body.gameId)}」目录`;
    toast(msg, 'ok');
    await loadSyncStatus(true);
    ensureSyncPolling();
    if (state.nav === 'discover' && state.rec.tab === 'lib') refreshRecDOM(false);
  } catch (e) { toast('启动同步失败：' + e.message, 'err'); }
  state.sync.starting = false;
}
async function cancelCatalogSyncUi() {
  try { await api('/api/v2/catalog/sync/cancel', { method: 'POST', body: {} }); toast('已请求暂停同步队列（当前页完成后停止）', 'warn'); await loadSyncStatus(true); refreshRecDOM(false); }
  catch (e) { toast(e.message, 'err'); }
}
function openSyncPanel() {
  const S = state.sync.status; if (!S) { toast('同步状态尚未读取完成', 'warn'); return; }
  const rows = (S.games || []).slice().sort((a, b) => (a.gameId || '').localeCompare(b.gameId || '')).map(g => {
    const jobs = Object.values(g.jobs || {});
    return `<div class="xi-row"><div class="grow"><b>${esc(recGameLabel(g.gameId))}</b><small class="faint" style="display:block">${jobs.map(j => `${esc(REC_SITE_NAMES[j.source] || j.source)} ${j.count || 0}${j.status === 'done' ? '' : ' · ' + esc(j.status === 'needs_key' ? '需 Key' : j.status === 'blocked' ? '被拦截' : j.status === 'unsupported' ? '无分区' : j.status)}`).join(' · ') || '暂无任务'}</small></div><span class="pill">${g.total || 0} 条</span><button class="btn small ghost" data-action="xi-sync-game" data-id="${escAttr(g.gameId)}">${ic('refresh', 12)} 同步</button></div>`;
  }).join('');
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">XI MOD ATLAS · FULL SOURCE SYNC</div><h3 class="modal-title">全站 Mod 同步明细</h3><p class="modal-sub">各游戏在各来源的同步状态。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body">
      <div class="xi-sync-bar"><span class="xi-sync-dot ${S.running || S.active ? 'run' : 'ok'}"></span><b>${S.running || S.active ? '同步进行中' : '队列空闲'}</b><span class="muted">已缓存 ${fmtNum(S.cachedItems || S.totalCached || 0)} 条 · ${(S.jobs || []).length} 个来源任务${S.queue && S.queue.length ? ' · 队列 ' + S.queue.length + ' 款' : ''}</span><span class="grow"></span><button class="btn small soft" data-action="xi-sync-all">${ic('globe', 12)} 补齐全库</button>${S.running || S.active ? `<button class="btn small ghost" data-action="xi-sync-cancel">暂停</button>` : ''}</div>
      <div class="xi-mods-panel" style="margin-top:12px">${rows || '<div class="faint">暂无同步记录，点「补齐全库」开始。</div>'}</div>
      <div class="section-head" style="margin-top:18px"><div><h3 class="section-title">各来源状态</h3></div></div>
      <div class="xi-row-list">${(S.sources || []).map(s => `<div class="xi-row"><span class="xi-sync-dot ${s.count ? 'ok' : (s.needs_key || s.blocked || s.unsupported) ? 'warn' : ''}"></span><b style="min-width:120px">${esc(s.label || s.key)}</b><span class="muted grow">${s.count || 0} 条 · 完成 ${s.done || 0} · 需 Key ${s.needs_key || 0} · 被拦截 ${s.blocked || 0} · 无分区 ${s.unsupported || 0} · 出错 ${s.error || 0}</span></div>`).join('')}</div>
    </div><div class="modal-foot"><button class="btn ghost" data-action="goto-sources">去配置 API Key</button><span class="grow"></span><button class="btn primary" data-action="close-modal">关闭</button></div>`, { xwide: true });
}
/* ============================== XI MOD 2.3.1 · 同步中心抽屉 / 维护 / 离线目录包 ============================== */
function fmtEta(ms) {
  ms = Number(ms) || 0; if (ms <= 0) return '不到 1 秒';
  const s = Math.round(ms / 1000); if (s < 60) return s + ' 秒';
  const m = Math.floor(s / 60), r = s % 60; if (m < 60) return m + ' 分' + (r ? ' ' + r + ' 秒' : '');
  return Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分';
}
function xiJobStatusLabel(st) { return ({ done: '完成', syncing: '同步中', partial: '可续跑', needs_key: '需 Key', blocked: '被拦截', error: '出错', unsupported: '无分区', idle: '待同步' })[st] || st || '待同步'; }
function openSyncDrawer() {
  state.sync.drawerOpen = true;
  if (!state.sync.maint) loadSyncMaintenance();
  renderSyncDrawer();
  loadSyncStatus(true).then(() => { if (state.sync.drawerOpen) renderSyncDrawer(); }).catch(() => {});
}
function closeSyncDrawer() { state.sync.drawerOpen = false; const el = $('#xiSyncDrawer'); if (el) { el.classList.add('hidden'); el.innerHTML = ''; } }
async function loadSyncMaintenance() {
  try { state.sync.maint = await api('/api/v2/catalog/sync/maintenance'); state.sync.offline = await api('/api/v2/catalog/sync/offline'); }
  catch (e) { state.sync.maintError = e.message || String(e); }
  if (state.sync.drawerOpen) renderSyncDrawer();
}
function renderSyncDrawer() {
  const el = $('#xiSyncDrawer'); if (!el) return;
  const S = state.sync.status || {}; const M = state.sync.maint || null; const O = state.sync.offline || { files: [] };
  const jobs = S.jobs || []; const cnt = st => jobs.filter(j => j.status === st).length;
  const sources = S.sources || [];
  const active = S.active; const run = S.running || !!active || (S.queue && S.queue.length);
  const games = (S.games || []).slice().sort((a, b) => {
    const sa = Object.values(a.jobs || {}).some(j => j.gameId === (active && active.gameId)) ? -1 : 0;
    return sa - (Object.values(b.jobs || {}).some(j => j.gameId === (active && active.gameId)) ? -1 : 0);
  });
  const rateOpts = [0, 500, 2000, 6000];
  const srcRows = sources.map(s => `<div class="xi-drawer-src ${s.paused ? 'paused' : ''}">
      <div class="xi-ds-head"><span class="xi-sync-dot ${s.syncing ? 'run' : s.count ? 'ok' : (s.needs_key || s.blocked) ? 'warn' : ''}"></span><b>${esc(s.label || s.key)}</b>${s.paused ? '<span class="pill warn">已暂停</span>' : (s.syncing ? '<span class="pill accent">同步中</span>' : '')}<span class="grow"></span><span class="faint">${fmtNum(s.count || 0)} 条 · 完成 ${s.done || 0} · 续跑 ${s.partial || 0} · 需Key ${s.needs_key || 0} · 拦截 ${s.blocked || 0} · 出错 ${s.error || 0}</span></div>
      <div class="xi-ds-ctrl"><button class="btn small ${s.paused ? 'primary' : 'ghost'}" data-action="xi-sync-src-pause" data-source="${escAttr(s.key)}" data-paused="${s.paused ? '0' : '1'}">${s.paused ? '恢复同步' : '暂停来源'}</button>
        <label class="xi-rate-label">限速间隔 <select class="input xi-rate-select" data-action="xi-sync-src-rate" data-source="${escAttr(s.key)}">${rateOpts.map(ms => `<option value="${ms}" ${Number(s.rateMs || 0) === ms ? 'selected' : ''}>${ms ? (ms >= 1000 ? (ms / 1000) + ' 秒/页' : ms + ' 毫秒/页') : '不限速'}</option>`).join('')}</select></label>
        ${s.key === 'github' ? `<span class="faint">匿名每款续传上限 300 条，断点自动保存</span>` : ''}
      </div></div>`).join('');
  const jobRows = games.map(g => {
    const js = Object.values(g.jobs || {}); const busy = active && active.gameId === g.gameId;
    const eta = busy && active.etaMs ? `<span class="pill accent">预计还需 ${fmtEta(active.etaMs)}</span>` : '';
    const fails = js.filter(j => ['partial', 'error', 'blocked', 'needs_key'].includes(j.status));
    return `<div class="xi-drawer-game ${busy ? 'busy' : ''}">
      <div class="xi-dg-head"><b>${esc(recGameLabel(g.gameId))}</b>${busy ? '<span class="spinner" style="width:11px;height:11px"></span>' : ''}${eta}<span class="grow"></span><span class="pill">${fmtNum(js.reduce((a, j) => a + (j.offline ? 0 : (j.count || 0)), 0))} 条</span>
        ${fails.length ? `<button class="btn small ghost" data-action="xi-sync-retry" data-id="${escAttr(g.gameId)}">${ic('refresh', 12)} 重试失败/续跑 (${fails.length})</button>` : `<button class="btn small ghost" data-action="xi-sync-game" data-id="${escAttr(g.gameId)}">${ic('refresh', 12)} 同步</button>`}</div>
      <div class="xi-dg-jobs">${js.sort((a, b) => (b.count || 0) - (a.count || 0)).map(j => `<span class="xi-dg-job" title="${escAttr(j.error || j.note || '')}"><i class="xi-sync-dot ${j.status === 'syncing' ? 'run' : (j.status === 'done' && j.count) ? 'ok' : (j.status === 'partial' || j.status === 'needs_key' || j.status === 'blocked') ? 'warn' : 'err'}"></i>${esc(REC_SITE_NAMES[j.source] || j.source)} ${fmtNum(j.count || 0)} · ${esc(xiJobStatusLabel(j.status))}${j.status === 'syncing' && j.etaMs ? ' · ' + fmtEta(j.etaMs) : ''}${j.offline ? ' · 离线包' : ''}</span>`).join('')}</div>
    </div>`;
  }).join('');
  const offlineFiles = (O.files || []).map(f => `<div class="xi-offline-row"><b class="ellipsis">${esc(f.name)}</b><span class="faint">${fmtBytes(f.bytes)} · ${timeAgo(f.mtime)}</span><span class="grow"></span><button class="btn small ghost" data-action="xi-offline-download" data-name="${escAttr(f.name)}">${ic('download', 12)} 下载</button><button class="btn small primary" data-action="xi-offline-import" data-name="${escAttr(f.name)}">${ic('download', 12)} 导入即用</button></div>`).join('');
  el.classList.remove('hidden');
  el.innerHTML = `<div class="xi-drawer-mask" data-action="xi-sync-drawer-close"></div>
  <aside class="xi-sync-drawer" role="dialog" aria-label="同步中心">
    <div class="xi-sd-head"><div><div class="eyebrow">SYNC CENTER</div><h3>同步中心</h3><p class="xi-sd-sub">${run ? '同步进行中' + (S.queueEtaMs ? ' · 队列预计 ' + fmtEta(S.queueEtaMs) : '') : '队列空闲'} · 已缓存 ${fmtNum(S.cachedItems || 0)} 条</p></div><button class="iab-btn" data-action="xi-sync-drawer-close" title="关闭">${ic('x', 16)}</button></div>
    <div class="xi-sd-stats">
      <div><b>${fmtNum(S.cachedItems || 0)}</b><span>目录条目</span></div>
      <div><b>${cnt('done')}</b><span>完成来源任务</span></div>
      <div><b>${cnt('partial') + cnt('error')}</b><span>失败 / 可续跑</span></div>
      <div><b>${cnt('needs_key')}</b><span>需 Key</span></div>
      <div><b>${cnt('blocked')}</b><span>被拦截</span></div>
    </div>
    <div class="xi-sd-toolbar"><button class="btn small soft" data-action="xi-sync-all">${ic('globe', 12)} 全库同步</button>${run ? `<button class="btn small ghost" data-action="xi-sync-cancel">${ic('pause', 12)} 暂停队列</button>` : ''}<span class="grow"></span><button class="btn small ghost" data-action="xi-sync-maintenance-refresh">${ic('refresh', 12)} 刷新存储信息</button></div>
    <div class="xi-sd-scroll">
      <div class="xi-sd-section-title">单来源控制</div>
      ${srcRows || '<div class="faint">暂无来源状态</div>'}
      <div class="xi-sd-section-title">按游戏进度 <span class="faint">${games.length} 款游戏 · 当前 ${active ? esc(recGameLabel(active.gameId)) + ' × ' + esc(REC_SITE_NAMES[active.source] || active.source) : '空闲'}</span></div>
      ${jobRows || '<div class="faint">暂无同步任务</div>'}
      <div class="xi-sd-section-title">同步缓存维护</div>
      <div class="xi-sd-panel">
        ${M ? `<div class="xi-maint-grid"><div><b>${fmtBytes(M.totalBytes || 0)}</b><span>总占用</span></div><div><b>${fmtBytes(M.items && M.items.bytes || 0)}</b><span>分块缓存 · ${M.items ? M.items.files : 0} 个文件</span></div><div><b>${M.hot && M.hotIndex ? fmtNum(M.hotIndex.total || 0) : '—'}</b><span>热索引总量 · 仅热区 ${M.hotIndex ? fmtNum(M.hotIndex.hot || 0) : 0} 条进内存</span></div><div><b>${M.unreferencedChunks || 0}</b><span>未引用旧分块</span></div></div><p class="faint xi-maint-note">${M.lastCompaction ? '上次压缩：' + timeAgo(M.lastCompaction.at) : '尚未压缩'}</p>` : `<div class="faint">${state.sync.maintError ? '读取存储信息失败：' + esc(state.sync.maintError) : '正在读取存储占用…'}</div>`}
        <div class="xi-sd-actions"><button class="btn small primary" data-action="xi-sync-compact" ${state.sync.compacting ? 'disabled' : ''}>${state.sync.compacting ? '<span class="spinner" style="width:12px;height:12px"></span> 压缩中…' : ic('cube', 12) + ' 一键压缩并清理旧缓存'}</button><button class="btn small ghost" data-action="xi-sync-hot-rebuild">${ic('refresh', 12)} 重建冷热索引</button></div>
      </div>
      <div class="xi-sd-section-title">离线目录包</div>
      <div class="xi-sd-panel">
        <div class="xi-sd-actions"><button class="btn small primary" data-action="xi-offline-export" ${state.sync.offlineBusy ? 'disabled' : ''}>${state.sync.offlineBusy ? '<span class="spinner" style="width:12px;height:12px"></span> 正在打包…' : ic('download', 12) + ' 导出离线目录包'}</button><label class="btn small ghost xi-offline-upload">${ic('download', 12)} 导入本机离线包文件<input type="file" accept=".gz" data-action="xi-offline-upload" hidden></label></div>
        ${S.lastOfflineImport ? `<p class="faint xi-maint-note">最近导入：${esc(S.lastOfflineImport.file)} · ${fmtNum(S.lastOfflineImport.count || 0)} 条 · ${timeAgo(S.lastOfflineImport.at)}</p>` : ''}
        ${offlineFiles || '<div class="faint xi-maint-note">还没有导出过离线目录包。</div>'}
      </div>
    </div>
  </aside>`;
}
async function xiSyncControl(source, patch, btn) {
  try { const r = await api('/api/v2/catalog/sync/control', { method: 'POST', body: Object.assign({ source }, patch) }); await loadSyncStatus(true); renderSyncDrawer(); toast((patch.paused === true ? '已暂停 ' + source : patch.paused === false ? '已恢复 ' + source + (r.requeued ? '，重新入队 ' + r.requeued + ' 款游戏' : '') : patch.rateMs != null ? '已设置 ' + source + ' 限速' : '已更新来源控制'), 'ok'); }
  catch (e) { toast('来源控制失败：' + e.message, 'err'); }
}
async function xiRetryGameFailures(gameId) {
  const S = state.sync.status || {}; const gs = (S.games || []).find(g => g.gameId === gameId); const jobs = gs ? Object.values(gs.jobs || {}) : [];
  const sources = jobs.filter(j => ['partial', 'error', 'blocked'].includes(j.status)).map(j => j.source);
  if (!sources.length) { toast('该游戏没有失败/可续跑来源，改为常规检查同步', 'warn'); startCatalogSyncUi({ gameId }); return; }
  try { await api('/api/v2/catalog/sync/start', { method: 'POST', body: { gameId, sources } }); toast(`已重试 ${recGameLabel(gameId)} 的 ${sources.length} 个失败/续跑来源`, 'ok'); await loadSyncStatus(true); renderSyncDrawer(); }
  catch (e) { toast('重试失败：' + e.message, 'err'); }
}
async function xiCompactCache() {
  if (state.sync.compacting) return; state.sync.compacting = true; renderSyncDrawer();
  try { const r = await api('/api/v2/catalog/sync/compact', { method: 'POST', body: {} }); toast(`缓存压缩完成：转换 ${r.converted} 个分块，清理 ${r.orphansRemoved} 个旧文件，释放 ${fmtBytes(r.savedBytes || 0)}`, 'ok'); await loadSyncMaintenance(); await loadSyncStatus(true); }
  catch (e) { toast('压缩失败：' + e.message, 'err'); }
  state.sync.compacting = false; renderSyncDrawer();
}
async function xiExportOffline() {
  if (state.sync.offlineBusy) return; state.sync.offlineBusy = true; renderSyncDrawer();
  try { const r = await api('/api/v2/catalog/sync/offline/export', { method: 'POST', body: {} }); toast(`离线目录包已生成：${r.name} · ${fmtBytes(r.bytes)} · ${fmtNum(r.count)} 条`, 'ok'); await loadSyncMaintenance(); }
  catch (e) { toast('导出离线包失败：' + e.message, 'err'); }
  state.sync.offlineBusy = false; if (state.sync.drawerOpen) renderSyncDrawer();
}
async function xiImportOffline(name, uploadedFile) {
  try {
    let fileName = name;
    if (uploadedFile) {
      fileName = (uploadedFile.name || 'catalog.jsonl.gz').replace(/[^A-Za-z0-9_.-]/g, '_');
      state.sync.offlineBusy = true; renderSyncDrawer();
      const res = await fetch('/api/v2/catalog/sync/offline/upload?name=' + encodeURIComponent(fileName), { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', 'X-XI-Token': xiToken() }, body: uploadedFile });
      const up = await res.json(); if (!res.ok || !up.ok) throw new Error(up.error || '上传失败');
      toast(`离线目录包导入成功：${fmtNum(up.imported || 0)} 条 · ${up.games || 0} 款游戏`, 'ok');
    } else {
      const r = await api('/api/v2/catalog/sync/offline/import', { method: 'POST', body: { name } }); toast(`离线目录包「${name}」已导入：${fmtNum(r.imported || 0)} 条 · ${r.games || 0} 款游戏`, 'ok');
    }
    LCATRESET(); await loadSyncMaintenance(); await loadSyncStatus(true); if (state.nav === 'discover' && state.rec.tab === 'lib') loadRec({ soft: true });
  } catch (e) { toast('导入离线包失败：' + e.message, 'err'); }
  state.sync.offlineBusy = false; if (state.sync.drawerOpen) renderSyncDrawer();
}
async function xiTestKey(el) {
  const kind = el.dataset.kind || '', keyName = el.dataset.key || '';
  const inp = $('#setKey_' + keyName) || (keyName ? $('#' + keyName) : null) || $('#setCurseKey');
  const value = (inp && inp.value || '').trim();
  const old = el.innerHTML; el.disabled = true; el.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 测试中';
  try {
    const r = await api('/api/v2/settings/test', { method: 'POST', body: { kind, value } });
    if (r.valid) toast(`${kind.toUpperCase()} 测试通过：${r.detail || r.note || '接口返回有效'}${r.anonymous ? '（当前未填 Key，匿名通道可用）' : ''}`, 'ok');
    else toast(`${kind.toUpperCase()} 测试未通过：${r.detail || r.error || ('HTTP ' + (r.status || ''))}`, 'err');
  } catch (e) { toast('测试请求失败：' + e.message, 'err'); }
  el.disabled = false; el.innerHTML = old;
}
function LCATRESET() { try { state.rec.data = null; } catch {} }
/* --- 术语表（本地积累翻译对，支持导出 JSON/CSV） --- */
function xiGlossary() { try { const a = JSON.parse(localStorage.getItem('xi_glossary') || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
function xiGlossaryTerms() { try { const a = JSON.parse(localStorage.getItem('xi_glossary_terms') || '[]'); return Array.isArray(a) ? a.filter(x => x && x.from && x.to) : []; } catch { return []; } }
function xiSaveGlossaryTerms(list) { try { localStorage.setItem('xi_glossary_terms', JSON.stringify((list || []).slice(0, 5000))); } catch {} }
function xiApplyTerms(text) {
  let s = String(text || ''); const terms = xiGlossaryTerms().slice().sort((a, b) => String(b.from).length - String(a.from).length);
  for (const t of terms) {
    const from = String(t.from || '').trim(); const to = String(t.to || '').trim(); if (!from || !to) continue;
    try { s = s.replace(new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), to); } catch { s = s.split(from).join(to); }
  }
  return s;
}
function xiExportTermsCSV() {
  const terms = xiGlossaryTerms(); if (!terms.length) { toast('术语词典还是空的：先在「管理术语词典」里添加词条或导入 CSV', 'warn'); return; }
  const q = s => '"' + String(s || '').replace(/"/g, '""') + '"';
  const text = '\ufeff' + 'from,to\n' + terms.map(t => [t.from, t.to].map(q).join(',')).join('\n');
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'xi-mod-terms.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); toast(`已导出术语词典 CSV（${terms.length} 条），可在 Excel 编辑后再导入`, 'ok');
}
function xiParseCSV(text) {
  const rows = []; let row = [], cur = '', q = false; const s = String(text || '').replace(/^\ufeff/, '');
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c; }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim()));
}
function xiImportTermsCSV(text) {
  const rows = xiParseCSV(text); if (!rows.length) return 0;
  const head = rows[0].map(x => String(x).trim().toLowerCase());
  let fi = head.findIndex(x => ['from', 'term', 'en', 'source', 'original'].includes(x)); let ti = head.findIndex(x => ['to', 'translation', 'zh', 'target', 'replacement'].includes(x));
  let body = rows; if (fi >= 0 && ti >= 0) body = rows.slice(1); else { fi = 0; ti = 1; }
  const existing = xiGlossaryTerms(); const map = new Map(existing.map(t => [String(t.from).toLowerCase(), t]));
  let added = 0;
  for (const r of body) { const from = String(r[fi] || '').trim(), to = String(r[ti] || '').trim(); if (!from || !to) continue; map.set(from.toLowerCase(), { id: 'term_' + Date.now() + '_' + (added++), from, to }); }
  xiSaveGlossaryTerms(Array.from(map.values())); return added;
}
function openGlossaryModal() {
  const terms = xiGlossaryTerms(); const pairs = xiGlossary();
  state.gloss = { terms: terms.slice(), mode: state.gloss && state.gloss.mode || 'terms' };
  renderGlossaryModal(pairs);
}
function renderGlossaryModal(pairs) {
  const G = state.gloss || { terms: xiGlossaryTerms() }; const terms = G.terms || [];
  const rows = terms.map((t, i) => `<div class="xi-gloss-row" data-term-id="${escAttr(t.id || i)}"><input data-term-field="from" value="${escAttr(t.from)}" placeholder="原词 / 英文术语"><span class="faint">→</span><input data-term-field="to" value="${escAttr(t.to)}" placeholder="统一中文译名"><button class="btn small ghost" data-action="xi-gloss-term-save" data-idx="${i}">保存</button><button class="btn small ghost" data-action="xi-gloss-term-del" data-idx="${i}" title="删除该词条">${ic('trash', 12)}</button></div>`).join('');
  const pairRows = xiGlossary().slice().map(p => `<div class="xi-gloss-row"><b class="ellipsis" style="flex:1;min-width:0">${esc(p.title || p.id)}</b><span class="faint">${timeAgo(p.at)}</span><button class="btn small ghost" data-action="xi-gloss-pair-del" data-id="${escAttr(p.id)}">${ic('trash', 12)}</button></div>`).join('');
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · GLOSSARY</div><h3 class="modal-title">翻译术语词典</h3><p class="modal-sub">翻译后按词典自动替换；支持 CSV 导入导出。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body">
      <div class="xi-gloss-box"><h4>术语词条（${terms.length}）</h4>
        <div class="xi-gloss-add"><input id="glNewFrom" placeholder="例如 Mod Configuration Menu / Stutter Fix / Load Order"><input id="glNewTo" placeholder="例如 Mod 配置菜单 / 卡顿修复 / 加载顺序"><button class="btn small primary" data-action="xi-gloss-term-add">${ic('plus', 12)} 添加词条</button></div>
        <div class="xi-gloss-add" style="align-items:center"><button class="btn small ghost" data-action="xi-gloss-terms-export">${ic('download', 12)} 导出词典 CSV</button><label class="btn small ghost xi-offline-upload">${ic('download', 12)} 导入词典 CSV<input type="file" accept=".csv,text/csv" data-action="xi-gloss-terms-import" hidden></label><span class="faint" style="font-size:11.5px">CSV 表头：from,to（也识别 term,translation / original,translation）；相同原词会被新译名覆盖</span></div>
        <div class="xi-gloss-list">${rows || '<div class="faint" style="padding:8px 0">还没有术语词条，先添加一条，或导入 CSV。</div>'}</div>
      </div>
      <div class="xi-gloss-box"><h4>已保存的整段译文（${pairs.length}）</h4><p class="faint" style="margin:0;font-size:11.5px">翻译时自动收集的句对，可删除或导出。</p><div class="xi-gloss-list">${pairRows || '<div class="faint" style="padding:8px 0">暂无整段译文</div>'}</div></div>
    </div>
    <div class="modal-foot"><button class="btn ghost" data-action="close-modal">关闭</button><button class="btn primary" data-action="close-modal">完成</button></div>`, { wide: true });
}
function xiGlossCollectFromDOM() {
  const rows = Array.from(document.querySelectorAll('.xi-gloss-row[data-term-id]')); return rows.map((r, i) => ({ id: r.dataset.termId || ('term_' + i), from: (r.querySelector('[data-term-field="from"]') || {}).value || '', to: (r.querySelector('[data-term-field="to"]') || {}).value || '' })).filter(t => t.from.trim() && t.to.trim());
}
function xiGlossaryAdd(entry) {
  if (!entry || !entry.orig || !entry.trans) return;
  const arr = xiGlossary().filter(x => x.id !== entry.id);
  arr.unshift({ id: entry.id || ('t_' + Date.now()), title: (entry.title || '').slice(0, 120), orig: String(entry.orig).slice(0, 4000), trans: String(entry.trans).slice(0, 4000), source: entry.source || '', at: new Date().toISOString() });
  try { localStorage.setItem('xi_glossary', JSON.stringify(arr.slice(0, 300))); } catch {}
}
function xiExportGlossary(format) {
  const arr = xiGlossary(); if (!arr.length) { toast('还没有翻译记录，先在 Mod 详情里使用「翻译成中文」', 'warn'); return; }
  let text = '', name = '', type = 'application/json';
  if (format === 'csv') {
    const q = s => '"' + String(s || '').replace(/"/g, '""') + '"';
    text = '\ufeff' + 'id,title,source,original,translation,time\n' + arr.map(x => [x.id, x.title, x.source, x.orig, x.trans, x.at].map(q).join(',')).join('\n'); name = 'xi-mod-glossary.csv'; type = 'text/csv;charset=utf-8';
  } else { text = JSON.stringify({ app: 'XI MOD', version: boot.version, exportedAt: new Date().toISOString(), entries: arr, terms: xiGlossaryTerms() }, null, 2); name = 'xi-mod-glossary.json'; }
  try { const blob = new Blob([text], { type }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); toast(`已导出术语表（${arr.length} 条）→ 浏览器下载 ${name}`, 'ok'); } catch (e) { toast('导出失败：' + e.message, 'err'); }
}
/* --- 已安装 Mod 记录 / 更新检查 / 回滚 --- */
async function openModsLifecycleModal(gameId) {
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · MOD LIFECYCLE</div><h3 class="modal-title">已安装 Mod 与回滚</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="xi-mods-panel"><span class="spinner"></span> 正在读取安装记录与更新…</div></div>` , { xwide: true });
  try {
    const qs = gameId ? ('?game=' + encodeURIComponent(gameId)) : '';
    const [ins, up] = await Promise.all([api('/api/v2/mods/installed' + qs), api('/api/v2/mods/check-updates' + qs)]);
    state.life = { records: ins, updates: up, gameId };
    const snaps = ins.snapshots || []; const items = ins.items || [];
    const upd = up.items || up.updates || [];
    const gName = g => recGameLabel(g);
    openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · MOD LIFECYCLE</div><h3 class="modal-title">已安装 Mod · 更新与回滚${gameId ? ' · ' + esc(gName(gameId)) : ''}</h3><p class="modal-sub">记录已安装文件与原文件备份，可检查更新并回滚。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
      <div class="modal-body">
        <div class="md-block"><div class="md-block-head"><b>可更新提醒</b><span class="pill ${upd.length ? 'accent' : 'ok'}">${upd.length ? upd.length + ' 个可更新' : '暂无更新'}</span></div>
          ${upd.length ? `<div class="xi-mods-panel" style="margin-top:8px">${upd.slice(0, 30).map(u => `<div class="xi-row"><div class="grow"><b>${esc(u.title || u.name || u.catalogId || '未命名 Mod')}</b><small class="faint" style="display:block">${esc(u.installedVersion || u.version || '—')} → ${esc(u.latestVersion || u.newVersion || '新版本')} · ${esc(u.reason || u.source || '')}</small></div><span class="pill accent">可更新</span><button class="btn small ghost" data-action="xi-upd-diff" data-id="${escAttr(u.recordId || u.snapshotId || u.id || '')}" data-catalog="${escAttr(u.catalogId || '')}" data-title="${escAttr(u.title || u.name || '')}" data-game="${escAttr(u.gameId || state.life.gameId || '')}">${ic('info', 12)} 版本差异</button></div>`).join('')}</div>` : `<div class="rp-note">${esc(up.note || up.error || '已安装记录与全站目录版本一致，或尚未记录版本号。')}</div>`}
        </div>
        <div class="md-block"><div class="md-block-head"><b>安装记录 / 回滚点</b><span class="pill">${items.length} 条记录 · ${snaps.length} 个快照</span></div>
          ${(items.length || snaps.length) ? `<div class="xi-mods-panel">${(items.length ? items : snaps).slice(0, 40).map(r => { const id = r.snapshotId || r.id; return `<div class="xi-row"><div class="grow"><b>${esc(r.title || r.name || 'Mod')}</b><small class="faint" style="display:block">${esc(gName(r.gameId))}${r.version ? ' · v' + esc(r.version) : ''}${r.source ? ' · ' + esc(r.source) : ''}${r.installedAt || r.createdAt ? ' · ' + timeAgo(r.installedAt || r.createdAt) : ''}${r.fileCount != null ? ' · ' + r.fileCount + ' 个文件' : ''}</small></div><span class="pill ${r.rolledBack ? 'warn' : 'ok'}">${r.rolledBack ? '已回滚' : '可回滚'}</span>${id ? `<button class="btn small ghost" data-action="xi-life-rollback" data-id="${escAttr(id)}" ${r.rolledBack ? 'disabled' : ''}>${ic('restart', 12)} 回滚</button>` : ''}</div>`; }).join('')}</div>` : '<div class="empty" style="margin:10px 0"><b>还没有安装记录</b>把 Mod 压缩包拖进 XI MOD 完成一次安装后，这里会自动生成可回滚记录。</div>'}
        </div>
      </div><div class="modal-foot"><button class="btn ghost" data-action="xi-import-hint">导入新 Mod</button><span class="grow"></span><button class="btn primary" data-action="close-modal">关闭</button></div>`, { xwide: true });
  } catch (e) { openModal(`<div class="modal-head"><div><h3 class="modal-title">读取安装记录失败</h3><p class="modal-sub">${esc(e.message)}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn primary" data-action="close-modal">关闭</button></div>`); }
}
async function openUpdateDiffModal(el) {
  const body = { id: el.dataset.id || '', catalogId: el.dataset.catalog || '', title: el.dataset.title || '', gameId: el.dataset.game || '' };
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · UPDATE DIFF</div><h3 class="modal-title">版本差异预览</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="xi-mods-panel"><span class="spinner"></span> 正在比对已安装版本与目录最新版本…</div></div>`, { wide: true });
  try {
    const r = await api('/api/v2/mods/update-diff', { method: 'POST', body });
    const inst = r.installed || {}, latest = r.latest || {}, changes = r.changes || [];
    const rows = changes.map(c => `<tr class="${c.changed ? 'xi-upd-changed' : ''}"><th>${esc(c.label || c.field)}${c.changed ? ' <span class="xi-upd-badge">有变化</span>' : ' <span class="xi-upd-badge same">相同</span>'}</th><td>${esc(String(c.before == null || c.before === '' ? '—' : c.before)).slice(0, 500)}</td><td>${esc(String(c.after == null || c.after === '' ? '—' : c.after)).slice(0, 500)}</td></tr>`).join('');
    const changedN = changes.filter(c => c.changed).length;
    openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · UPDATE DIFF</div><h3 class="modal-title">版本差异预览 · ${esc(latest.title || body.title || 'Mod')}</h3><p class="modal-sub">对比已安装版本与最新版本；更新前会自动备份。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
      <div class="modal-body">
        <div class="xi-upd-diff"><h4>${r.hasUpdate ? `发现新版本：${esc(inst.version || '—')} → ${esc(latest.version || '新版本')}` : '当前已是最新，或目录暂无该 Mod 的条目'}</h4>
          <div class="kv-list"><div class="kv"><b>已安装版本</b><span>${esc(inst.version || '—')}${inst.installedAt ? ' · ' + timeAgo(inst.installedAt) : ''}${inst.filesCount != null ? ' · ' + inst.filesCount + ' 个文件' : ''}</span></div><div class="kv"><b>目录最新</b><span>${esc(latest.version || '—')}${latest.updatedAt ? ' · ' + esc(latest.updatedAt) : ''}${latest.size ? ' · ' + esc(String(latest.size)) : ''}</span></div><div class="kv"><b>作者 / 来源</b><span>${esc(latest.author || '—')} · ${esc(latest.source || '—')}</span></div></div>
          ${latest.url ? `<div class="xi-sd-actions"><button class="btn small primary" data-action="open-link" data-url="${escAttr(latest.url)}" data-game="${escAttr(body.gameId || '')}">${ic('globe', 13)} 打开新版来源页</button>${latest.directDownload && latest.directDownload !== 'True' ? `<button class="btn small soft" data-action="mod-download" data-url="${escAttr(latest.directDownload)}" data-name="${escAttr((latest.title || body.title || 'mod') + '-' + (latest.version || 'new'))}" data-game="${escAttr(body.gameId || '')}" data-catalog="${escAttr(latest.catalogId || body.catalogId || '')}" data-source="${escAttr(latest.source || '')}">${ic('download', 13)} 下载新版并导入（自动备份旧版）</button>` : ''}</div>` : ''}
        </div>
        <div class="xi-upd-diff"><h4>字段差异 <span class="faint">${changes.length ? changedN + ' 项变化 / 共 ' + changes.length + ' 项' : ''}</span></h4>
          ${changes.length ? `<table class="xi-upd-table"><thead><tr><th>字段</th><th>已安装</th><th>目录最新</th></tr></thead><tbody>${rows}</tbody></table>` : `<div class="faint">没有可比对的字段（可能只有一侧存在记录）。</div>`}
          ${r.summaryDiff ? `<div class="rp-note" style="white-space:pre-wrap;max-height:180px;overflow:auto">${esc(String(r.summaryDiff)).slice(0, 1800)}</div>` : ''}
        </div>
      </div>
      <div class="modal-foot"><span class="faint" style="margin-right:auto">${r.hasUpdate ? '确认新版文件与说明符合预期后再更新' : (r.note || '')}</span><button class="btn ghost" data-action="close-modal">关闭</button></div>`, { wide: true });
  } catch (e) { openModal(`<div class="modal-head"><div><h3 class="modal-title">差异比对失败</h3><p class="modal-sub">${esc(e.message)}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn primary" data-action="close-modal">关闭</button></div>`, { wide: true }); }
}
async function rollbackModSnapshot(id) {
  if (!id) return;
  try { const r = await api('/api/v2/mods/rollback', { method: 'POST', body: { snapshotId: id } }); toast(`已回滚：还原/清理 ${(r.restored || 0) + (r.removed || 0)} 个文件${r.backups ? '，并生成回滚前快照' : ''}`, 'ok'); await openModsLifecycleModal(state.life.gameId || ''); }
  catch (e) { toast('回滚失败：' + e.message, 'err'); }
}
/* --- Mod 集合 / 加载顺序 / 分享码 --- */
async function openCollectionsModal() {
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · COLLECTIONS</div><h3 class="modal-title">Mod 集合与加载顺序</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="xi-mods-panel"><span class="spinner"></span> 正在读取集合…</div></div>`, { xwide: true });
  try {
    const r = await api('/api/v2/collections'); state.cols = { list: r.collections || [], activeId: (state.cols && state.cols.activeId) || ((r.collections || [])[0] || {}).id || '' };
    renderCollectionsModal();
  } catch (e) { toast('读取集合失败：' + e.message, 'err'); }
}
function renderCollectionsModal() {
  const C = state.cols || { list: [], activeId: '' }; const col = C.list.find(x => x.id === C.activeId) || C.list[0];
  const items = col ? (col.items || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0)) : [];
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · COLLECTIONS</div><h3 class="modal-title">Mod 集合与加载顺序</h3><p class="modal-sub">整理常用 Mod 与加载顺序，可用 XIMOD1 分享码导入导出。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body">
      <div class="xi-code"><input id="colNewName" class="input" placeholder="新集合名称，例如：赛博夜之城画质包"><button class="btn primary small" data-action="xi-col-create">${ic('plus', 13)} 新建集合</button></div>
      <div class="xi-code"><span class="faint">我的集合</span><select id="colSelect" class="input" style="max-width:260px">${C.list.map(c => `<option value="${escAttr(c.id)}" ${col && c.id === col.id ? 'selected' : ''}>${esc(c.name)}（${(c.items || []).length}）</option>`).join('') || '<option value="">暂无集合</option>'}</select>${col ? `<button class="btn small" data-action="xi-col-export" data-id="${escAttr(col.id)}">${ic('external', 12)} 导出分享码</button><button class="btn small ghost" data-action="xi-col-delete" data-id="${escAttr(col.id)}">${ic('trash', 12)} 删除</button>` : ''}</div>
      ${col ? `<div class="xi-mods-panel" style="margin-top:12px"><div class="md-block-head"><b>${esc(col.name)}</b><span class="pill">${items.length} 个 Mod${col.gameId ? ' · ' + esc(recGameLabel(col.gameId)) : ''}</span></div>
        ${items.length ? items.map((it, i) => `<div class="xi-row"><span class="pill">${i + 1}</span><span class="xi-sync-dot ${it.enabled !== false ? 'ok' : ''}"></span><div class="grow"><b>${esc(it.title || it.id)}</b><small class="faint" style="display:block">${esc(REC_SITE_NAMES[it.source] || it.source || 'Mod')}${it.enabled !== false ? ' · 加载顺序 ' + (i + 1) : ' · 已停用'}</small></div><button class="btn small ghost" data-action="xi-col-move" data-id="${escAttr(it.id)}" data-dir="-1" ${i === 0 ? 'disabled' : ''}>${ic('up', 12)}</button><button class="btn small ghost" data-action="xi-col-move" data-id="${escAttr(it.id)}" data-dir="1" ${i === items.length - 1 ? 'disabled' : ''}>${ic('down', 12)}</button><button class="btn small ghost" data-action="xi-col-remove" data-id="${escAttr(it.id)}" data-col="${escAttr(col.id)}">${ic('x', 12)}</button></div>`).join('') : '<div class="empty" style="margin:10px 0"><b>集合还是空的</b>在 Mod 详情弹窗里点「加入集合」，或在当前集合里导入分享码。</div>'}
        <div class="rp-note">加载顺序：数字越小越先加载；实际是否按此顺序加载取决于游戏加载器，导出分享码时顺序会一并保存。</div></div>` : ''}
      <div class="xi-mods-panel" style="margin-top:12px"><b>导入 / 导出分享码</b><div class="xi-code"><input id="colCodeInput" class="input" placeholder="粘贴 XIMOD1: 开头的集合分享码"><button class="btn primary small" data-action="xi-col-import">${ic('download', 13)} 导入集合</button></div><div id="colCodeOut" class="rp-note" style="word-break:break-all;margin-top:8px">导出后可在这里看到分享码（同时自动复制到剪贴板）。</div></div>
    </div><div class="modal-foot">${col ? `<button class="btn soft" data-action="xi-col-install-plan" data-col="${escAttr(col.id)}">${ic('download', 13)} 一键安装计划</button><button class="btn ghost" data-action="xi-col-apply-order" data-col="${escAttr(col.id)}" data-game="${escAttr(col.gameId || '')}">${ic('shield', 13)} 写入加载顺序</button>` : ''}<span class="grow"></span><button class="btn ghost" data-action="close-modal">关闭</button></div>`, { xwide: true });
  const sel = $('#colSelect'); if (sel) sel.addEventListener('change', () => { state.cols.activeId = sel.value; renderCollectionsModal(); });
}
async function openCollectionInstallPlan(colId, gameId) {
  if (!colId) return;
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · INSTALL PLAN</div><h3 class="modal-title">集合安装计划</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="xi-mods-panel"><span class="spinner"></span> 正在检查前置依赖、可下载链接与加载顺序…</div></div>`, { xwide: true });
  try {
    const r = await api('/api/v2/collections', { method: 'POST', body: { action: 'install-plan', collectionId: colId, gameId: gameId || '' } });
    state.colPlan = { colId, gameId: gameId || r.gameId || '', data: r };
    renderCollectionInstallPlan();
  } catch (e) { openModal(`<div class="modal-head"><div><h3 class="modal-title">安装计划生成失败</h3><p class="modal-sub">${esc(e.message)}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-foot"><button class="btn primary" data-action="close-modal">关闭</button></div>`, { xwide: true }); }
}
function renderCollectionInstallPlan() {
  const P = state.colPlan; const r = P.data || {}; const items = r.items || []; const sum = r.summary || {}; const missing = r.missing || [];
  const stLabel = { 'ready-download': '可直下', 'manual-page': '需来源页', missing: '缺失' };
  const rows = items.map(it => `<div class="xi-row"><span class="pill ${it.status === 'ready-download' ? 'ok' : it.status === 'missing' ? 'err' : 'warn'}">${it.order}</span><div class="grow"><b>${esc(it.title || it.catalogId || 'Mod')}</b><small class="faint" style="display:block">${esc(REC_SITE_NAMES[it.source] || it.source || 'Mod')}${it.version ? ' · v' + esc(it.version) : ''} · ${esc(stLabel[it.status] || it.status || '')}${it.autoAdded ? ' · 自动补入前置' : ''}${it.dependencies && it.dependencies.length ? ' · 前置 ' + it.dependencies.map(d => esc(d.title || d.id || d)).join(' / ') : ''}${it.note ? ' · ' + esc(it.note) : ''}</small>${it.missingDeps && it.missingDeps.length ? `<div class="rp-note" style="color:#f0a93b;margin-top:4px">缺失前置：${it.missingDeps.map(d => esc(d.title || d.name || d)).join('、')}，请先补齐再安装。</div>` : ''}</div><span class="pill ${it.status === 'ready-download' ? 'ok' : it.status === 'missing' ? 'err' : 'warn'}">${esc(stLabel[it.status] || it.status || '')}</span>${it.url ? `<button class="btn small ghost" data-action="open-link" data-url="${escAttr(it.url)}" data-game="${escAttr(P.gameId || '')}">${ic('globe', 12)} 来源页</button>` : ''}${it.status === 'ready-download' && it.directDownload ? `<button class="btn small soft" data-action="xi-col-plan-dl" data-idx="${items.indexOf(it)}">${ic('download', 12)} 下载</button>` : ''}</div>`).join('');
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · INSTALL PLAN</div><h3 class="modal-title">集合安装计划 · ${esc(r.name || '集合')}</h3><p class="modal-sub">按集合顺序执行；缺失前置会在对应步骤提示，完成后进入导入确认。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body">
      <div class="xi-sd-stats" style="padding:0 0 10px;grid-template-columns:repeat(4,1fr)"><div><b>${sum.total || items.length || 0}</b><span>步骤总数</span></div><div><b>${sum.ready || 0}</b><span>可直下</span></div><div><b>${sum.manual || 0}</b><span>需来源页</span></div><div><b>${sum.absent || 0}</b><span>缺失</span></div></div>
      ${(r.loaderHints || []).length ? `<div class="rp-note" style="margin-bottom:10px">${(r.loaderHints || []).map(esc).join('<br>')}</div>` : ''}
      ${missing.length ? `<div class="rp-note" style="border-color:rgba(240,169,59,.4);color:#f0c77a;margin-bottom:10px">检测到缺失前置：${missing.map(m => esc(m.title || m.name || m.id || m)).join('、')}。已尽力从目录自动补入；仍缺失的条目需要你手动从来源页补齐。</div>` : ''}
      ${items.length ? `<div class="xi-mods-panel">${rows}</div>` : '<div class="empty" style="margin:10px 0"><b>集合里没有可安装的 Mod</b>先把 Mod 加入集合并调整顺序。</div>'}
      <div class="rp-note">导入前会确认文件计划并备份。</div>
    </div>
    <div class="modal-foot"><button class="btn ghost" data-action="xi-col-back" data-col="${escAttr(P.colId || '')}">返回集合</button><span class="grow"></span><button class="btn ghost" data-action="close-modal">关闭</button><button class="btn primary" data-action="xi-col-queue-all" data-col="${escAttr(P.colId || '')}" ${items.some(x => x.status === 'ready-download' && x.directDownload) ? '' : 'disabled'}>${ic('download', 14)} 按顺序排队下载全部可直下项 (${items.filter(x => x.status === 'ready-download' && x.directDownload).length})</button></div>`, { xwide: true });
}
async function xiColPlanDownloadIdx(idx) {
  const P = state.colPlan; if (!P) return; const r = P.data || {}; const items = r.items || []; const it = items[idx]; if (!it) return null;
  if (!it.directDownload || !it.url) { toast('该步骤没有直链，请打开来源页获取', 'warn'); return null; }
  // 后端 plan 中 status='ready-download' 时 url 即直链；也兼容显式 directDownload
  const dlUrl = (it.directDownload && it.directDownload !== 'True') ? it.directDownload : it.url;
  try {
    const t = await api('/api/v2/downloads/start', { method: 'POST', body: { url: dlUrl, name: it.title || 'mod', gameId: P.gameId || r.gameId || '', catalogId: it.catalogId || '', source: it.source || '', mirrors: it.mirrors || [], sha256: it.sha256 || '' } });
    if (t.task && t.task.id) { state.autoImportQueue = state.autoImportQueue || []; if (!state.autoImportQueue.some(x => x.taskId === t.task.id)) state.autoImportQueue.push({ taskId: t.task.id, gameId: P.gameId || r.gameId || '', catalogId: it.catalogId || '', source: it.source || '' }); startDlPolling(); }
    return t.task || { ok: true };
  } catch (e) { toast('加入下载队列失败：' + e.message, 'err'); return null; }
}
async function xiColQueueAll(colId) {
  const P = state.colPlan; if (!P) return; const items = (P.data && P.data.items) || [];
  const ready = items.filter(x => x.status === 'ready-download' && x.directDownload);
  if (!ready.length) { toast('没有可直接下载的步骤；请逐个打开来源页', 'warn'); return; }
  let ok = 0, skipped = 0;
  for (const it of ready) {
    const idx = items.indexOf(it);
    if (!P.gameId && (P.data && P.data.gameId)) P.gameId = P.data.gameId;
    const t = await xiColPlanDownloadIdx(idx);
    if (t && t.id) ok++; else if (t && t.ok) ok++; else skipped++;
    await new Promise(r => setTimeout(r, 120));
  }
  try { await fetchDownloads(true); } catch {}
  toast(`已按集合顺序排队 ${ok} 个下载${skipped ? '，' + skipped + ' 个跳过' : ''}；完成后会自动弹出导入确认`, 'ok');
}
async function xiColApplyOrder(colId, gameId) {
  if (!colId) return;
  try {
    const r = await api('/api/v2/collections', { method: 'POST', body: { action: 'apply-order', collectionId: colId, gameId: gameId || '' } });
    const lines = [];
    lines.push(r.applied ? '已写入加载顺序清单' : '未写入');
    if (r.orderFile) lines.push('清单：' + r.orderFile);
    if (r.pluginsFile && r.pluginsWritten) lines.push(`Bethesda plugins.txt 已改写 ${r.pluginsWritten} 项（原文件已备份${r.backups && r.backups.length ? '：' + r.backups[r.backups.length - 1] : ''}）`);
    if (r.matchedCount != null) lines.push(`匹配目录条目 ${r.matchedCount} 个${(r.unmatched || []).length ? '，未匹配 ' + r.unmatched.length + ' 个' : ''}`);
    if (r.note) lines.push(r.note);
    toast(lines.join(' · ').slice(0, 260), r.applied ? 'ok' : 'warn');
  } catch (e) { toast('写入加载顺序失败：' + e.message, 'err'); }
}
async function colAction(body) { try { const r = await api('/api/v2/collections', { method: 'POST', body }); const lr = await api('/api/v2/collections'); state.cols = { list: lr.collections || [], activeId: (body.id || (r.collection && r.collection.id) || (state.cols && state.cols.activeId) || '') }; renderCollectionsModal(); return r; } catch (e) { toast(e.message, 'err'); return null; } }
async function addCurrentModToCollection() {
  const res = state.rec.detail; const it = res && res.item; if (!it) return;
  try {
    let lr = await api('/api/v2/collections'); let col = (lr.collections || [])[0];
    if (!col) { const c = await api('/api/v2/collections', { method: 'POST', body: { action: 'create', name: '我的 Mod 集合', gameId: res.gameId || it.gameId || '' } }); col = c.collection; }
    await api('/api/v2/collections', { method: 'POST', body: { action: 'add-item', collectionId: col.id, item: { id: it.id, title: it.title || it.name, gameId: res.gameId || it.gameId || '', source: it.source || '', cover: it.coverFull || it.cover || '', enabled: true } } });
    toast(`已加入集合「${col.name}」`, 'ok');
  } catch (e) { toast('加入集合失败：' + e.message, 'err'); }
}
/* --- 下载完成后转导入 --- */
function startImportFromLocalPaths(gameId, paths, meta) {
  if (!gameId || !paths || !paths.length) return;
  resetImportBox({ open: true, busy: true, gameId, paths: paths.slice(), fileNames: paths.map(p => String(p).split(/[\\/]/).pop()), busyText: '正在读取下载文件并识别 Mod…', busyPct: 45, catalogId: meta && meta.catalogId || '', source: meta && meta.source || 'download', files: [] });
  renderImportModal();
  (async () => {
    const B = state.importBox;
    try {
      const r = await api('/api/v2/import/analyze', { method: 'POST', body: { gameId, paths: B.paths, mode: B.mode || 'folder', password: '', catalogId: B.catalogId, source: B.source } });
      B.engine = r.engine; B.inspect = r.inspection; B.busy = false; B.busyPct = 100; B.error = ''; renderImportModal();
    } catch (e) { B.busy = false; B.error = e.message || String(e); B.errorCode = e.code || ''; renderImportModal(); }
  })();
}
/* --- 手柄改键 --- */
const XI_GP_ACTIONS = [['confirm', '确认 A / ×', 0], ['back', '返回 B / ○', 1], ['fav', '收藏 X / □', 2], ['search', '搜索 Y / △', 3], ['prev', '上一栏目 LB', 4], ['next', '下一栏目 RB', 5], ['up', '方向键上', 12], ['down', '方向键下', 13], ['left', '方向键左', 14], ['right', '方向键右', 15]];
function xiGpMap() { try { const m = JSON.parse(localStorage.getItem('xi_gp_map') || '{}'); return m && typeof m === 'object' ? m : {}; } catch { return {}; } }
function xiGpBtn(action) { const m = xiGpMap(); return m[action] != null ? Number(m[action]) : (Number(state.gpMapDefault ? state.gpMapDefault[action] : NaN)); }
function xiGpDefault(action) { const d = XI_GP_ACTIONS.find(x => x[0] === action); return d ? d[2] : 0; }
function xiGpBind(action) { return xiGpMap()[action] != null ? Number(xiGpMap()[action]) : xiGpDefault(action); }
function xiGpTouchSettings() {
  const def = { tap: 'confirm', left: 'back', right: 'nextNav', up: 'palette', down: 'cursor' };
  try { const s = JSON.parse(localStorage.getItem('xi_gp_touch') || '{}'); return Object.assign({}, def, s && typeof s === 'object' ? s : {}); } catch { return def; }
}
function xiGpTouchLabel(k) { return ({ confirm: '确认 / 点击', back: '返回', nextNav: '切换下一个栏目', prevNav: '切换上一个栏目', palette: '打开命令面板', cursor: '开关虚拟鼠标指针' })[k] || k; }
function xiGpMappingObject() { return { app: 'XI MOD', kind: 'gamepad-mapping', version: 1, exportedAt: new Date().toISOString(), buttons: xiGpMap(), touch: xiGpTouchSettings(), virtualCursor: !!state.gp.virtualCursor }; }
function xiGpExportMapping() {
  const obj = xiGpMappingObject(); const text = JSON.stringify(obj, null, 2);
  try { const blob = new Blob([text], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'xi-mod-gamepad-mapping.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); toast('已导出手柄映射与触控板手势配置（JSON）', 'ok'); } catch (e) { toast('导出失败：' + e.message, 'err'); }
}
async function xiGpImportMapping(file) {
  try {
    const txt = await file.text(); const obj = JSON.parse(txt);
    const btns = obj && obj.buttons && typeof obj.buttons === 'object' ? obj.buttons : {};
    const clean = {}; for (const k of Object.keys(btns)) { const n = Number(btns[k]); if (Number.isFinite(n) && n >= 0 && n < 32) clean[k] = Math.round(n); }
    localStorage.setItem('xi_gp_map', JSON.stringify(clean));
    if (obj && obj.touch && typeof obj.touch === 'object') localStorage.setItem('xi_gp_touch', JSON.stringify(obj.touch));
    if (obj && typeof obj.virtualCursor === 'boolean') { xiToggleVirtualCursor(obj.virtualCursor, true); }
    openGpRemapModal(); toast(`已导入手柄映射配置：${Object.keys(clean).length} 项改键 + 触控板手势`, 'ok');
  } catch (e) { toast('导入手柄映射失败：' + e.message, 'err'); }
}
function xiToggleVirtualCursor(force, silent) {
  const G = state.gp; const next = force === true || force === false ? force : !G.virtualCursor;
  G.virtualCursor = next;
  if (!G.cursorX || !G.cursorY) { G.cursorX = innerWidth / 2; G.cursorY = innerHeight / 2; }
  try { localStorage.setItem('xi_gp_cursor', next ? '1' : '0'); } catch {}
  const el = $('#xiGpCursor'); if (el) { el.classList.toggle('on', next); el.style.left = G.cursorX + 'px'; el.style.top = G.cursorY + 'px'; }
  if (!silent) gpToast(next ? '虚拟鼠标指针已开启：右摇杆移动指针，A/× 点击，B/○ 关闭' : '虚拟鼠标指针已关闭');
  const st = $('#gpCursorStatus'); if (st) st.textContent = next ? '已开启' : '未开启';
}
function xiGpRunTouchGesture(gesture) {
  const map = xiGpTouchSettings(); const act = map[gesture] || (gesture === 'tap' ? 'confirm' : '');
  if (!act) return; const G = state.gp;
  if (gesture === 'tap' && G.virtualCursor) { gpVirtualClick(); return; }
  if (act === 'confirm') { if (G.virtualCursor) gpVirtualClick(); else gpActivate(G.focusEl || gpFocusables()[0]); }
  else if (act === 'back') { if (state.paletteOpen) closePalette(); else if (!$('#modalRoot').classList.contains('hidden')) closeModal(); else if (state.nav !== 'library') navigate('#/library'); else gpClearFocus(); }
  else if (act === 'nextNav') gpSwitchNav(1);
  else if (act === 'prevNav') gpSwitchNav(-1);
  else if (act === 'palette') { if (state.paletteOpen) closePalette(); else openPalette(); }
  else if (act === 'cursor') xiToggleVirtualCursor();
  gpToast('触控板手势 · ' + xiGpTouchLabel(act));
}
function gpVirtualClick() {
  const G = state.gp; const x = G.cursorX, y = G.cursorY;
  const raw = document.elementFromPoint(x, y); if (!raw) { gpToast('指针位置没有可点击控件'); return; }
  const target = raw.closest('button, a[href], input, select, textarea, .game-card, .rec-card, [role="button"], [data-action]');
  if (!target || target.closest('.xi-gp-cursor')) { gpToast('指针下不是可交互控件'); return; }
  gpSetFocus(target, false); gpActivate(target);
}
function xiDrawGpCursor() {
  const G = state.gp; const el = $('#xiGpCursor'); if (!el) return;
  if (!G.virtualCursor) { el.classList.remove('on'); return; }
  G.cursorX = Math.max(0, Math.min(innerWidth, G.cursorX)); G.cursorY = Math.max(0, Math.min(innerHeight, G.cursorY));
  el.classList.add('on'); el.style.left = G.cursorX + 'px'; el.style.top = G.cursorY + 'px';
  const raw = document.elementFromPoint(G.cursorX, G.cursorY);
  const target = raw && raw.closest('button, a[href], input, select, textarea, .game-card, .rec-card, [role="button"], [data-action]');
  if (G.hoverEl && G.hoverEl !== target) G.hoverEl.classList.remove('gp-hover');
  G.hoverEl = target || null; if (target && !target.classList.contains('gp-focus')) target.classList.add('gp-hover');
}
function openGpRemapModal() {
  const m = xiGpMap(); const touch = xiGpTouchSettings();
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · GAMEPAD</div><h3 class="modal-title">手柄改键与增强</h3><p class="modal-sub">点「改键」后按下目标按键完成绑定；支持虚拟指针、组合键与配置导入导出。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body"><div class="xi-gp-keys">${XI_GP_ACTIONS.map(([k, l, def]) => `<label><span>${esc(l)}</span><span class="pill ${state.gp.capture === k ? 'accent' : ''}" id="gpKey_${k}">${state.gp.capture === k ? '请按下按键…' : '手柄键 #' + xiGpBind(k)}</span><button class="btn small ghost" data-action="xi-gp-capture" data-key="${k}" type="button">改键</button></label>`).join('')}</div>
      <div class="md-block" style="margin-top:14px"><div class="md-block-head"><b>虚拟鼠标指针</b><span class="pill ${state.gp.virtualCursor ? 'ok' : ''}" id="gpCursorStatus">${state.gp.virtualCursor ? '已开启' : '未开启'}</span></div>
        <p class="modal-sub" style="margin:6px 0 8px">开启后右摇杆直接移动屏幕上的虚拟指针，指针经过可点击控件会高亮；A / × 点击指针下的控件，B / ○ 按原逻辑返回。适合触屏模拟与复杂弹窗精确点选。</p>
        <button class="btn small ${state.gp.virtualCursor ? 'soft' : 'primary'}" data-action="xi-gp-toggle-cursor" type="button">${ic('play', 13)} ${state.gp.virtualCursor ? '关闭虚拟鼠标指针' : '开启虚拟鼠标指针'}</button>
      </div>
      <div class="md-block" style="margin-top:12px"><div class="md-block-head"><b>组合键</b><span class="faint">同时按住才触发，避免与单键冲突</span></div>
        <div class="xi-gp-combo-note">LB + RB：打开 / 关闭命令面板（搜索与快捷跳转）<br>LT + RT：开关虚拟鼠标指针<br>L3 + R3（双摇杆按下）：直接回到游戏库</div>
      </div>
      <div class="md-block" style="margin-top:12px"><div class="md-block-head"><b>DS5 / DualSense 触控板手势</b><span class="pill ${navigator.getGamepads && state.gp.connected ? 'ok' : ''}">${state.gp.connected ? '手柄已连接' : '等待手柄'}</span></div>
        <div class="kv-list md-kv"><div class="kv"><b>轻点</b><span>${esc(xiGpTouchLabel(touch.tap))}</span></div><div class="kv"><b>左滑</b><span>${esc(xiGpTouchLabel(touch.left))}</span></div><div class="kv"><b>右滑</b><span>${esc(xiGpTouchLabel(touch.right))}</span></div><div class="kv"><b>上滑</b><span>${esc(xiGpTouchLabel(touch.up))}</span></div><div class="kv"><b>下滑</b><span>${esc(xiGpTouchLabel(touch.down))}</span></div></div>
        <div class="rp-note">DS5 触控板手势取决于浏览器是否暴露触控点。</div>
      </div>
      <div class="rp-note" style="margin-top:10px">捕获时请保持手柄连接；误绑定可点「恢复默认」。</div>
    </div><div class="modal-foot"><button class="btn ghost" data-action="xi-gp-reset">恢复默认</button><button class="btn ghost" data-action="xi-gp-export">${ic('download', 13)} 导出映射配置</button><label class="btn ghost xi-offline-upload">${ic('download', 13)} 导入配置<input type="file" accept=".json,application/json" data-action="xi-gp-import" hidden></label><span class="grow"></span><button class="btn primary" data-action="close-modal">完成</button></div>`, { wide: true });
}
function recToWeb() {
  const R = state.rec; state.discover.q = R.q || ''; state.discover.game = R.game || ''; state.discover.data = null;
  R.tab = 'web';
  if (state.nav === 'discover') { const v = $('#view'); if (v) v.innerHTML = renderDiscoverHTML(); loadDiscover(); }
}
function webAvailableSites() {
  const list = [['nexus', 'Nexus Mods'], ['thunderstore', 'Thunderstore'], ['modrinth', 'Modrinth'], ['3dm', '3DM MOD站'], ['gta6mod', 'GTA6MOD 中文社区']];
  if (boot.settings && boot.settings.hasCurseKey) list.push(['curse', 'CurseForge']);
  return list;
}
function modCommunities() { return Array.isArray(boot.modCommunities) ? boot.modCommunities : []; }
function activeCommunityKeyword() {
  if (state.rec && state.rec.tab === 'web') return String(($('#discQ') && $('#discQ').value) || (state.discover && state.discover.q) || '').trim();
  return String(($('#recQ') && $('#recQ').value) || (state.rec && state.rec.q) || (state.discover && state.discover.q) || '').trim();
}
function communitySearchUrl(c) {
  const D = state.discover || {};
  const raw = activeCommunityKeyword();
  const tr = D.data && D.data.searchTranslation;
  const trq = (tr && tr.changed && tr.translated) ? String(tr.translated) : '';
  const q = c.lang === 'en' ? (trq || raw) : (raw || trq);
  let url = String(c.search || c.url || '');
  if (/\{q\}/i.test(url)) { if (!q) return c.url || url.split('?')[0]; url = url.replace(/\{q\}/gi, encodeURIComponent(q)); }
  return url;
}
async function openCommunity(id) {
  const c = modCommunities().find(x => x.id === id); if (!c) { toast('这个社区条目不存在', 'warn'); return; }
  if (c.integrated) {
    const avail = webAvailableSites().map(([k]) => k);
    const site = c.id === 'gta6mod' ? 'gta6mod' : (avail.includes(c.id) ? c.id : '');
    if (site) {
      const curQ = activeCommunityKeyword();
      closeModal(true);
      state.discover.q = curQ;
      state.discover.sites = [site]; state.discover.data = null;
      state.rec.tab = 'web';
      if (state.nav === 'discover') {
        const v = $('#view'); if (v) { v.innerHTML = renderDiscoverHTML(); v.scrollTop = 0; }
        loadDiscover();
      } else { state.nav = 'discover'; render(); }
      return;
    }
  }
  const url = communitySearchUrl(c);
  if (!url) { toast('这个站点暂未配置搜索地址', 'warn'); return; }
  const kw = activeCommunityKeyword();
  try { await api('/api/open-url', { method: 'POST', body: { url } }); closeModal(true); toast('已打开 ' + c.name + (/\{q\}/i.test(String(c.search || '')) && kw ? ' · 搜索：' + kw : ''), 'ok'); }
  catch (e) { toast('打开失败：' + e.message, 'err'); }
}
function openCommunitiesModal() {
  const list = modCommunities(); if (!list.length) { toast('社区目录还没加载好，请稍后再试', 'warn'); return; }
  const groups = [['zh', '中文社区'], ['ru', '俄语 / 独联体社区'], ['global', '全球 / 英文社区'], ['jp', '日系 / 其他']];
  const q = activeCommunityKeyword();
  const body = groups.map(([g, label]) => {
    const arr = list.filter(x => (x.region || 'global') === g);
    if (!arr.length) return '';
    return `<div class="gc-group"><span class="gc-group-label">${esc(label)} <i>${arr.length}</i></span><div class="gc-chips">${arr.map(c => `<button class="gc-chip ${c.integrated ? 'integrated' : ''}" data-action="community-open" data-id="${escAttr(c.id)}" title="${escAttr((c.desc || '') + ' · ' + (c.integrated ? '已接入 XI MOD 实时搜索' : (c.search && /\{q\}/.test(c.search) ? '点击用当前关键词打开站内搜索' : '点击打开站点')) )}">${c.integrated ? '⚡ ' : ''}${esc(c.name)}</button>`).join('')}</div></div>`;
  }).join('');
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">GLOBAL MOD COMMUNITIES</div><h3 class="modal-title">全球 Mod 社区 <span class="pill accent">${list.length} 个</span></h3><p class="modal-sub">中文 / 俄语 / 英文 / 日系 · ⚡ 已接入 XI MOD 可直接站内搜 · 其余点一下用当前关键词打开站点搜索。${q ? `当前关键词：<b>${esc(q)}</b>` : '先在搜索框输入关键词，再点社区即可直接搜。'}</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body gc-modal-body">${body}</div>
    <div class="modal-foot"><button class="btn ghost" data-action="close-modal">关闭</button></div>`, { xwide: true });
}
function renderWebBodyHTML() {
  const D = state.discover; const R = state.rec;
  const sites = webAvailableSites();
  const allowed = sites.map(([k]) => k);
  const chosen = D.sites.filter(k => allowed.includes(k));
  if (!chosen.length) chosen.push(...allowed);
  D.sites = chosen;
  const gameOpts = `<option value="">全部游戏</option>` + boot.games.map(g => `<option value="${escAttr(g.id)}" ${D.game === g.id ? 'selected' : ''}>${esc(g.short || g.name)}</option>`).join('');
  const transLabel = D.transBusy ? `翻译中 ${D.transDone}/${D.transTotal || '…'}` : (R.autoTrans ? '自动翻译：开' : '翻译外文');
  const customSources = parseCustomSources();
  return `<div class="web-search-wrap">
    <div class="discover-bar">
      <div class="search-main">${ic('search', 17)}<input id="discQ" class="input" placeholder="输入中文或任意语言关键词，自动翻译成英文搜索（如 鲨鱼 → shark）…" value="${escAttr(D.q)}" autocomplete="off"></div>
      <button type="button" class="search-clear-btn search-clear-outside" data-action="clear-search" data-target="discQ" aria-label="清空搜索" title="清空搜索">${ic('x', 16)}</button>
      <select id="discGame" class="input" aria-label="选择游戏">${gameOpts}</select>
      <button class="btn primary lg" data-action="discover-search">搜索</button>
    </div>
    <div class="web-tools-row">
      <div class="source-chips" id="discSites">${sites.map(([k, n]) => `<button class="chip ${D.sites.includes(k) ? 'on' : ''}" data-action="source-toggle" data-site="${k}">${n}</button>`).join('')}${customSources.map(s => `<button class="chip custom-src-chip" data-action="custom-source-open" data-id="${escAttr(s.id)}" title="${escAttr('自定义来源：' + s.url + (/\{q\}|%s/i.test(s.url) ? ' · 使用搜索框关键词' : ''))}">${ic('globe', 12)} ${esc(s.name)}</button>`).join('')}<button class="chip custom-src-manage" data-action="custom-sources">${ic('plus', 12)} 添加来源</button><button class="chip gc-trigger-chip" data-action="open-communities" title="全球 Mod 社区直达（中文 / 俄语 / 英文 / 日系）">${ic('globe', 12)} 全球社区 ${modCommunities().length || ''}</button></div>
      <button id="recAutoTransBtn" class="chip rec-toggle ${R.autoTrans ? 'on' : ''}" data-action="rec-auto-trans" title="自动把外文标题和简介翻译为当前界面语言；再点一次可看原文">${ic('globe', 12)} ${transLabel}</button>
    </div>
    <div id="discStatus">${renderDiscoverStatusHTML()}</div>
    <div id="discResults">${renderDiscoverResultsHTML()}</div>
  </div>`;
}
function renderDiscoverStatusHTML() {
  const D = state.discover; const defs = webAvailableSites();
  if (!D.data) return `<div class="web-tip-line">${ic('info', 13)} 点一下「搜索」就会同时查询已勾选的站点；带「下载这个 Mod」的结果可直接加入下载，其他结果点「打开原网页」即可。</div>`;
  const srcs = D.data.sources || [];
  const active = defs.filter(([k]) => D.sites.includes(k));
  const items = active.map(([k, n]) => {
    const s = srcs.find(x => x.site === k) || { ok: false, error: '未连接' };
    const ok = !!s.ok;
    const label = ok ? `${s.count} 条` : (s.requiresKey ? '需 Key' : '未连接');
    const tip = ok ? (s.note || '在线') : (s.requiresKey ? '需要到「来源与账号」填写 API Key' : (s.error || '暂时无法连接'));
    return `<span class="web-src-state ${ok ? 'ok' : 'warn'}" title="${escAttr(tip)}"><i></i>${esc(n)} ${esc(label)}</span>`;
  });
  return `<div class="web-status-strip">${items.join('')}<span class="web-status-help">暂不可用或需要 Key 的站点已收起</span></div>`;
}
function discoverResultMetaInnerHTML() {
  const D = state.discover; const items = (D.data && D.data.items) || [];
  if (!items.length) return '';
  let tail = '数据来自各站点实时接口';
  const Dtr = D.data && D.data.searchTranslation;
  const trChip = (Dtr && Dtr.changed && Dtr.translated && String(Dtr.original).toLowerCase() !== String(Dtr.translated).toLowerCase()) ? `<span class="disc-active-chip ai-search-chip trans-search-chip" title="自动把关键词翻译成英文后再搜索各站点">${ic('globe', 12)} 关键词已翻译：${esc(Dtr.original)} → ${esc(Dtr.translated)}（${esc(Dtr.source === 'online' ? '在线翻译' : Dtr.source === 'local+online' ? '词典+在线' : '本地词典')}）</span> ` : '';
  if (state.rec.autoTrans) {
    const MT = recTransTarget();
    const n = items.reduce((acc, it) => { const raw = recItemRaw(it); for (const t of [raw.title, raw.summary]) { if (recNeedsTrans(t, MT.code) && recTransGet(t, MT.code)) acc++; } return acc; }, 0);
    if (n) tail += ` · 已自动译为${MT.code === 'zh-CN' ? '中文' : MT.native} ${n} 处（机器翻译）`;
  } else tail += ' · 已关闭自动翻译，显示原文';
  return `<span>${trChip}共 ${items.length} 条结果 · ${D.game ? '游戏：' + esc((gameById(D.game) || {}).short || D.game) : '全部游戏'}</span><span>${esc(tail)}</span>`;
}
function renderDiscoverResultMetaHTML() {
  return `<div class="disc-result-meta" id="discResultMeta">${discoverResultMetaInnerHTML()}</div>`;
}
function renderDiscoverResultsHTML() {
  const D = state.discover;
  if (D.loading) return `<div class="mod-grid">${Array.from({ length: 8 }).map(() => `<div class="skeleton-card"></div>`).join('')}</div>`;
  if (D.error) return `<div class="empty"><b>搜索失败</b>${esc(D.error)}</div>`;
  if (!D.data) return '';
  const items = D.data.items || [];
  if (!items.length) return `<div class="empty"><b>没有找到匹配的 Mod</b>换个英文关键词试试，或者把游戏改成「全部游戏」。</div>`;
  return `${renderDiscoverResultMetaHTML()}<div class="mod-grid">${items.map((it, i) => modCardHTML(it, i)).join('')}</div>`;
}
function modCardHTML(it, idx) {
  const siteNames = { nexus: 'Nexus Mods', moddb: 'ModDB', curse: 'CurseForge', thunderstore: 'Thunderstore', gta6mod: 'GTA6MOD 中文社区', '3dm': '3DM MOD站', modrinth: 'Modrinth' };
  const suggested = safeDownloadName(it);
  const V = recItemView(it);
  const translated = V.titleTranslated || V.summaryTranslated;
  const badges = [];
  if (it.badge) badges.push(`<span class="pill">${esc(it.badge)}</span>`);
  if (it.version) badges.push(`<span class="pill">v${esc(it.version)}</span>`);
  return `<article class="mod-card web-mod-card" data-idx="${idx == null ? '' : idx}">
    <div class="mod-top"><span class="site-badge ${esc(it.site)}">${esc(siteNames[it.site] || it.siteName || it.site)}</span>${badges.join('')}${translated ? '<span class="atlas-trans-tag" title="标题或简介已由机器翻译为当前界面语言">机翻</span>' : ''}</div>
    <h4 class="mod-name" title="${escAttr(translated ? V.rawTitle : V.title)}">${esc(V.title)}</h4>
    <p class="mod-summary">${esc(V.summary)}</p>
    <div class="mod-meta">${it.author ? `<span>by ${esc(it.author)}</span>` : ''}${Number(it.downloads) > 0 ? `<span>${fmtNum(it.downloads)} 下载</span>` : ''}${it.gameName ? `<span>${esc(it.gameName)}</span>` : '<span>全站</span>'}</div>
    <div class="mod-actions">
      ${it.url ? `<button class="btn small" data-action="open-url" data-url="${escAttr(it.url)}">${ic('external', 13)} 打开原网页</button>` : ''}
      ${it.downloadUrl ? `<button class="btn small primary" data-action="mod-download" data-url="${escAttr(it.downloadUrl)}" data-name="${escAttr(suggested)}" data-game="${escAttr(it.gameId || '')}">${ic('download', 13)} 下载这个 Mod</button>` : `<span class="pill accent" style="align-self:center">${esc(it.badge || '需在原网页下载')}</span>`}
    </div>
  </article>`;
}
function safeDownloadName(it) {
  const raw = `${it.author || it.owner || ''}-${it.name || 'mod'}${it.version ? '-' + it.version : ''}`.replace(/[^a-zA-Z0-9._\-\u4e00-\u9fa5]+/g, '_');
  return (raw || 'mod-download') + (/\.[a-z0-9]{2,4}$/i.test(raw) ? '' : '.zip');
}
async function loadDiscover() {
  const D = state.discover;
  if (D.loading) { D.pending = true; return; }
  const allowed = webAvailableSites().map(([k]) => k);
  D.sites = D.sites.filter(k => allowed.includes(k));
  if (!D.sites.length) D.sites = allowed.slice();
  D.seq = (D.seq || 0) + 1;
  D.transBusy = false; D.transDone = 0; D.transTotal = 0; D.transErr = '';
  D.loading = true; D.error = '';
  if (state.nav === 'discover') { const r = $('#discResults'); if (r) r.innerHTML = renderDiscoverResultsHTML(); }
  try {
    const qs = new URLSearchParams({ q: D.q || '', game: D.game || '', sites: D.sites.join(',') });
    D.data = await api('/api/v2/discover?' + qs.toString());
  } catch (e) { D.error = e.message; }
  D.loading = false;
  if (D.pending) { D.pending = false; return loadDiscover(); }
  if (state.nav === 'discover') {
    const s = $('#discStatus'), r = $('#discResults');
    if (s) s.innerHTML = renderDiscoverStatusHTML();
    if (r) r.innerHTML = renderDiscoverResultsHTML();
    discoverTransPaint();
    if (state.rec.autoTrans && D.data && (D.data.items || []).length) scheduleDiscoverTranslate(120);
  }
}
function collectDiscoverInputs() {
  const q = $('#discQ'), game = $('#discGame');
  if (q) state.discover.q = q.value.trim();
  if (game) state.discover.game = game.value;
}

/* ============================== 下载中心 ============================== */
function renderDownloadsHTML() {
  const conns = boot.settings.connections || 8;
  const tasks = state.downloads || [];
  return `<div class="page dl-page">
    <div class="page-head">
      <div><div class="eyebrow">DOWNLOAD CENTER</div><h1 class="page-title">下载 <em>Mod</em></h1><p class="page-sub">支持 http / https 直链下载 Mod；BT 种子、磁力链接、FTP 请使用「下载器」。</p></div>
      <div class="head-actions"><button class="btn soft" data-action="dl-open-motrix">${ic('download', 15)} BT / 磁力 / FTP 下载器</button></div>
    </div>
    <div class="dl-simple-card">
      <div>
        <label class="field-label dl-step-label" for="dlUrl"><span class="dl-step-num">1</span> 粘贴 Mod 下载链接</label>
        <div class="dl-url-row">
          <input id="dlUrl" class="input" placeholder="https:// 开头的下载链接，例如 https://…/mod.zip" spellcheck="false" autocomplete="off">
          <button class="btn ghost" data-action="dl-paste" title="从剪贴板读取链接">粘贴</button>
        </div>
      </div>
      <div>
        <label class="field-label dl-step-label" for="dlGame"><span class="dl-step-num">2</span> 保存到哪个游戏（可选）</label>
        <select id="dlGame" class="input"><option value="">先不指定</option>${boot.games.map(g => `<option value="${escAttr(g.id)}">${esc(g.short || g.name)}</option>`).join('')}</select>
      </div>
      <button class="btn primary lg dl-start-btn" data-action="dl-start">${ic('download', 17)} 开始下载</button>
      <details class="dl-advanced">
        <summary>高级选项（一般不用改）</summary>
        <div class="dl-adv-grid">
          <div><label class="field-label">保存名称（可选）</label><input id="dlName" class="input" placeholder="默认自动识别"></div>
          <div><label class="field-label">期望 SHA256（可选）</label><input id="dlSha256" class="input" placeholder="64 位校验码，通常不用填" spellcheck="false"></div>
          <div class="dl-adv-span2"><label class="field-label">备用镜像（可选，每行一个）</label><textarea id="dlMirrors" class="input" rows="2" placeholder="主链接下载失败时使用，每行一个备用链接"></textarea></div>
          <div class="dl-adv-span2"><label class="field-label">同时下载连接数</label><div class="dl-conn-row">${[4, 8, 16].map(n => `<button class="btn small ${conns === n ? 'soft' : 'ghost'}" data-action="dl-conn" data-n="${n}">${n} 连接</button>`).join('')}<span class="faint">默认 8 连接即可。</span></div></div>
        </div>
      </details>
    </div>
    <div class="dl-stat-bar" id="dlStatsWrap" style="display:${tasks.length ? 'flex' : 'none'}"><div class="dl-stats" id="dlStats">${renderDlStatsHTML()}</div></div>
    <div class="dl-tasks-head"><h3>下载任务</h3><span class="faint" id="dlTaskCount">${tasks.length ? `共 ${tasks.length} 个` : ''}</span></div>
    <div class="dl-tasks" id="dlTaskList">${renderDlTasksHTML()}</div>
    <div class="dl-cache-note">下载完成后，点任务右侧的「导入到游戏」即可；也可以点「打开文件」自己处理。保存位置：<code>${esc((boot.cache && boot.cache.downloadsDir) || 'data/downloads')}</code></div>
  </div>`;
}
function dlStats() {
  const tasks = state.downloads || [];
  const active = tasks.filter(t => ['queued', 'connecting', 'downloading', 'paused'].includes(t.status));
  const done = tasks.filter(t => t.status === 'completed').length;
  const speed = tasks.reduce((s, t) => s + (t.status === 'downloading' ? (t.speed || 0) : 0), 0);
  return { active: active.length, done, speed, total: tasks.length };
}
function renderDlStatsHTML() {
  const st = dlStats();
  return `<div class="dl-stat"><b>${fmtSpeed(st.speed)}</b><span>总速度</span></div><div class="dl-stat"><b>${st.active}</b><span>下载中</span></div><div class="dl-stat"><b>${st.done}</b><span>已完成</span></div><div class="dl-stat"><b>${st.total}</b><span>全部任务</span></div>`;
}
function renderDlTasksHTML() {
  const tasks = state.downloads || [];
  if (!tasks.length) return `<div class="dl-guide">
    <b>还没有下载任务</b>
    <p>按上面两步操作即可；也可以从「Mod 推荐」里直接点下载。</p>
    <div class="dl-guide-steps">
      <div class="dl-guide-step"><span class="dl-step-num">1</span><div><strong>复制下载链接</strong><small>http:// 或 https:// 开头的压缩包链接</small></div></div>
      <div class="dl-guide-step"><span class="dl-step-num">2</span><div><strong>粘贴并开始下载</strong><small>粘贴到上面的输入框，点「开始下载」</small></div></div>
      <div class="dl-guide-step"><span class="dl-step-num">3</span><div><strong>完成后导入游戏</strong><small>在任务卡片上点「导入到游戏」</small></div></div>
    </div>
  </div>`;
  return tasks.map(t => {
    const pct = t.total ? Math.min(100, Math.round((t.received / t.total) * 100)) : 0;
    const stLabel = ({ queued: '排队中', connecting: '探测链接', downloading: '下载中', paused: '已暂停', completed: '已完成', error: '出错', cancelled: '已取消' })[t.status] || t.status;
    const barCls = t.status === 'paused' ? 'paused' : t.status === 'completed' ? 'done' : t.status === 'error' ? 'err' : '';
    let actions = '';
    if (['queued', 'connecting', 'downloading'].includes(t.status)) actions = `<button class="btn small" data-action="dl-pause" data-id="${escAttr(t.id)}">${ic('pause', 12)} 暂停</button><button class="btn small ghost" data-action="dl-cancel" data-id="${escAttr(t.id)}">取消</button>`;
    else if (t.status === 'paused' || t.status === 'error' || t.status === 'cancelled') actions = `<button class="btn small soft" data-action="dl-resume" data-id="${escAttr(t.id)}">${ic('restart', 12)} 继续</button><button class="btn small ghost" data-action="dl-remove" data-id="${escAttr(t.id)}">${ic('trash', 12)} 移除</button>`;
    else if (t.status === 'completed') actions = `${t.gameId ? `<button class="btn small primary" data-action="dl-import" data-id="${escAttr(t.id)}">${ic('cube', 12)} 导入到 ${esc(t.gameName || '游戏')}</button>` : ''}<button class="btn small" data-action="dl-open" data-id="${escAttr(t.id)}">${ic('folder', 12)} 打开文件</button><button class="btn small ghost" data-action="dl-remove" data-id="${escAttr(t.id)}">移除</button>`;
    const indeterminate = (t.status === 'connecting' || (t.status === 'downloading' && !t.total)) ? 'indeterminate' : '';
    return `<div class="dl-task">
      <div class="dl-task-top">
        <div class="grow"><div class="dl-task-name">${esc(t.name || '解析文件名中…')} ${t.cacheHit ? '<span class="pill ok">本地缓存秒传</span>' : ''}</div><div class="dl-task-url">${esc(t.url)}</div></div>
        <div class="dl-actions">${actions}</div>
      </div>
      <div class="progress ${indeterminate}"><div class="progress-bar ${barCls}" style="width:${t.status === 'completed' ? 100 : pct}%"></div></div>
      <div class="dl-task-meta">
        <span class="pill ${t.status === 'completed' ? 'ok' : t.status === 'error' ? 'err' : t.status === 'paused' ? 'warn' : ''}">${stLabel}</span>
        <span>${fmtBytes(t.received || 0)}${t.total ? ' / ' + fmtBytes(t.total) : ''}${t.total ? ' · ' + pct + '%' : ''}</span>
        ${t.status === 'downloading' ? `<span>${fmtSpeed(t.speed)}</span><span>${t.connections || 1} 连接</span>${t.retryCount ? `<span class="pill warn">自动续传 ${t.retryCount} 次</span>` : ''}` : ''}${t.status === 'completed' && t.total ? (t.sha256 ? `<span class="pill ${t.verified === false ? 'err' : 'ok'}" title="${escAttr('SHA256: ' + t.sha256 + (t.expectedSha256 ? '\n期望: ' + t.expectedSha256 : ''))}">SHA256 ${esc(String(t.sha256).slice(0, 10))}… ${t.verified === true ? '· 校验一致' : t.verified === false ? '· 校验不一致' : '· 已计算'}</span>` : `<span class="pill ok">大小一致 · ${fmtBytes(t.total)}</span>`) : ''}
        ${t.mirrors && t.mirrors.length ? `<span class="pill" title="${escAttr(t.mirrors.join('\n'))}">备用镜像 ${t.mirrors.length} 个</span>` : ''}
        ${t.source === 'download' && t.catalogId ? '' : ''}
        ${t.verifyNote ? `<span class="faint" style="font-size:11px">${esc(t.verifyNote)}</span>` : ''}
        ${t.gameName ? `<span class="pill">${esc(t.gameName)}</span>` : ''}${t.catalogId ? '<span class="pill accent">来自 Mod 目录</span>' : ''}
        ${t.error ? `<span class="pill err">${esc(t.error)}</span>` : ''}
      </div>
    </div>`;
  }).join('');
}
function updateDownloadsDynamic() {
  if (state.nav !== 'downloads') return;
  const tasks = state.downloads || [];
  const st = $('#dlStats'), list = $('#dlTaskList'), wrap = $('#dlStatsWrap'), cnt = $('#dlTaskCount');
  if (st) st.innerHTML = renderDlStatsHTML();
  if (wrap) wrap.style.display = tasks.length ? 'flex' : 'none';
  if (cnt) cnt.textContent = tasks.length ? `共 ${tasks.length} 个` : '';
  if (list) list.innerHTML = renderDlTasksHTML();
  updateDlBadge();
}
async function fetchDownloads(force) {
  try {
    const r = await api('/api/v2/downloads');
    const sig = JSON.stringify((r.tasks || []).map(t => [t.id, t.status, t.received, t.total, Math.round(t.speed)])).slice(0, 5000) + '|' + (r.tasks || []).length;
    state.downloads = r.tasks || []; boot.downloads = state.downloads;
    if (state.autoImportQueue && state.autoImportQueue.length) {
      const modalOpen = !$('#modalRoot').classList.contains('hidden'); const importOpen = !!(state.importBox && state.importBox.open);
      const doneIdx = state.autoImportQueue.findIndex(q => { const t = state.downloads.find(x => x.id === q.taskId); return t && t.status === 'completed' && t.filePath; });
      const failed = state.autoImportQueue.filter(q => { const t = state.downloads.find(x => x.id === q.taskId); return t && ['error', 'cancelled'].includes(t.status); });
      if (failed.length) { state.autoImportQueue = state.autoImportQueue.filter(q => !failed.includes(q)); for (const f of failed) toast(`集合队列中的「${(state.downloads.find(x => x.id === f.taskId) || {}).name || '文件'}」下载失败，已跳过`, 'err'); }
      if (doneIdx >= 0 && !modalOpen && !importOpen) {
        const q = state.autoImportQueue.splice(doneIdx, 1)[0]; const t = state.downloads.find(x => x.id === q.taskId);
        if (q.gameId && t && t.filePath) { toast('集合队列下载完成，自动进入导入确认：' + (t.name || ''), 'ok'); setTimeout(() => startImportFromLocalPaths(q.gameId, [t.filePath], { catalogId: q.catalogId || '', source: q.source || 'collection' }), 350); }
      }
    }
    if (force || sig !== state.dlLastSig) { state.dlLastSig = sig; updateDownloadsDynamic(); }
  } catch (e) { /* 静默，保留上次数据 */ }
}
function startDlPolling() {
  stopDlPolling();
  state.dlPoll = setInterval(() => { if (document.hidden) return; if (state.nav === 'downloads' || (state.autoImportQueue && state.autoImportQueue.length)) fetchDownloads(false); }, 1200);
}
function stopDlPolling() { if (state.dlPoll) { clearInterval(state.dlPoll); state.dlPoll = null; } }
function afterDownloadsRender() {
  fetchDownloads(true);
  startDlPolling();
}
/* 统一下载页里的「Mod 直链（导入游戏）」弹窗：复用旧下载中心表单与任务导入逻辑 */
window.XIUnifiedDownloads = {
  openModModal() {
    if (document.getElementById('legacyModModal')) return;
    const host = document.createElement('div');
    host.id = 'legacyModModal'; host.className = 'legacy-dl-modal';
    host.innerHTML = `<div class="legacy-dl-panel" role="dialog" aria-modal="true" aria-label="Mod 直链下载">
      <div class="legacy-dl-head"><div><b>Mod 直链下载</b><small>可选绑定游戏，下载完成后直接点「导入到游戏」</small></div><button class="xm-icon-btn" data-xm-action="legacy-close" title="关闭">${ic('x', 16)}</button></div>
      <div class="legacy-dl-body">${renderDownloadsHTML()}</div>
    </div>`;
    document.body.appendChild(host);
    host.addEventListener('click', ev => { if (ev.target === host) host.remove(); });
    afterDownloadsRender();
  },
  closeModModal() { const m = document.getElementById('legacyModModal'); if (m) m.remove(); }
};
async function startDownloadFromForm() {
  const url = ($('#dlUrl') || {}).value || '';
  const name = ($('#dlName') || {}).value || '';
  const gameId = ($('#dlGame') || {}).value || '';
  const mirrors = String(($('#dlMirrors') || {}).value || '').split(/\r?\n/).map(x => x.trim()).filter(x => /^https?:\/\//i.test(x));
  const sha256 = String(($('#dlSha256') || {}).value || '').trim().toLowerCase();
  if (!url.trim()) { toast('请先粘贴 Mod 下载链接', 'warn'); const inp = $('#dlUrl'); if (inp) inp.focus(); return; }
  if (!/^https?:\/\//i.test(url.trim())) { toast('链接要以 http:// 或 https:// 开头', 'err'); return; }
  if (sha256 && !/^[a-f0-9]{64}$/.test(sha256)) { toast('SHA256 校验码需要 64 位，不校验就留空', 'err'); return; }
  try {
    const r = await api('/api/v2/downloads/start', { method: 'POST', body: { url: url.trim(), name: name.trim(), gameId, mirrors, sha256 } });
    if ($('#dlUrl')) $('#dlUrl').value = ''; if ($('#dlName')) $('#dlName').value = ''; if ($('#dlMirrors')) $('#dlMirrors').value = ''; if ($('#dlSha256')) $('#dlSha256').value = '';
    toast(r.task && r.task.cacheHit ? '命中本地缓存，已秒传到下载目录' : '已创建下载任务', 'ok');
    await fetchDownloads(true);
  } catch (e) { toast('创建任务失败：' + e.message, 'err'); }
}
async function downloadAction(action, id) {
  try {
    if (action === 'dl-pause') await api(`/api/v2/downloads/${encodeURIComponent(id)}/pause`, { method: 'POST', body: {} });
    else if (action === 'dl-resume') await api(`/api/v2/downloads/${encodeURIComponent(id)}/resume`, { method: 'POST', body: {} });
    else if (action === 'dl-cancel') await api(`/api/v2/downloads/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: {} });
    else if (action === 'dl-remove') { await api(`/api/v2/downloads/${encodeURIComponent(id)}/remove`, { method: 'POST', body: {} }); }
    else if (action === 'dl-open') { await api(`/api/v2/downloads/${encodeURIComponent(id)}/open`, { method: 'POST', body: {} }); }
    await fetchDownloads(true);
  } catch (e) { toast(e.message, 'err'); }
}

/* ============================== AI 助手 ============================== */
function aiMessageHTML(m) {
  if (m.role === 'assistant' && m.mods && m.mods.length) {
    return `<div class="msg assistant ai-mod-msg">
      <div class="ai-mod-text">${esc(m.text)}</div>
      <div class="ai-mod-grid">${m.mods.map(it => `<button class="ai-mod-card" data-action="rec-open-detail" data-id="${escAttr(it.id)}" title="查看 ${escAttr(it.title)} 详情">
        <span class="ai-mod-cover">${it.coverUrl ? `<img loading="lazy" decoding="async" src="${escAttr(withToken(it.coverUrl))}" alt="">` : `<i>${esc(String(it.cat || 'MOD').slice(0, 2))}</i>`}${it.adult ? '<b class="ai-mod-adult">18+</b>' : ''}</span>
        <span class="ai-mod-body"><b>${esc(it.title)}</b><small>${esc(it.cat || 'Mod')}${it.source ? ' · ' + esc(it.source) : ''}${it.author ? ' · ' + esc(it.author) : ''}</small><em>${esc(it.summary || '')}</em></span>
      </button>`).join('')}</div>
      <div class="ai-mod-actions"><button class="btn small soft" data-action="ai-open-mod-search" data-q="${escAttr(m.query || '')}" data-game="${escAttr(m.game || '')}">${ic('discover', 13)} 查看全部${m.total ? ' ' + m.total + ' 条' : ''}结果</button></div>
    </div>`;
  }
  return `<div class="msg ${m.role} ${m.pending ? 'pending' : ''}">${esc(m.text)}</div>`;
}
function renderAIHTML() {
  return `<div class="page page-narrow ai-wrap">
    <div class="page-head" style="margin-bottom:14px">
      <div><div class="eyebrow">AI ASSISTANT</div><h1 class="page-title" style="font-size:36px">AI <em>助手</em></h1><p class="page-sub" style="font-size:13px">结合游戏库、检测结果与真实 Mod 目录回答，可以直接让它推荐 Mod。</p></div>
    </div>
    <div class="ai-messages" id="aiMessages">${state.ai.map(aiMessageHTML).join('')}</div>
    <div class="ai-suggest">${['推荐几个 GTA6 画质 Mod', '有什么不破坏存档的 Mod', '推荐手机相关的 Mod', 'GTA6 的 Mod 为什么没生效？'].map(q => `<button class="chip" data-action="ai-suggest" data-q="${escAttr(q)}">${q}</button>`).join('')}</div>
    <div class="ai-input-row"><textarea id="aiInput" placeholder="问问题，或直接让我推荐 Mod（例如：推荐几个画质提升 Mod），按 Enter 发送" rows="1"></textarea><button class="btn primary" data-action="ai-send" ${state.aiBusy ? 'disabled' : ''}>${state.aiBusy ? '<span class="spinner" style="width:14px;height:14px"></span>' : ic('arrowRight', 16) + ' 发送'}</button></div>
  </div>`;
}
function scrollAIBottom() { const el = $('#aiMessages'); if (el) el.scrollTop = el.scrollHeight; }
async function sendAI(text) {
  const q = String(text || '').trim(); if (!q || state.aiBusy) return;
  state.ai.push({ role: 'user', text: q }); state.ai.push({ role: 'assistant', text: '正在思考…', pending: true }); state.aiBusy = true;
  if (state.nav === 'ai') { $('#view').innerHTML = renderAIHTML(); scrollAIBottom(); }
  try {
    const r = await api('/api/v2/ai/ask', { method: 'POST', body: { question: q, gameId: state.gameId || '' } });
    state.ai[state.ai.length - 1] = { role: 'assistant', text: r.answer || '暂未得到回答，请稍后再试。', mods: r.mods || [], total: r.total || 0, query: r.query || '', game: r.game || '' };
  } catch (e) { state.ai[state.ai.length - 1] = { role: 'assistant', text: '回答失败：' + e.message }; }
  state.aiBusy = false;
  if (state.nav === 'ai') { $('#view').innerHTML = renderAIHTML(); scrollAIBottom(); }
}

/* ============================== 设置 ============================== */
function renderToolsPane() {
  const T = state.tools; const games = boot.games || [];
  const defGame = state.gameId || 'gta6';
  const cg = T.conflictsGame || defGame; const kg = T.checkupGame || defGame; const tg = T.timelineGame || defGame;
  const gameOpts = (sel) => [...new Map([{ id: 'gta6', short: 'GTA VI', name: 'Grand Theft Auto VI' }, ...games].map(g => [g.id, g])).values()].map(g => `<option value="${escAttr(g.id)}" ${g.id === sel ? 'selected' : ''}>${esc(g.short || g.name || g.id)}</option>`).join('');
  const C = T.conflicts; const K = T.checkup; const LR = T.langResult; const TL = T.timeline;
  const completedDl = (state.downloads || []).filter(t => t.status === 'completed' && t.filePath);
  const s = boot.settings || {};
  return `<section class="set-section tools-section"><h3>实用工具</h3><p class="set-desc">体检、冲突检查、存档时间线、主题包和局域网互传都在这里；结果全部来自本机真实数据。</p>
    <div class="set-card tool-card"><div class="tool-card-head"><div><b>整合包分享码</b><small>把一套 Mod 列表与加载顺序导出成 XIMOD1: 分享码，朋友粘贴即可导入</small></div><button class="btn small soft" data-action="xi-col-open">${ic('cube', 13)} 打开集合与分享码</button></div><div class="rp-note" style="margin-top:8px">入口：游戏库右上角「集合与顺序」→「导入 / 导出分享码」。</div></div>
    <div class="set-card tool-card"><div class="tool-card-head"><div><b>Mod 冲突体检 2.0</b><small>检查同名同路径覆盖、同名 DLL / ASI / 脚本等潜在冲突，给出停用或调整加载顺序建议</small></div><div class="tool-head-ctrl"><select id="toolConflictGame" class="input compact">${gameOpts(cg)}</select><button class="btn small primary" data-action="tool-conflicts" ${T.busy === 'conflicts' ? 'disabled' : ''}>${T.busy === 'conflicts' ? '检查中…' : '开始检查'}</button></div></div>
      <div id="toolConflictsResult" class="tool-result">${C ? `<div class="tool-summary ${C.conflictsCount ? 'warn' : 'ok'}"><b>${esc(C.summary || '')}</b>${C.calibrated ? '' : '（当前游戏未精校，通用模式只检查可识别的文件）'}</div>${C.conflicts && C.conflicts.length ? `<div class="tool-list">${C.conflicts.slice(0, 30).map(c => `<div class="tool-row"><span class="pill ${c.kind === 'exact' ? 'warn' : ''}">${esc(c.label)}</span><div class="grow"><b>${esc(c.key)}</b><small>${c.mods.map(m => esc(m.name)).join('  ×  ')}</small><p>${esc(c.suggestion)}</p></div></div>`).join('')}</div>` : '<div class="rp-note" style="margin-top:8px">没有发现文件覆盖冲突；建议再同步一次目录后复查。</div>'}` : '<span class="faint">点「开始检查」扫描当前游戏已启用的 Mod。</span>'}</div></div>
    <div class="set-card tool-card"><div class="tool-card-head"><div><b>一键游戏体检</b><small>检查游戏目录、启动程序、精校状态、必需前置、Mod 冲突与存档目录，给出 0–100 分和可操作建议</small></div><div class="tool-head-ctrl"><select id="toolCheckupGame" class="input compact">${gameOpts(kg)}</select><button class="btn small primary" data-action="tool-checkup" ${T.busy === 'checkup' ? 'disabled' : ''}>${T.busy === 'checkup' ? '体检中…' : '开始体检'}</button></div></div>
      <div id="toolCheckupResult" class="tool-result">${K ? `<div class="checkup-head"><div class="checkup-score ${K.score >= 85 ? 'ok' : K.score >= 65 ? 'warn' : 'bad'}">${K.score}<small>/100</small></div><div><b>${esc(K.gameName)} · ${esc(K.grade)}</b><small>${Object.entries(K.stats || {}).map(([k, v]) => `<span>${esc(({ gameDir: '目录', launchable: '启动', calibrated: '精校', prereqOk: '必需前置', prereqTotal: '', mods: 'Mod', enabledMods: '已启用', conflicts: '冲突', saveBackups: '存档快照' })[k] || k)}${k === 'prereqOk' ? ' ' + v + '/' + (K.stats.prereqTotal || 0) : (typeof v === 'boolean' ? (v ? '✓' : '✗') : ' ' + v)}</span>`).join('')}</small></div><button class="btn small ghost" data-action="tool-checkup-copy">${ic('copy', 12)} 复制报告</button></div><div class="tool-list">${(K.issues || []).map(x => `<div class="tool-row issue-${x.level}"><span class="pill ${x.level === 'error' ? 'warn' : x.level === 'warn' ? 'warn' : ''}">${x.level === 'error' ? '问题' : x.level === 'warn' ? '注意' : '提示'}</span><div class="grow"><b>${esc(x.title)}</b><small>${esc(x.detail || '')}</small><p>${esc(x.suggestion || '')}</p></div></div>`).join('') || '<div class="rp-note">所有检查项通过，没有发现需要处理的问题。</div>'}</div>` : '<span class="faint">点「开始体检」检查当前游戏。</span>'}</div></div>
    <div class="set-card tool-card"><div class="tool-card-head"><div><b>自然语言找 Mod</b><small>用一句话说需求，例如「找个不破坏存档的 GTA6 画质 Mod」「简单一点的角色皮肤」</small></div></div>
      <div class="tool-inline"><input id="toolLangQ" class="input" value="${escAttr(T.langQ || '')}" placeholder="一句话描述你想找的 Mod…"><button class="btn small primary" data-action="tool-lang-search" ${T.langBusy ? 'disabled' : ''}>${T.langBusy ? '搜索中…' : '帮我找'}</button></div>
      <div id="toolLangResult" class="tool-result">${LR ? `<div class="tool-summary ok"><b>${esc(LR.interpreted)}</b><small>${esc(LR.tip || '')}（${LR.total} 条）</small></div><div class="tool-mod-grid">${(LR.items || []).slice(0, 18).map(it => { const v = recItemView(it); return `<button class="tool-mod-card" data-action="rec-open-detail" data-id="${escAttr(it.id)}"><div class="tmc-cover">${it.coverUrl ? `<img loading="lazy" src="${escAttr(withToken(it.coverUrl))}" alt="">` : ''}</div><b class="ellipsis">${esc(v.title)}</b><small class="ellipsis">${esc(it.catGroupLabel || it.category || 'Mod')}${it.author ? ' · ' + esc(it.author) : ''}</small></button>`; }).join('')}</div>` : ''}</div></div>
    <div class="set-card tool-card"><div class="tool-card-head"><div><b>存档时间线</b><small>查看每个游戏的存档快照，随时立即快照或还原到某个时间点；开启自动快照后每 12 小时检查一次</small></div><div class="tool-head-ctrl"><select id="toolTimelineGame" class="input compact">${gameOpts(tg)}</select><button class="btn small ghost" data-action="tool-timeline" ${T.timelineBusy ? 'disabled' : ''}>${T.timelineBusy ? '读取中…' : '读取时间线'}</button><button class="btn small soft" data-action="tool-snapshot" ${T.timelineBusy ? 'disabled' : ''}>＋ 立即快照</button></div></div>
      <div class="tool-inline" style="margin-top:8px"><span class="faint">自动快照：${s.saveAutoSnapshot !== false ? '已开启（每 12 小时检查一次）' : '已关闭'}</span><button class="btn small ${s.saveAutoSnapshot !== false ? 'soft' : 'ghost'}" data-action="toggle-save-auto">${s.saveAutoSnapshot !== false ? '✓ 已开启' : '开启自动快照'}</button></div>
      <div id="toolTimelineResult" class="tool-result">${TL ? `<div class="tool-summary ${TL.backups && TL.backups.length ? 'ok' : ''}"><b>${esc(TL.name || tg)} · ${TL.backups ? TL.backups.length : 0} 个快照</b><small>存档目录：${esc((TL.saveDirs || []).join('；') || '未定位')}</small></div>${TL.backups && TL.backups.length ? `<div class="tool-list">${TL.backups.map(b => `<div class="tool-row"><span class="pill">${esc(fmtBytes(b.size || 0))}</span><div class="grow"><b>${esc(b.name)}</b><small>${esc(xiLocalTime(b.createdAt))} · ${b.files || 0} 个文件</small></div><button class="btn small ghost" data-action="tool-restore-save" data-id="${escAttr(tg)}" data-name="${escAttr(b.name)}">还原此快照</button></div>`).join('')}</div>` : '<div class="rp-note" style="margin-top:8px">这个游戏还没有快照，点「立即快照」保存当前存档。</div>'}` : '<span class="faint">点「读取时间线」查看备份快照。</span>'}</div></div>
    <div class="set-card tool-card"><div class="tool-card-head"><div><b>夜间自动同步</b><small>每天到点自动后台更新 Mod 目录；只在 XI MOD 开着时运行</small></div><div class="tool-head-ctrl"><select id="nightlyHourSelect" class="input compact">${Array.from({ length: 24 }, (_, h) => `<option value="${h}" ${Number(s.nightlyHour) === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select><button class="btn small ${s.nightlySync ? 'soft' : 'ghost'}" data-action="toggle-nightly">${s.nightlySync ? '✓ 已开启' : '开启夜间同步'}</button></div></div><div class="rp-note" style="margin-top:8px" id="nightlyInfo">${s.nightlySync ? '已开启：每天 ' + String(Number(s.nightlyHour) || 0).padStart(2, '0') + ':00 自动同步目录。' : '当前未开启。'}</div></div>
    <div class="set-card tool-card"><div class="tool-card-head"><div><b>主题包分享</b><small>把当前主题皮肤、背景色、透明度、自定义背景图打包成分享码；朋友粘贴即可导入</small></div><div class="tool-head-ctrl"><button class="btn small soft" data-action="theme-pack-export">${ic('download', 13)} 导出主题包</button><button class="btn small ghost" data-action="theme-pack-import">${ic('upload', 13)} 导入主题包</button></div></div>
      <textarea id="themePackCode" class="input tool-code" rows="3" placeholder="点「导出主题包」生成分享码，或粘贴朋友发来的 XIMODTHEME1: 主题码后点「导入主题包」">${esc(T.themePackCode || '')}</textarea>${T.themePackMsg ? `<div class="rp-note" style="margin-top:6px">${esc(T.themePackMsg)}</div>` : ''}</div>
    <div class="set-card tool-card"><div class="tool-card-head"><div><b>局域网互传 Mod 包</b><small>同一 Wi-Fi 下把已完成下载的文件直接发给另一台 XI MOD；对方粘贴地址即可收到 中转下载目录</small></div></div>
      <div class="tool-inline"><select id="lanShareSel" class="input compact"><option value="">选择已完成下载的文件…</option>${completedDl.map(t => `<option value="${escAttr(t.id)}">${esc(t.name || t.fileName || t.id)}（${esc(fmtBytes(t.received || 0))}）</option>`).join('')}</select><button class="btn small primary" data-action="lan-share" ${T.lanBusy ? 'disabled' : ''}>开始分享</button><button class="btn small ghost" data-action="lan-stop">停止分享</button></div>
      <div class="tool-inline" style="margin-top:6px"><input id="lanPathInput" class="input" placeholder="或粘贴本机文件完整路径（比如下载好的 Mod 压缩包）"><button class="btn small" data-action="lan-share">分享这个文件</button></div>
      ${T.lan && T.lan.sharing ? `<div class="tool-summary ok" style="margin-top:8px"><b>正在分享：${esc(T.lan.fileName)}（${esc(fmtBytes(T.lan.size || 0))}）</b><small>把下面任意一条地址发给同一局域网的朋友，在对方的 XI MOD 里粘贴接收：</small><div class="lan-url-list">${(T.lan.urls || []).map(u => `<button class="lan-url" data-action="copy-lan-url" data-url="${escAttr(u)}">${esc(u)}</button>`).join('')}</div></div>` : ''}
      <div class="tool-inline" style="margin-top:8px"><input id="lanRecvUrl" class="input" placeholder="粘贴朋友发来的局域网分享链接 http://192.168.x.x:端口/dl/…" value="${escAttr(T.lanRecv && T.lanRecv.url || '')}"><button class="btn small soft" data-action="lan-receive" ${T.lanBusy ? 'disabled' : ''}>接收文件</button></div>
      <div id="lanRecvResult" class="tool-result">${T.lanRecv && T.lanRecv.result ? `<div class="tool-summary ok"><b>${esc(T.lanRecv.result.message || '已接收')}</b><small>保存位置：${esc(T.lanRecv.result.path || '')}</small><button class="btn small ghost" data-action="open-dir" data-dir="${escAttr(T.lanRecv.result.path || '')}">打开所在位置</button></div>` : ''}</div></div>
  </section>`;
}
function renderFeedbackPane() {
  const T = state.tools; const idn = xiCommunityIdentity(); const items = T.feedbackItems;
  const s = boot.settings || {};
  return `<section class="set-section feedback-section"><div class="fb-section-head"><h3>反馈与建议</h3><p class="set-desc">在软件里直接写反馈，保存到本机历史；也可以一键生成诊断包、发邮件或提交到 GitHub 公开 Issue。</p></div>
    <div class="set-card fb-nick-card"><div class="set-row"><div class="set-label"><b>评论昵称</b><small>你在 Mod 评论、点赞和反馈里显示的名字，保存后立即生效</small></div><div class="set-ctrl"><input id="fbNickname" class="input" value="${escAttr(idn.nickname)}" maxlength="24" placeholder="例如：夜之城老司机"><button class="btn small primary" data-action="save-community-name">${ic('check', 12)} 保存昵称</button></div></div></div>
    <div class="set-card fb-card">
      <div class="fb-card-head"><div><b>写一条反馈</b><small>${s.hasGithubToken ? '已配置 GitHub Token：「提交反馈」会同时保存并直接创建 GitHub Issue' : '未配置 GitHub Token：先保存到本机，再打开 GitHub 新建页登录后公开提交'}</small></div><span class="pill">直接反馈</span></div>
      <div class="feedback-form">
        <div class="fb-field-grid">
          <label class="fb-field fb-field-type"><span>反馈类型</span><select id="fbType" class="input"><option>建议</option><option>问题</option><option>Bug</option><option>其他</option></select></label>
          <label class="fb-field"><span>联系方式<em>可选</em></span><input id="fbContact" class="input" placeholder="QQ / 邮箱，方便开发者回复你"></label>
        </div>
        <label class="fb-field"><span>反馈内容</span><textarea id="fbContent" class="input" rows="5" maxlength="2000" placeholder="写下遇到的问题、想要的功能或对界面的建议…"></textarea></label>
        <div class="fb-actions">
          <div class="fb-actions-main"><button class="btn primary" data-action="feedback-submit" ${T.feedbackBusy ? 'disabled' : ''}>${T.feedbackBusy ? '提交中…' : '提交反馈'}</button><button class="btn soft" data-action="feedback-save">${ic('check', 13)} 只保存到本机</button></div>
          <div class="fb-actions-alt"><button class="btn ghost" data-action="feedback-github">${ic('external', 13)} 打开 GitHub Issue</button><button class="btn ghost" data-action="feedback-mail">用邮件发送</button><button class="btn ghost" data-action="feedback-package">${ic('download', 13)} 生成诊断包</button></div>
        </div>
        ${T.feedbackMsg ? `<div class="rp-note fb-msg">${esc(T.feedbackMsg)}</div>` : ''}
      </div>
    </div>
    <div class="set-card fb-card">
      <div class="fb-card-head"><div><b>我的反馈记录</b><small>只保存在这台电脑的 data/v2/feedback-list.json</small></div><div class="fb-head-actions"><span class="pill">${items == null ? '读取中' : items.length + ' 条'}</span><button class="btn small ghost" data-action="feedback-refresh">${ic('refresh', 12)} 刷新</button></div></div>
      <div class="feedback-list">${items == null ? '<div class="fb-empty">正在读取反馈记录…</div>' : (items.length ? items.map(f => `<div class="fb-item"><div class="fb-item-head"><span class="pill">${esc(f.type || '建议')}</span><b class="grow ellipsis">${esc((f.content || '').split('\n')[0].slice(0, 48))}</b><small>${esc(xiLocalTime(f.createdAt))}</small><span class="pill ${/GitHub/.test(f.status || '') ? 'ok' : ''}">${esc(f.status || '本机')}</span>${f.issueUrl ? `<button class="btn small ghost" data-action="open-url" data-url="${escAttr(f.issueUrl)}">打开 Issue</button>` : ''}<button class="btn small ghost" data-action="feedback-delete" data-id="${escAttr(f.id)}">删除</button></div><p>${esc(f.content || '')}</p>${f.contact ? `<small>联系方式：${esc(f.contact)}</small>` : ''}</div>`).join('') : '<div class="fb-empty"><b>还没有反馈记录</b><span>在上面写一条建议或问题，提交后会出现在这里。</span></div>')}</div>
    </div>
    <div class="set-card fb-card fb-community-card">
      <div class="fb-card-head"><div><b>关于玩家评论与点赞</b><small>在任意 Mod 详情页里可以直接点赞、写评论；评论保存在本机，点「GitHub 公开讨论」可带内容去公开 Issue 分享给其他玩家。</small></div><button class="btn small ghost" data-action="open-discover">${ic('discover', 13)} 打开 Mod 推荐</button></div>
    </div>
  </section>`;
}
function renderSettingsHTML() {
  const tabs = [['appearance', '外观与主题'], ['catalog', '游戏目录更新源'], ['sources', '站点与账号'], ['tools', '实用工具'], ['feedback', '反馈与建议'], ['download', '下载引擎'], ['update', '更新与开源'], ['about', '关于 XI MOD']];
  const pane = state.settingsTab;
  return `<div class="page">
    <div class="page-head" style="margin-bottom:26px"><div><div class="eyebrow">SETTINGS · PREFERENCES</div><h1 class="page-title">设置</h1><p class="page-sub">外观、来源与更新设置。</p></div></div>
    <div class="settings-layout">
      <nav class="settings-nav">${tabs.map(([k, l]) => `<button class="${pane === k ? 'on' : ''}" data-action="settings-tab" data-tab="${k}">${l}</button>`).join('')}</nav>
      <div class="settings-pane" id="settingsPane">${renderSettingsPane(pane)}</div>
    </div>
    <footer class="settings-footer">
      <div class="sf-left"><span class="sf-author"><b>XI MOD</b> 开源项目</span><span class="sf-dot">·</span><span>作者 XxxX · 感谢 NO cap</span><span class="sf-dot">·</span><span>反馈邮箱 <a href="mailto:3284954548@qq.com">3284954548@qq.com</a></span></div>
      <div class="sf-right"><span>XI MOD v${esc(boot.version || '2.3.12')}</span><span class="sf-dot">·</span><span>本机数据 · MIT 开源项目</span></div>
    </footer>
  </div>`;
}
function rerenderSettingsPane(opts) {
  opts = opts || {};
  const nav = $('.settings-nav');
  if (nav) nav.querySelectorAll('button[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === state.settingsTab));
  const pane = $('#settingsPane');
  if (!pane) { const v = $('#view'); if (v) v.innerHTML = renderSettingsHTML(); return; }
  pane.innerHTML = renderSettingsPane(state.settingsTab);
  if (!state.reduceMotion) { pane.classList.remove('pane-in'); void pane.offsetWidth; pane.classList.add('pane-in'); }
  if (opts.scrollTop) { const v = $('#view'); if (v) v.scrollTop = 0; }
}
function renderSettingsPane(pane) {
  const s = boot.settings || {};
  if (pane === 'appearance') {
    const themeModes = [['dark', '深色', 'Quiet Glass 深色玻璃'], ['light', '浅色', '明亮柔和的日间界面'], ['auto', '跟随系统', '跟随 Windows 明暗模式']];
    const pv = state.settingsPreviewTheme ? gameById(state.settingsPreviewTheme) : null;
    const c = pv && pv.contrast ? pv.contrast : null;
    const adjusted = pv && pv.paletteRaw && pv.palette && (String(pv.palette.primary).toLowerCase() !== String(pv.paletteRaw.primary).toLowerCase() || String(pv.palette.secondary).toLowerCase() !== String(pv.paletteRaw.secondary).toLowerCase() || String(pv.palette.accent).toLowerCase() !== String(pv.paletteRaw.accent).toLowerCase());
    const okAll = c && c.primaryOnDeep >= 4.5 && c.onPrimaryOnPrimary >= 4.5;
    const skin = currentThemeSkin();
    const bgColor = /^#[0-9a-f]{6}$/i.test(String(s.themeBgColor || '')) ? String(s.themeBgColor).toLowerCase() : '#0b1220';
    const bgImg = String(s.themeBgImage || '').trim();
    const bgImgUrl = bgImg ? themeBgCssUrl(bgImg) : '';
    const isWallpaperImg = /[?&]kind=wallpaper/i.test(bgImg);
    const customImgUrl = bgImgUrl && !isWallpaperImg ? bgImgUrl : '';
    const wallImgUrl = isWallpaperImg ? bgImgUrl : '';
    const opacity = Math.max(50, Math.min(100, Math.round(Number(s.uiOpacity) || 100)));
    const skinCards = [
      ['default', '默认玻璃', '随页面与游戏自动变色', '<span class="skin-prev skin-prev-default"><i></i><i></i><i></i></span>'],
      ['christmas', '圣诞主题', '飘雪 · 彩灯 · 金色星光', '<span class="skin-prev skin-prev-xmas"><i class="pv-snow">❄</i><i class="pv-star">✦</i><b>Merry</b></span>'],
      ['spring', '新春主题', '灯笼 · 花瓣 · 暖金年味', '<span class="skin-prev skin-prev-spring"><i class="pv-lantern">春</i><i class="pv-petal">❀</i><b>新春</b></span>'],
      ['custom-color', '自定义背景色', '选一个喜欢的背景色', `<span class="skin-prev skin-prev-color" style="background:${escAttr(bgColor)}"><i></i></span>`],
      ['custom-image', '自定义图片', '本地图片或图片链接', `<span class="skin-prev skin-prev-img" ${customImgUrl ? `style="background-image:${escAttr(customImgUrl)}"` : ''}>${customImgUrl ? '' : ic('palette', 18)}</span>`],
      ['wallpaper', '同步桌面壁纸', 'Windows / Wallpaper Engine', `<span class="skin-prev skin-prev-wall" ${wallImgUrl ? `style="background-image:${escAttr(wallImgUrl)}"` : ''}>${wallImgUrl ? '' : ic('globe', 18)}</span>`],
      ['obsidian', '黑曜香槟', '低饱和深色玻璃 · 香槟金', '<span class="skin-prev pv-obsidian"></span>'],
      ['pearl', '夜海铂金', '冷调海夜 · 珍珠铂金高光', '<span class="skin-prev pv-pearl"></span>'],
      ['arctic', '极地冰蓝', '冰海蓝银 · 冷静通透', '<span class="skin-prev pv-arctic"></span>'],
      ['amethyst', '暮光紫晶', '暗紫玻璃 · 暖杏点缀', '<span class="skin-prev pv-amethyst"></span>'],
      ['emerald', '深林翡翠', '深绿玻璃 · 香槟铜光', '<span class="skin-prev pv-emerald"></span>'],
      ['ember', '赤霞熔岩', '炭黑玻璃 · 落日渐变', '<span class="skin-prev pv-ember"></span>'],
    ];
    return `<section class="set-section"><h3>界面与主题</h3><p class="set-desc">主题、语言、缩放与手柄。</p>
      <div class="set-card" style="margin-bottom:12px"><div class="set-row"><div class="set-label"><b>界面明暗</b><small>${isBgSkin(skin) ? '当前背景主题固定使用深色玻璃；切回「默认玻璃」后可改浅色' : '深色、浅色或跟随系统'}</small></div><div class="set-ctrl"><div class="segmented">${themeModes.map(([k, l, d]) => `<button class="${(s.theme || 'dark') === k ? 'on' : ''}" data-action="set-theme" data-theme="${k}" title="${escAttr(d)}">${l}</button>`).join('')}</div><span class="faint" style="font-size:11.5px">当前：${esc(isBgSkin(skin) ? '深色玻璃（背景主题）' : (((themeModes.find(x => x[0] === (s.theme || 'dark')) || [])[1]) || '深色'))}</span></div></div></div>
      <div class="set-card skin-card-wrap" style="margin-top:12px">
        <div class="skin-card-head"><div><b>主题皮肤 · 液态玻璃</b><small>六套 Vice Glass 主题、季节动态主题、自定义背景和桌面壁纸；点一下立即生效</small></div><span class="pill ${isBgSkin(skin) ? 'accent' : ''}">当前：${esc(THEME_SKIN_NAMES[skin])}</span></div>
        <div class="skin-grid">${skinCards.map(([k, t, d, prev]) => `<button class="skin-card ${skin === k ? 'on' : ''} skin-card-${k}" data-action="theme-skin" data-skin="${k}">${prev}<span class="skin-card-copy"><b>${t}</b><small>${d}</small></span>${skin === k ? `<span class="skin-card-check">${ic('check', 12)} 使用中</span>` : ''}</button>`).join('')}</div>
        <div class="skin-editor">
          <div class="skin-editor-row"><div class="skin-editor-label"><b>自定义背景色</b><small>点色块或打开调色盘选色，立即切换为自定义背景色主题</small></div><div class="skin-editor-ctrl"><input type="color" id="themeBgColor" value="${escAttr(bgColor)}" aria-label="自定义背景色"><button class="btn small ${state.tools.colorWheelOpen ? 'soft' : 'ghost'}" data-action="toggle-color-wheel">🎨 调色盘</button><div class="skin-color-presets">${['#8f2f63', '#102a43', '#0f2e24', '#2a1024', '#3b1d10', '#1d1b3a'].map(c => `<button class="${bgColor === c ? 'on' : ''}" data-action="theme-bg-preset" data-color="${c}" style="background:${c}" title="${c}"></button>`).join('')}</div></div></div>
          ${state.tools.colorWheelOpen ? `<div class="color-wheel-panel"><div class="cw-wheel" id="themeColorWheel" title="拖动圆点选择颜色"><i id="cwCursor" style="${escAttr(colorWheelCursorStyle(bgColor))}"></i></div><div class="cw-side"><div class="cw-preview-row"><span class="cw-preview" id="cwPreview" style="background:${escAttr(bgColor)}"></span><input id="cwHex" class="input" value="${escAttr(bgColor)}" maxlength="7" placeholder="#0b1220" aria-label="颜色色号"></div><label class="cw-light-label">明暗（深浅）<input id="cwLightRange" type="range" min="4" max="55" step="1" value="${Number(state.tools.wheelLight) || 22}"><output id="cwLightOut">${Number(state.tools.wheelLight) || 22}%</output></label><div class="cw-actions"><button class="btn small primary" data-action="apply-cw-color">${ic('check', 12)} 应用这个颜色</button><button class="btn small ghost" data-action="pick-theme-bg">${ic('palette', 12)} 改用本地图片</button><span class="faint">拖动圆盘圆点选色，松开即应用；也能直接输入 #RRGGBB</span></div></div></div>` : ''}
          <div class="skin-editor-row"><div class="skin-editor-label"><b>自定义图片</b><small>本地图片会自动压缩；也可粘贴图片链接</small></div><div class="skin-editor-ctrl skin-image-ctrl"><input type="file" id="themeBgFile" accept="image/*" hidden><button class="btn small soft" data-action="pick-theme-bg">${ic('palette', 13)} 选择本地图片</button><input id="themeBgUrl" class="input" placeholder="或粘贴 https:// 图片链接" value="${/^https?:\/\//i.test(bgImg) ? escAttr(bgImg) : ''}"><button class="btn small" data-action="apply-theme-bg-url">应用链接</button></div></div>
          <div class="skin-editor-row"><div class="skin-editor-label"><b>同步桌面壁纸</b><small>读取当前 Windows 壁纸（含 Wallpaper Engine 当前画面），开启自动跟随后切换壁纸会自动更新</small><div class="wall-meta-line">${s.wallpaperSource ? `来源：${esc(s.wallpaperSource)} · 同步于 ${esc(xiLocalTime(s.wallpaperSyncedAt))}` : '还没有同步过桌面壁纸'}</div></div><div class="skin-editor-ctrl"><button class="btn small soft" data-action="sync-wallpaper">${ic('refresh', 13)} 同步当前桌面壁纸</button><button class="btn small ${s.wallpaperAutoFollow !== false ? 'soft' : 'ghost'}" data-action="toggle-wallpaper-follow">${s.wallpaperAutoFollow !== false ? '✓ 自动跟随已开' : '自动跟随已关'}</button></div></div>
        </div>
      </div>
      <div class="set-card lang-card" style="margin-top:12px"><div class="lang-head"><b>界面语言 · 默认跟随系统</b><small>默认按系统语言自动匹配；当前系统：${esc(window.XI18N ? XI18N.systemLabel() : '读取中…')}。可选 ${window.XI18N ? XI18N.LANGS.length - 1 : 15} 种语言（含繁體中文）。</small></div><div class="lang-grid">${[{ code: 'auto', native: '跟随系统', english: 'Follow System', rtl: false }].concat((window.XI18N ? XI18N.LANGS : [])).map(l => `<button class="lang-btn ${(s.language || 'auto') === l.code ? 'on' : ''}" data-action="set-language" data-lang="${escAttr(l.code)}" data-no-i18n title="${escAttr(l.english || l.native)}"><b>${esc(l.native)}</b><small>${l.code === 'auto' ? '默认' : esc(l.code)}</small></button>`).join('')}</div><div class="lang-meta"><span class="pill">${s.language && s.language !== 'auto' ? '手动：' + esc(s.language) : '跟随系统'}</span><span class="pill">当前生效：${esc(window.XI18N ? XI18N.effective() : 'zh-CN')}</span><span class="faint">翻译服务：Google 翻译 · 自动回退 · 本机缓存</span><button class="btn small ghost" data-action="reapply-language">${ic('refresh', 12)} 重新翻译当前页面</button></div><div class="rp-note" style="margin-top:8px">切换语言时仅发送界面文字；阿拉伯语自动切换为从右到左排版。</div></div>
      <div class="set-card" style="margin-top:12px"><div class="set-row" style="align-items:flex-start"><div class="set-label"><b>界面缩放</b><small>75%–150% · Ctrl + = / Ctrl + - 微调，Ctrl + 0 还原</small><div class="scale-slider-row"><input id="uiScaleRange" type="range" min="75" max="150" step="1" value="${Number(s.uiScale) || 100}" aria-label="界面缩放比例"><output id="uiScaleOut">${Number(s.uiScale) || 100}%</output></div><div class="scale-presets">${[80, 90, 100, 110, 125, 140].map(n => `<button class="${(Number(s.uiScale) || 100) === n ? 'on' : ''}" data-action="set-ui-scale" data-scale="${n}">${n}%</button>`).join('')}</div></div><div class="set-ctrl" style="max-width:210px"><span class="faint" style="font-size:11px;text-align:right;line-height:1.6">窗口变窄时自动重排</span></div></div></div>
      <div class="set-card" style="margin-top:12px"><div class="set-row" style="align-items:flex-start"><div class="set-label"><b>整体透明度</b><small>50%–100% · 调低后整个界面更通透，更能看清背景图片与壁纸；100% 为完全不透明</small><div class="scale-slider-row"><input id="uiOpacityRange" type="range" min="50" max="100" step="1" value="${opacity}" aria-label="界面整体不透明度"><output id="uiOpacityOut">${opacity}%</output></div><div class="scale-presets opacity-presets">${[60, 70, 80, 90, 100].map(n => `<button class="${opacity === n ? 'on' : ''}" data-action="set-ui-opacity" data-opacity="${n}">${n}%</button>`).join('')}</div></div><div class="set-ctrl" style="max-width:210px"><span class="faint" style="font-size:11px;text-align:right;line-height:1.6">弹窗、提示与输入框保持清晰</span></div></div></div>
      <div class="set-card" style="margin-top:12px"><div class="set-row"><div class="set-label"><b>手柄导航</b><small>支持 DS5 / Xbox 手柄；可改键、开启虚拟指针与导出配置</small></div><div class="set-ctrl"><span class="toggle-line" id="gpSettingStatus">${state.gp.connected ? '已连接：' + esc(state.gp.id || '手柄') : (navigator.getGamepads ? '等待手柄连接…' : '浏览器不支持')}</span><span class="pill ${state.gp.virtualCursor ? 'ok' : ''}">${state.gp.virtualCursor ? '虚拟指针已开' : '虚拟指针关'}</span><button class="btn small ghost" data-action="xi-gp-remap">${ic('settings', 13)} 改键与增强</button><button class="switch ${state.gp.enabled ? 'on' : ''}" data-action="toggle-gamepad" role="switch" aria-checked="${state.gp.enabled}" title="开启 / 关闭手柄导航"></button></div></div></div>
      ${pv ? `<div class="contrast-panel ${okAll ? 'ok' : 'warn'}"><div class="grow"><b>${esc(pv.short || pv.name)} · 配色对比度</b><div class="contrast-grid"><span>主色 / 深底 <b>${c ? c.primaryOnDeep : '—'} : 1</b></span><span>辅色 / 深底 <b>${c ? c.secondaryOnDeep : '—'} : 1</b></span><span>强调色 / 深底 <b>${c ? c.accentOnDeep : '—'} : 1</b></span><span>主色上的文字 <b>${c ? c.onPrimaryOnPrimary : '—'} : 1</b></span></div><small>${okAll ? '核心文字与主色均达到 WCAG AA（≥ 4.5 : 1）' : '有对比度低于 4.5 : 1，建议应用修正'}${adjusted ? ' · 当前已自动提亮/压暗到达标值，尚未写入配色档案' : pv.paletteFixed ? ' · 已保存到本机配色档案' : ''}</small></div><div class="contrast-actions"><span class="color-dots"><i style="background:${escAttr(pv.palette.primary)}"></i><i style="background:${escAttr(pv.palette.secondary)}"></i><i style="background:${escAttr(pv.palette.accent)}"></i></span><button class="btn small primary" data-action="palette-fix" data-id="${escAttr(pv.id)}">${ic('shield', 13)} ${pv.paletteFixed ? '重新校准并保存' : '应用并保存对比度修正'}</button></div></div>` : `<div class="contrast-hint">${ic('palette', 15)} 点任意配色卡查看该游戏的对比度报告，并可一键校准保存。</div>`}
      <div class="set-card" style="margin-top:12px"><div class="theme-grid">${boot.games.map(g => { const cc = g.contrast || {}; return `<button class="theme-swatch ${state.settingsPreviewTheme === g.id ? 'on' : ''}" data-action="theme-pick" data-id="${escAttr(g.id)}" style="--sw:${escAttr(g.palette.primary)};--sw2:${escAttr(g.palette.secondary)};--sw3:${escAttr(g.palette.accent)};--cov:url('${escAttr(gameCoverSrc(g, { noRaw: true }))}')"><span class="swatch-dot"></span><span class="swatch-text"><b>${esc(g.short || g.name)}</b><small>${g.builtin ? '封面取色' : '自定义配色'}${cc.primaryOnDeep ? ' · ' + cc.primaryOnDeep + ':1' : ''}${g.paletteFixed ? ' · 已修正' : ''}</small><span class="swatch-trio"><i style="background:${escAttr(g.palette.primary)}"></i><i style="background:${escAttr(g.palette.secondary)}"></i><i style="background:${escAttr(g.palette.accent)}"></i></span></span></button>`; }).join('')}</div></div>
      <div class="set-card" style="margin-top:12px"><div class="set-row"><div class="set-label"><b>封面来源与许可</b><small>查看内置游戏封面的来源与版权说明</small></div><div class="set-ctrl"><button class="btn small" data-action="cover-credits">${ic('info', 14)} 查看封面来源清单</button></div></div>
      <div class="set-row"><div class="set-label"><b>减少动画</b><small>关闭过渡动画</small></div><div class="set-ctrl"><span class="toggle-line">${state.reduceMotion ? '已开启' : '未开启'}</span><button class="switch ${state.reduceMotion ? 'on' : ''}" data-action="toggle-reduce-motion" role="switch" aria-checked="${state.reduceMotion}"></button></div></div></div>
    </section>`;
  }
  if (pane === 'tools') return renderToolsPane();
  if (pane === 'feedback') return renderFeedbackPane();
  if (pane === 'catalog') {
    return `<section class="set-section"><h3>联网自动更新游戏目录</h3><p class="set-desc">配置远程 JSON 清单，定时更新游戏目录。</p>
      <div class="set-card">
        <div class="set-row"><div class="set-label"><b>更新源 URL</b><small>支持 https；返回 JSON 数组或 { "games": [...] }</small></div><div class="set-ctrl"><input id="setManifestUrl" class="input" data-setting="manifestUrl" value="${escAttr(s.manifestUrl || '')}" placeholder="https://example.com/vi-mod-games.json"></div></div>
        <div class="set-row"><div class="set-label"><b>每 12 小时自动检查</b><small>启动后静默拉取，失败保留本地游戏库</small></div><div class="set-ctrl"><span class="toggle-line">${s.autoRefreshCatalog ? '已开启' : '未开启'}</span><button class="switch ${s.autoRefreshCatalog ? 'on' : ''}" data-action="toggle-auto-catalog" role="switch" aria-checked="${!!s.autoRefreshCatalog}"></button></div></div>
        <div class="set-row"><div class="set-label"><b>当前游戏库</b><small>${boot.games.length} 款游戏 · 预设目录 ${boot.staticGames || 12} 款</small></div><div class="set-ctrl"><button class="btn primary small" data-action="save-settings" data-key="manifestUrl">${ic('check', 14)} 保存更新源</button><button class="btn small" data-action="refresh-manifest">${ic('refresh', 14)} 立即检查更新</button></div></div>
        <div class="set-row"><div class="set-label"><b>封面与图片缓存</b><small>${(boot.cache && boot.cache.imgCache) ? boot.cache.imgCache.files + ' 张 · ' + fmtBytes(boot.cache.imgCache.bytes) : '暂无缓存'} · 远程 Mod 封面经本机代理缓存，二次打开更快</small></div><div class="set-ctrl"><button class="btn small" data-action="clear-cache">${ic('trash', 14)} 清空缓存</button></div></div>
      </div>
      <div class="engine-note"><b>清单字段</b>：<code>id、name、short、tagline、genres、year、cover、palette、exeRel、folderNames、modDirs、loaderFiles、savePaths、sources</code>。请只填写可信来源的清单地址。</div>
    </section>`;
  }
  if (pane === 'sources') {
    const advCount = [s.hasGithubToken, s.hasVtKey, s.hasModioKey, s.hasSteamKey].filter(Boolean).length;
    return `<section class="set-section src-simple"><h3>站点与账号</h3><p class="set-desc">不用配置任何 Key 就能搜索和下载常用站点；只有想搜 CurseForge 时才需要填。</p>
      <div class="src-ready-card">
        <div class="src-ready-head"><b>已经能用，不用填 Key</b><span class="pill ok">可直接搜索</span></div>
        <div class="src-ready-list"><span>Thunderstore</span><span>Nexus Mods 公共目录</span><span>Modrinth</span><span>GameBanana</span><span>GitHub</span></div>
        <div class="src-ready-foot"><span>Nexus Mods 官方公开目录已连接，可随时刷新。</span><button class="btn small ghost" data-action="nexus-refresh">${ic('refresh', 13)} 刷新 Nexus 目录</button></div>
      </div>
      <div class="src-card adult-setting-card">
        <div class="src-card-head"><div><b>18+ / 成人内容</b><small>Nexus Mods、LibertyCity 等站点的 18+ 条目默认不显示，不是被删掉了。开启后会自动重新同步目录；站点要求登录账号或在官网设置里确认年龄 / 开启成人内容时，还需要去对应站点操作。</small></div><span class="pill ${s.showAdult18 ? 'warn' : ''}">${s.showAdult18 ? '已允许显示' : '默认不显示'}</span></div>
        <div class="src-input-row"><button class="btn ${s.showAdult18 ? 'ghost' : 'primary'}" data-action="toggle-adult18">${ic('shield', 13)} ${s.showAdult18 ? '关闭 18+ 内容显示' : '允许显示 18+ 内容'}</button><button class="btn ghost" data-action="open-url" data-url="https://www.nexusmods.com/users/myaccount">打开 Nexus 账号设置 ${ic('external', 12)}</button><button class="btn ghost" data-action="open-url" data-url="https://libertycity.net/user/profile/">打开 LibertyCity 账号设置 ${ic('external', 12)}</button></div>
        <div class="src-card-foot"><span class="src-foot-note">${s.showAdult18 ? 'LibertyCity 公开目录里标记为 18+ 的条目会在开启后显示并带 18+ 标记；XI MOD 未登录 LibertyCity 账号，仅登录后可见或受年龄限制详情页的内容仍需在浏览器登录并在个人资料设置确认年龄。关闭后会隐藏已缓存的 18+ 条目。' : '开启后会自动刷新当前所选游戏的目录，并把 LibertyCity 公开目录里的 18+ 条目纳入显示；CurseForge / mod.io / Steam 创意工坊仍需在站点配置 Key 或账号。'}</span></div>
      </div>
      <div class="src-card">
        <div class="src-card-head"><div><b>CurseForge API Key</b><small>可选 · 想在 CurseForge 搜 Minecraft 等 Mod 时再填；不填不影响其他站点。</small></div><span class="pill ${s.hasCurseKey ? 'ok' : ''}">${s.hasCurseKey ? '已配置' : '未配置'}</span></div>
        <div class="src-steps">
          <div class="src-step"><span>1</span><div><b>打开 CurseForge 控制台</b><small>点下面「去申请」并登录。</small></div></div>
          <div class="src-step"><span>2</span><div><b>创建 API Key 并复制</b><small>在网页里新建一个 Key，整串复制下来。</small></div></div>
          <div class="src-step"><span>3</span><div><b>粘贴保存，再点测试</b><small>看到「测试通过」就配置好了。</small></div></div>
        </div>
        <div class="src-input-row"><input id="setCurseKey" class="input" type="password" placeholder="${s.hasCurseKey ? '已保存，输入新 Key 可替换；留空不变' : '把 CurseForge API Key 粘贴到这里'}" autocomplete="off"><button class="btn primary" data-action="save-api-key" data-key="curseApiKey">保存</button><button class="btn ghost" data-action="xi-test-key" data-kind="curse" data-key="curseApiKey">测试</button>${s.hasCurseKey ? `<button class="btn ghost" data-action="clear-api-key" data-key="curseApiKey">清除</button>` : ''}</div>
        <div class="src-card-foot"><button class="btn small ghost" data-action="open-url" data-url="https://console.curseforge.com/">去申请 CurseForge Key ${ic('external', 12)}</button><span class="src-foot-note">${s.hasCurseKey ? '已保存 · 尾号 ' + esc(s.curseKeyTail || '****') : '不填也能正常使用其他站点'}</span></div>
      </div>
      <details class="src-more" ${advCount ? 'open' : ''}>
        <summary><span><b>更多可选 Key</b><small>GitHub Token / Steam 创意工坊 / 病毒扫描 / mod.io · 一般不用填</small></span><span class="src-more-state">${advCount ? `已配置 ${advCount} 项` : '全部未配置 · 可跳过'}</span></summary>
        <div class="src-more-body">
          <div class="src-opt">
            <div class="src-opt-head"><div><b>Steam Web API Key</b><small>想同步 Steam 创意工坊、读取 Steam 成就时再填；不填会跳过相关功能。</small></div><span class="pill ${s.hasSteamKey ? 'ok' : ''}">${s.hasSteamKey ? '已配置' : '未配置'}</span></div>
            <div class="src-input-row"><input id="setKey_steamWebApiKey" class="input" type="password" placeholder="${s.hasSteamKey ? '已保存，输入新 Key 可替换' : '粘贴 Steam Web API Key'}" autocomplete="off"><button class="btn primary" data-action="save-xi-key" data-key="steamWebApiKey">保存</button><button class="btn ghost" data-action="xi-test-key" data-kind="steam" data-key="steamWebApiKey">测试</button>${s.hasSteamKey ? `<button class="btn ghost" data-action="clear-xi-key" data-key="steamWebApiKey">清除</button>` : ''}</div>
            <div class="src-opt-foot"><button class="btn small ghost" data-action="open-url" data-url="https://steamcommunity.com/dev/apikey">去申请 Steam Key ${ic('external', 12)}</button><span class="faint">未开启创意工坊的游戏会自动跳过。</span></div>
          </div>
          <div class="src-opt">
            <div class="src-opt-head"><div><b>VirusTotal API Key</b><small>查毒时额外查询 VirusTotal 云端结果；不填仍会用本机引擎和静态体检。</small></div><span class="pill ${s.hasVtKey ? 'ok' : ''}">${s.hasVtKey ? '已配置' : '未配置'}</span></div>
            <div class="src-input-row"><input id="setKey_virusTotalApiKey" class="input" type="password" placeholder="${s.hasVtKey ? '已保存，输入新 Key 可替换' : '粘贴 VirusTotal API Key'}" autocomplete="off"><button class="btn primary" data-action="save-xi-key" data-key="virusTotalApiKey">保存</button><button class="btn ghost" data-action="xi-test-key" data-kind="virustotal" data-key="virusTotalApiKey">测试</button>${s.hasVtKey ? `<button class="btn ghost" data-action="clear-xi-key" data-key="virusTotalApiKey">清除</button>` : ''}</div>
            <div class="src-opt-foot"><button class="btn small ghost" data-action="open-url" data-url="https://www.virustotal.com/gui/my-apikey">去申请 VirusTotal Key ${ic('external', 12)}</button><span class="faint">${s.hasVtKey ? '已保存 · 尾号 ' + esc(s.vtKeyTail || '****') : '只按文件哈希查询，不上传 Mod 文件。'}</span></div>
          </div>
          <div class="src-opt">
            <div class="src-opt-head"><div><b>GitHub Token</b><small>让 GitHub 搜索返回更多仓库；不填也能搜，只是数量少一些。</small></div><span class="pill ${s.hasGithubToken ? 'ok' : ''}">${s.hasGithubToken ? '已配置' : '未配置'}</span></div>
            <div class="src-input-row"><input id="setKey_githubToken" class="input" type="password" placeholder="${s.hasGithubToken ? '已保存，输入新 Token 可替换' : '粘贴 GitHub Token（ghp_...）'}" autocomplete="off"><button class="btn primary" data-action="save-xi-key" data-key="githubToken">保存</button><button class="btn ghost" data-action="xi-test-key" data-kind="github" data-key="githubToken">测试</button>${s.hasGithubToken ? `<button class="btn ghost" data-action="clear-xi-key" data-key="githubToken">清除</button>` : ''}</div>
            <div class="src-opt-foot"><button class="btn small ghost" data-action="open-url" data-url="https://github.com/settings/tokens">去申请 GitHub Token ${ic('external', 12)}</button><span class="faint">${s.hasGithubToken ? '每款游戏上限 1000 个仓库' : '匿名上限 300 个仓库，够用可不填。'}</span></div>
          </div>
          <div class="src-opt">
            <div class="src-opt-head"><div><b>mod.io API Key</b><small>想搜索 mod.io 上的 Mod 时再填；不填不影响常用站点。</small></div><span class="pill ${s.hasModioKey ? 'ok' : ''}">${s.hasModioKey ? '已配置' : '未配置'}</span></div>
            <div class="src-input-row"><input id="setKey_modioApiKey" class="input" type="password" placeholder="${s.hasModioKey ? '已保存，输入新 Key 可替换' : '粘贴 mod.io API Key'}" autocomplete="off"><button class="btn primary" data-action="save-xi-key" data-key="modioApiKey">保存</button><button class="btn ghost" data-action="xi-test-key" data-kind="modio" data-key="modioApiKey">测试</button>${s.hasModioKey ? `<button class="btn ghost" data-action="clear-xi-key" data-key="modioApiKey">清除</button>` : ''}</div>
            <div class="src-opt-foot"><button class="btn small ghost" data-action="open-url" data-url="https://mod.io/me/access">去申请 mod.io Key ${ic('external', 12)}</button></div>
          </div>
        </div>
      </details>
      <details class="src-more">
        <summary><span><b>同步、翻译术语与诊断（高级）</b><small>自动同步目录、同步中心、术语词典和网络诊断</small></span><span class="src-more-state">一般不用动</span></summary>
        <div class="src-more-body src-utility-body">
          <div class="set-row"><div class="set-label"><b>同步中心</b><small>限速、续传、缓存与离线目录包</small></div><div class="set-ctrl"><button class="btn small primary" data-action="xi-sync-drawer">${ic('cube', 13)} 打开同步中心</button></div></div>
          <div class="set-row"><div class="set-label"><b>自动同步全站 Mod 目录</b><small>自动同步库内游戏与新增游戏的目录</small></div><div class="set-ctrl"><span class="pill ${s.autoSyncCatalog !== false ? 'ok' : 'warn'}">${s.autoSyncCatalog !== false ? '已开启' : '已暂停'}</span><button class="btn small primary" data-action="xi-toggle-autosync">${ic('refresh', 13)} ${s.autoSyncCatalog !== false ? '暂停自动同步' : '开启自动同步'}</button><button class="btn small ghost" data-action="xi-sync-all">${ic('globe', 13)} 立即全库同步</button></div></div>
          <div class="set-row"><div class="set-label"><b>翻译术语词典与术语表</b><small>${xiGlossary().length} 条译文 · ${xiGlossaryTerms().length} 条术语</small></div><div class="set-ctrl"><button class="btn small primary" data-action="xi-glossary-manage">${ic('settings', 13)} 管理术语词典 (${xiGlossaryTerms().length})</button><button class="btn small" data-action="xi-glossary-export" data-format="csv">${ic('download', 13)} 导出 CSV</button><button class="btn small ghost" data-action="xi-glossary-export" data-format="json">${ic('download', 13)} 导出 JSON</button></div></div>
          <div class="set-row"><div class="set-label"><b>来源连通性诊断</b><small>测试各来源响应与耗时</small></div><div class="set-ctrl"><button class="btn small primary" data-action="diagnose-sources" id="diagSourcesBtn">${ic('shield', 13)} 开始诊断</button></div></div>
          <div id="sourceDiagResult">${renderSourceDiagHTML()}</div>
        </div>
      </details>
      <div class="engine-note">Key 只保存在本机；粘贴后先点「保存」，再点「测试」确认可用。</div>
    </section>`;
  }
  if (pane === 'download') {
    return `<section class="set-section"><h3>内置下载引擎</h3><p class="set-desc">内置多连接下载、断点续传与本地缓存。</p>
      <div class="set-card">
        <div class="set-row"><div class="set-label"><b>每个任务连接数</b><small>1–16</small></div><div class="set-ctrl">${[4, 8, 12, 16].map(n => `<button class="btn small ${Number(s.connections) === n ? 'soft' : ''}" data-action="set-connections" data-n="${n}">${n} 连接</button>`).join('')}</div></div>
        <div class="set-row"><div class="set-label"><b>本地缓存</b><small>相同下载链接命中缓存时直接秒传到下载目录${(boot.cache && boot.cache.imgCache) ? '；图片缓存 ' + boot.cache.imgCache.files + ' 张 / ' + fmtBytes(boot.cache.imgCache.bytes) : ''}</small></div><div class="set-ctrl"><button class="btn small" data-action="clear-cache">${ic('trash', 14)} 清空下载与图片缓存</button></div></div>
        <div class="set-row"><div class="set-label"><b>下载目录</b><small>所有完成文件保存在这里</small></div><div class="set-ctrl"><span class="path-box" style="margin:0;flex:1">${esc((boot.cache && boot.cache.downloadsDir) || 'data/downloads')}</span></div></div>
      </div>
      <div class="engine-note">下载任务记录保存在 <code>data/v2/downloads-index.json</code>，重启后可继续未完成任务。</div>
    </section>`;
  }
  if (pane === 'update') {
    const builtinRepo = s.defaultGithubRepo || s.resolvedGithubRepo || '';
    const autoOn = s.autoCheckUpdate !== false;
    return `<section class="set-section"><h3>检查更新与开源</h3><p class="set-desc">GitHub Release 更新与推送设置。</p>
      ${renderUpdateBlock()}
      <div class="set-card" style="margin-top:12px">
        <div class="set-row"><div class="set-label"><b>自动接收更新推送</b><small>启动后与每 4 小时静默检查 GitHub Release；发现新版本会在顶部显示「发现新版本」按钮，并提示一次</small></div><div class="set-ctrl"><button class="btn small ${autoOn ? 'primary' : 'ghost'}" data-action="toggle-auto-update">${autoOn ? '已开启' : '已关闭'}</button></div></div>
        <div class="set-row"><div class="set-label"><b>GitHub 仓库</b><small>${builtinRepo ? '内置仓库：<code>' + esc(builtinRepo) + '</code>' : '填写 <code>owner/repo</code>'} · 当前版本 v${esc(boot.version || '2.3.12')}</small></div><div class="set-ctrl"><input id="setGithubRepo" class="input" value="${escAttr(s.githubRepo || '')}" placeholder="${escAttr(builtinRepo || 'owner/repo')}"><button class="btn small primary" data-action="save-repo-settings">${ic('check', 14)} 保存仓库</button></div></div>
        <div class="set-row"><div class="set-label"><b>开源准备</b><small>已排除密钥、缓存与本机存档</small></div><div class="set-ctrl"><span class="pill ok">MIT 开源</span><span class="pill">GitHub Actions</span></div></div>
      </div>
      <div class="engine-note">下载过程会显示实时进度，完成后自动替换文件并重启 XI MOD；如果自动安装失败，可打开更新目录运行 <code>apply-update.bat</code>。</div>
    </section>`;
  }
  return `<section class="set-section"><h3>XI MOD ${esc(boot.version || '2.3.12')}</h3><p class="set-desc">全游戏 Mod 管理器。</p>
    <div class="set-card">
      <div class="set-row"><div class="set-label"><b>版本</b><small>${esc(boot.version || '2.3.12')}</small></div><div class="set-ctrl"><span class="pill accent">v${esc(boot.version || '2.3.12')}</span><span class="pill">Node 内置服务</span></div></div>
      <div class="set-row"><div class="set-label"><b>署名</b><small>作者 XxxX · 感谢 NO cap</small></div><div class="set-ctrl"><span class="pill accent">XxxX · 感谢 NO cap</span></div></div>
      <div class="set-row"><div class="set-label"><b>反馈邮箱</b><small>问题反馈、反馈日志包请发送到</small></div><div class="set-ctrl"><a class="btn small" href="mailto:3284954548@qq.com">3284954548@qq.com</a></div></div>
      <div class="set-row"><div class="set-label"><b>GitHub Issues</b><small>项目仓库提交 Issue</small></div><div class="set-ctrl"><button class="btn small ghost" data-action="open-url" data-url="https://github.com/XxxX0MZ/XI-MOD/issues">${ic('external', 14)} 打开反馈</button></div></div>
      <div class="set-row"><div class="set-label"><b>主要功能</b><small>游戏库 · Mod 推荐 · 查毒检测 · 风灵月影修改器 · 多语言界面</small></div><div class="set-ctrl"><button class="btn small" data-action="open-discover">${ic('discover', 14)} 去看 Mod 推荐</button></div></div>
            <div class="set-row"><div class="set-label"><b>数据位置</b><small>所有数据仅保存在本机</small></div><div class="set-ctrl"><span class="faint" style="font-size:12px">data/v2/ · data/downloads/</span></div></div>
    </div>
    <div class="engine-note">添加游戏支持本地索引与 Steam 在线搜索；Mod 来源包括 Nexus Mods、Modrinth、Thunderstore、GameBanana、GitHub；CurseForge / mod.io / Steam 工坊需个人 Key。更新需配置 GitHub 仓库并发布 Release。</div>
  </section>`;
}
function renderSourceDiagHTML() {
  if (state.sourceDiagLoading) return `<div class="source-diag-grid">${Array.from({ length: 4 }).map(() => `<div class="source-diag"><div class="sd-top"><span class="sd-dot"></span><b>正在测试…</b></div><small>测试中…</small></div>`).join('')}</div>`;
  const D = state.sourceDiag; if (!D) return `<div class="source-diag-grid">${[['nexus', 'Nexus Mods', '官方 GraphQL（匿名）'], ['thunderstore', 'Thunderstore', '公开 API'], ['curse', 'CurseForge', '需要个人 API Key'], ['moddb', 'ModDB', '网页索引']].map(([k, n, a]) => `<div class="source-diag"><div class="sd-top"><span class="sd-dot"></span><b>${n}</b><span class="pill" style="margin-left:auto">未检测</span></div><small>${a}</small><p>点「开始诊断」测试连通性。</p></div>`).join('')}</div>`;
  return `<div class="source-diag-grid">${(D.sources || []).map(s => { const cls = s.status === 'ok' ? 'ok' : s.status === 'needs_key' ? 'warn' : 'err'; const label = s.status === 'ok' ? '可用' : s.status === 'needs_key' ? '需 Key' : '受阻'; return `<div class="source-diag ${cls}"><div class="sd-top"><span class="sd-dot"></span><b>${esc(s.name)}</b><span class="pill ${cls === 'ok' ? 'ok' : cls === 'warn' ? 'warn' : 'err'}" style="margin-left:auto">${label}</span></div><small>${esc(s.access || '')}${s.ms != null ? ' · ' + s.ms + ' ms' : ''}</small><p>${esc(s.detail || '')}</p></div>`; }).join('')}</div>${D.strategy ? `<p class="faint" style="font-size:10.5px;line-height:1.65;margin:9px 2px 0">${esc(D.strategy)} · 检测于 ${esc(timeAgo(D.checkedAt) || '刚刚')}</p>` : ''}`;
}
async function diagnoseSourcesUI(btn) {
  if (state.sourceDiagLoading) return;
  state.sourceDiagLoading = true; const box = $('#sourceDiagResult'); if (box) box.innerHTML = renderSourceDiagHTML();
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 诊断中…'; }
  try { state.sourceDiag = await api('/api/v2/sources/diagnose'); toast('来源诊断完成', 'ok'); }
  catch (e) { toast('诊断失败：' + e.message, 'err'); state.sourceDiag = null; }
  state.sourceDiagLoading = false; if (btn) { btn.disabled = false; btn.innerHTML = `${ic('shield', 13)} 重新诊断`; }
  const b2 = $('#sourceDiagResult'); if (b2) b2.innerHTML = renderSourceDiagHTML();
}
async function refreshNexusCatalog(btn) {
  if (state.nexusRefreshing) return;
  state.nexusRefreshing = true; if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 正在抓取 Nexus…'; }
  try {
    const r = await api('/api/v2/sources/nexus/refresh', { method: 'POST', body: { top: 24, recent: 8 } });
    state.rec.data = null; state.rec.detail = null; state.progress.data = null;
    await reloadBoot(true);
    toast(`Nexus 目录已刷新：新增/更新 ${r.count} 条`, 'ok');
  } catch (e) { toast('Nexus 刷新失败：' + e.message, 'err'); }
  state.nexusRefreshing = false; if (btn) { btn.disabled = false; btn.innerHTML = `${ic('refresh', 13)} 立即刷新 Nexus 目录`; }
}
async function saveSetting(patch) {
  try { const r = await api('/api/v2/settings', { method: 'POST', body: patch }); boot.settings = r.settings; return true; }
  catch (e) { toast('保存失败：' + e.message, 'err'); return false; }
}
async function toggleBooleanSetting(key) {
  const cur = !!boot.settings[key]; const ok = await saveSetting({ [key]: !cur });
  if (ok) { boot.settings[key] = !cur; if (key === 'reduceMotion') { state.reduceMotion = !cur; document.body.classList.toggle('reduce-motion', state.reduceMotion); } }
  return ok;
}

/* ============================== 添加游戏 / 弹窗 ============================== */
/* ============================== 添加游戏：搜索式游戏选择器（Nexus 风格） ============================== */
function gpState() {
  if (!state.gp) state.gp = { q: '', source: 'all', status: 'all', genre: '', sort: 'smart', page: 1, data: null, itemsByKey: new Map(), loading: false, error: '', seq: 0, detail: null, detailDir: '', detailExe: '', detailBusy: false, timer: null };
  if (!(state.gp.itemsByKey instanceof Map)) state.gp.itemsByKey = new Map();
  return state.gp;
}
function gpNum(n) { const x = Number(n); return Number.isFinite(x) ? x.toLocaleString('en-US') : String(n == null ? '' : n); }
function gpCoverSrc(it) {
  const c = (it && it.cover) || '';
  if (!c) return '';
  if (/^https?:\/\//i.test(c)) return withToken('/api/v2/img?u=' + encodeURIComponent(c));
  return c;
}
function gpInitials(name) {
  const clean = String(name || '?').replace(/[^\p{L}\p{N}\s:]/gu, ' ');
  const words = clean.split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  if (words.length === 1) return Array.from(words[0]).slice(0, 2).join('').toUpperCase();
  return words.slice(0, 3).map(w => Array.from(w)[0] || '').join('').toUpperCase();
}
function gpHue(s) { let h = 0; for (const ch of String(s || '')) h = (h * 31 + ch.codePointAt(0)) % 360; return h; }
function gpPosterHTML(it) {
  const src = gpCoverSrc(it);
  if (src) return `<img class="gp-cover-img" src="${escAttr(src)}" alt="${escAttr((it.short || it.name) + ' 封面')}" loading="lazy" decoding="async" draggable="false">`;
  const h = gpHue(it.name);
  return `<span class="gp-fallback" style="--gph:${h};--gph2:${(h + 46) % 360}"><span class="gp-fb-src">${it.kind === 'steam' ? 'Steam' : (it.kind === 'online' ? 'CheapShark' : 'XI MOD')}</span><b>${esc(gpInitials(it.name))}</b><small>${esc(it.short || it.name)}</small></span>`;
}
function gpBadgeHTML(it) {
  if (it.hidden) return '<span class="gp-badge warn">已移除</span>';
  if (it.inLibrary) return it.installed ? '<span class="gp-badge ok">已安装</span>' : '<span class="gp-badge accent">已在库</span>';
  return '';
}
function gpCardHTML(it) {
  const title = it.short && it.short !== it.name ? it.short : it.name;
  const meta = it.kind === 'online' ? 'CheapShark 商城库' : ([it.year, (it.genres || [])[0]].filter(Boolean).join(' · ') || (it.kind === 'steam' ? 'Steam 商店' : (it.source === 'custom' ? '自定义游戏' : (it.source === 'remote' ? '联网目录游戏' : 'XI MOD 内置目录'))));
  const srcTag = it.kind === 'steam' ? 'Steam' : (it.kind === 'online' ? 'CheapShark' : '');
  return `<button class="gp-card ${it.inLibrary ? 'inlib' : ''} ${it.hidden ? 'removed' : ''}" data-action="gp-open" data-key="${escAttr(it.key)}" title="查看 ${escAttr(it.name)}">
    <span class="gp-poster">${gpPosterHTML(it)}${gpBadgeHTML(it)}${srcTag ? `<span class="gp-src-tag">${srcTag}</span>` : ''}</span>
    <span class="gp-card-body"><b class="gp-card-name">${esc(title)}</b><small class="gp-card-meta">${esc(meta)}</small></span>
  </button>`;
}
function renderGpSide() {
  const side = $('#gpSide'); if (!side) return;
  const G = gpState(); const d = G.data; const ft = (d && d.facets) || {};
  const totals = ft.sourceTotals || {}; const st = ft.status || {}; const genres = ft.genres || [];
  const btn = (action, val, label, count, active, hint) => `<button class="gp-filter ${active ? 'on' : ''}" data-action="${action}" data-val="${escAttr(val)}" title="${escAttr(hint || label)}"><span>${esc(label)}</span><b>${count == null ? '' : esc(gpNum(count))}</b></button>`;
  side.innerHTML = `<div class="gp-side-block"><div class="gp-side-title">游戏来源</div>
      ${btn('gp-source', 'all', '本地游戏 + Steam 搜索', '本地 ' + gpNum(totals.library || totals.all), G.source === 'all', '本地已收录游戏与 Steam 在线搜索')}
      ${btn('gp-source', 'library', '仅看已收录', totals.library, G.source === 'library', '已收录游戏')}
      ${btn('gp-source', 'steam', '仅看 Steam 在线搜索', null, G.source === 'steam', '在线搜索 Steam 商店')}
    </div>
    <div class="gp-side-block"><div class="gp-side-title">库状态</div>
      ${btn('gp-status', 'all', '全部状态', st.all, G.status === 'all')}
      ${btn('gp-status', 'library', '已加入游戏库', st.library, G.status === 'library')}
      ${btn('gp-status', 'installed', '本机已安装', st.installed, G.status === 'installed')}
      ${btn('gp-status', 'notlib', '未加入游戏库', st.notlib, G.status === 'notlib')}
      ${btn('gp-status', 'hidden', '已从库移除', st.hidden, G.status === 'hidden')}
    </div>
    ${genres.length ? `<div class="gp-side-block"><div class="gp-side-title">游戏类型</div>${btn('gp-genre', '', '全部类型', null, !G.genre)}${genres.slice(0, 30).map(g => btn('gp-genre', g.name, g.name, g.count, G.genre === g.name)).join('')}<div class="gp-side-note">类型按已收录游戏的元数据统计。</div></div>` : ''}
    ${G.source === 'steam' ? '<div class="gp-side-note">在线搜索 Steam 商店，最多返回前 10 条匹配。</div>' : '<div class="gp-side-note">本地只列已收录游戏；输入关键词时同时搜索 Steam 商店。</div>'}`;
}
function updateGpHeadSub() {
  const el = $('#gpSub'); if (!el) return;
  const G = gpState(); const d = G.data; const tot = d && d.facets && d.facets.sourceTotals;
  el.textContent = tot
    ? `本地已收录 ${gpNum(tot.library || tot.all)} 款 · 输入名称可在线搜索 Steam 商店`
    : '本地已收录游戏 · 输入名称可在线搜索 Steam 商店';
}
function gpDetailHTML(it) {
  const G = gpState();
  const srcLabel = it.kind === 'online' ? 'CheapShark 商城价格库'
    : it.kind === 'steam' ? ('Steam 商店 App #' + it.steamAppId)
    : (it.source === 'custom' ? '自定义游戏' : (it.source === 'remote' ? '联网目录游戏' : 'XI MOD 内置游戏'));
  const pills = [it.year, ...(it.genres || [])].filter(Boolean).map(x => `<span class="pill">${esc(String(x))}</span>`).join('');
  const poster = `<div class="gp-detail-poster">${gpPosterHTML(it)}${gpBadgeHTML(it)}</div>`;
  if (it.hidden) {
    return `<div class="gp-detail"><button class="btn small ghost gp-back" data-action="gp-back">← 返回搜索结果</button>
      <div class="gp-detail-grid">${poster}<div class="gp-detail-info"><div class="eyebrow">${esc(srcLabel)}</div><h2 class="gp-detail-name">${esc(it.name)}</h2><p class="gp-detail-tag">${esc(it.tagline || '')}</p><div class="gp-detail-pills">${pills}</div>
      <div class="rp-note">已从游戏库隐藏，本机文件与存档未被删除。</div>
      <div class="gp-detail-actions"><button class="btn primary" data-action="xi-game-restore" data-id="${escAttr(it.id)}">${ic('restart', 14)} 恢复到游戏库</button><button class="btn ghost" data-action="gp-back">返回</button></div></div></div></div>`;
  }
  const note = it.kind === 'online'
    ? '当前由 CheapShark 提供条目与封面；加入后可在专题补安装目录与 exe。'
    : it.kind === 'steam'
      ? '包含 Steam 商店封面、类型与年份；加入后可修改安装目录与启动文件。'
      : '加入后可精校目录并同步 Mod。';
  return `<div class="gp-detail"><button class="btn small ghost gp-back" data-action="gp-back">← 返回搜索结果</button>
    <div class="gp-detail-grid">${poster}
      <div class="gp-detail-info">
        <div class="eyebrow">${esc(srcLabel)}</div>
        <h2 class="gp-detail-name">${esc(it.name)}</h2>
        <p class="gp-detail-tag">${esc(it.tagline || '')}</p>
        <div class="gp-detail-pills">${pills}</div>
        <div class="rp-note">${esc(note)}</div>
        <div class="gp-add-form">
          <label class="field-label" for="gpDir">游戏安装目录（可选）</label>
          <div class="gp-dir-row"><input id="gpDir" class="input" value="${escAttr(G.detailDir || '')}" placeholder="粘贴游戏安装目录（可留空）"><button class="btn small" data-action="pick-folder" data-target="#gpDir">${ic('folder', 14)} 浏览</button><button class="btn small primary" data-action="paste-path" data-target="#gpDir">粘贴</button><button class="btn small ghost" data-action="copy-path" data-target="#gpDir">复制</button></div>
          <small class="gp-form-hint">可留空，之后在「路径与适配」补上。${it.kind === 'steam' && it.steamAppId ? ' 已尝试从本机 Steam 库查找目录。' : ''}</small>
          <label class="field-label" for="gpExe" style="margin-top:12px">主 exe 文件名（可选，留空自动识别）</label>
          <input id="gpExe" class="input" value="${escAttr(G.detailExe || '')}" placeholder="例如 game.exe（可留空）">
        </div>
        <div class="gp-detail-actions"><button class="btn primary gp-add-btn" data-action="gp-add-confirm" ${G.detailBusy ? 'disabled' : ''}>${G.detailBusy ? '<span class="spinner" style="width:13px;height:13px"></span> 正在加入…' : ic('plus', 15) + ' 加入游戏库'}</button><button class="btn ghost" data-action="gp-back">返回</button></div>
      </div>
    </div>
  </div>`;
}
function renderGpMain() {
  const main = $('#gpMain'); if (!main) return;
  const G = gpState(); const d = G.data;
  if (G.detail) { main.innerHTML = gpDetailHTML(G.detail); return; }
  if (G.loading && !d) { main.innerHTML = `<div class="gp-loading"><span class="spinner"></span><b>正在搜索游戏…</b></div>`; return; }
  if (G.error) { main.innerHTML = `<div class="empty"><b>搜索失败</b>${esc(G.error)}<div style="margin-top:14px"><button class="btn" data-action="gp-retry">重试</button></div></div>`; return; }
  if (G.source === 'steam' && !G.q.trim()) {
    main.innerHTML = `<div class="gp-prompt"><span class="gp-prompt-ic">${ic('search', 26)}</span><b>搜索 Steam 商店</b><small>${esc((d && d.prompt) || '在上方输入游戏名或粘贴 Steam 商店链接。')}</small><div class="gp-prompt-tags">${['Cyberpunk 2077', 'ELDEN RING', 'Stardew Valley', 'Black Myth: Wukong'].map(x => `<button class="chip" data-action="gp-steam-example" data-q="${escAttr(x)}">${esc(x)}</button>`).join('')}</div></div>`;
    return;
  }
  const items = (d && d.items) || [];
  const total = d ? Number(d.total) || 0 : 0;
  const page = d ? Number(d.page) || 1 : 1; const totalPages = d ? Number(d.totalPages) || 1 : 1;
  const sortOpts = [['smart', '默认排序（已安装 / 已入库优先）'], ['name', '名称 A → Z'], ['name_desc', '名称 Z → A'], ['year', '年份 新 → 旧']];
  const activeBits = [];
  if (G.q) activeBits.push('关键词：' + G.q);
  if (G.status !== 'all') activeBits.push('状态：' + ({ library: '已加入游戏库', installed: '本机已安装', notlib: '未加入游戏库', hidden: '已从库移除' }[G.status] || G.status));
  if (G.genre) activeBits.push('类型：' + G.genre);
  const sq = (d && d.steamQuery) || null;
  let steamNote = '';
  let steamWarn = '';
  if (G.source === 'all' && sq && sq.attempted) {
    if (sq.ok && sq.provider === 'cheapshark') {
      steamWarn = `Steam 商店暂时不可用，已改用 CheapShark 返回 ${gpNum(sq.merged || 0)} 条结果。`;
    } else if (sq.ok) steamNote = `本次命中：本地 ${gpNum(sq.local == null ? Math.max(0, total - (sq.merged || 0)) : sq.local)} 条 + Steam 在线 ${gpNum(sq.merged || 0)} 条`;
    else steamWarn = `在线搜索失败（${sq.error || '网络异常'}），仅显示本地结果。`;
  } else if (G.source === 'steam' && sq && sq.ok && sq.provider === 'cheapshark') {
    steamWarn = `Steam 商店暂时不可用，已改用 CheapShark 返回 ${gpNum(sq.merged || 0)} 条结果。`;
  } else if (G.source === 'all' && G.q) {
    steamNote = '正在同时查询在线游戏库（Steam 优先）…';
  }
  const loadingGrid = `<div class="gp-grid">${Array.from({ length: 12 }).map(() => '<div class="skeleton-card" style="height:250px"></div>').join('')}</div>`;
  main.innerHTML = `<div class="gp-main-head">
      <div class="gp-result-line">${G.loading ? `<b>搜索中…</b> <span>正在查找匹配游戏</span>${activeBits.length ? `<small>${esc(activeBits.join(' · '))}</small>` : ''}` : `<b>${gpNum(total)}</b> <span>款结果</span>${steamNote ? `<small class="gp-steam-note">${esc(steamNote)}</small>` : ''}${activeBits.length ? `<small>${esc(activeBits.join(' · '))}</small>` : ''}`}</div>
      <div class="gp-sort-wrap"><label for="gpSort">排序</label><select id="gpSort" class="input gp-sort">${sortOpts.map(([v, l]) => `<option value="${v}" ${G.sort === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
    </div>
    ${steamWarn ? `<div class="gp-steam-warn">${esc(steamWarn)}</div>` : ''}
    ${G.loading ? loadingGrid : (items.length ? `<div class="gp-grid">${items.map(gpCardHTML).join('')}</div>` : `<div class="empty gp-empty"><b>没有找到匹配的游戏</b>${G.q ? `没有找到和“${esc(G.q)}”匹配的结果，可换英文名 / 简称重试${G.source === 'all' ? '，或粘贴 Steam 商店链接' : ''}。` : '当前筛选条件下没有游戏。'}<div style="margin-top:14px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn small" data-action="gp-reset-filters">重置筛选</button>${G.source !== 'steam' ? `<button class="btn small soft" data-action="gp-source-steam">切到仅看 Steam 在线搜索“${esc(G.q || '')}”</button>` : ''}</div></div>`)}
    ${!G.loading && total > (d ? d.pageSize : 24) ? `<div class="gp-pager"><button class="btn small" data-action="gp-page" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>← 上一页</button><span>第 ${page} / ${totalPages} 页</span><button class="btn small" data-action="gp-page" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>下一页 →</button></div>` : ''}`;
  const sel = $('#gpSort');
  if (sel) sel.addEventListener('change', () => { const S = gpState(); S.sort = sel.value; S.page = 1; S.detail = null; loadGp(); });
}
async function loadGp(force) {
  const G = gpState();
  if (!document.getElementById('gpMain')) return;
  G.loading = true; const seq = ++G.seq;
  renderGpMain();
  const qs = new URLSearchParams({ q: G.q, source: G.source, status: G.status, genre: G.genre, sort: G.sort, page: String(G.page) });
  try {
    const r = await api('/api/v2/games/catalog?' + qs.toString());
    if (seq !== G.seq || !document.getElementById('gpMain')) return;
    G.data = r; G.itemsByKey = new Map((r.items || []).map(x => [x.key, x]));
    G.loading = false; G.error = '';
    renderGpSide(); renderGpMain(); updateGpHeadSub();
  } catch (e) {
    if (seq !== G.seq || !document.getElementById('gpMain')) return;
    G.loading = false; G.error = e && e.message ? e.message : String(e);
    renderGpSide(); renderGpMain();
  }
}
function setGpSource(val) {
  const G = gpState(); if (G.source === val) return;
  G.source = val; G.status = 'all'; G.genre = ''; G.page = 1; G.detail = null; G.data = null; G.error = ''; G.itemsByKey = new Map(); G.detailBusy = false;
  renderGpSide(); renderGpMain(); loadGp();
}
function setGpFilter(patch) {
  const G = gpState(); Object.assign(G, patch); G.page = 1; G.detail = null;
  renderGpSide(); renderGpMain(); loadGp();
}
function openGpDetail(key) {
  const G = gpState(); const it = G.itemsByKey && G.itemsByKey.get(key); if (!it) return;
  if (it.inLibrary) { const id = it.existingId || it.id; closeModal(true); navigate(hashFor('topic', id, 'overview')); return; }
  G.detail = it; G.detailDir = (it.installed && it.path) ? it.path : ''; G.detailExe = ''; G.detailBusy = false;
  renderGpMain();
  if (it.kind === 'steam' && it.steamAppId && !G.detailDir) {
    api('/api/v2/steam/install-dir?appid=' + encodeURIComponent(it.steamAppId)).then(r => {
      if (!r || !r.dir || gpState().detail !== it) return;
      G.detailDir = r.dir; const inp = $('#gpDir'); if (inp && !inp.value.trim()) inp.value = r.dir;
    }).catch(() => {});
  }
}
async function confirmGpAdd() {
  const G = gpState(); const it = G.detail; if (!it || G.detailBusy) return;
  const dir = (($('#gpDir') || {}).value || '').trim(); const exe = (($('#gpExe') || {}).value || '').trim();
  const payload = Object.assign({ id: it.id, name: it.name }, it.addPayload || {});
  if (dir) payload.gameDir = dir;
  if (exe) payload.exeName = exe;
  G.detailBusy = true; renderGpMain();
  try {
    const r = await api('/api/v2/games/add', { method: 'POST', body: payload });
    closeModal(true);
    const name = (r.game && (r.game.short || r.game.name)) || it.name;
    toast('已加入游戏库：' + name, 'ok');
    await reloadBoot(true);
    navigate(hashFor('topic', r.game.id, 'overview'));
  } catch (e) {
    G.detailBusy = false; renderGpMain();
    toast('加入失败：' + (e && e.message ? e.message : String(e)), 'err');
  }
}
function openAddGameModal() {
  const G = gpState();
  Object.assign(G, { q: '', source: 'all', status: 'all', genre: '', sort: 'smart', page: 1, data: null, itemsByKey: new Map(), loading: false, error: '', seq: 0, detail: null, detailDir: '', detailExe: '', detailBusy: false });
  if (G.timer) { clearTimeout(G.timer); G.timer = null; }
  openModal(`<div class="gp-shell">
    <div class="gp-head">
      <div class="gp-heading"><div class="eyebrow">ADD A GAME · XI MOD</div><h3 class="gp-title">搜索游戏</h3><p class="gp-sub" id="gpSub">搜索本地游戏索引，支持在线搜索 Steam 商店</p></div>
      <div class="gp-search-wrap"><span class="gp-search-ic">${ic('search', 16)}</span><input id="gpQ" class="gp-search-input" autocomplete="off" placeholder="输入游戏名（中文/英文/简称）或粘贴 Steam 商店链接"><button class="btn primary small" data-action="gp-search-go">${ic('search', 14)} 搜索</button></div>
      <button class="modal-close" data-action="close-modal">${ic('x', 16)}</button>
    </div>
    <div class="gp-layout"><aside class="gp-side" id="gpSide"></aside><main class="gp-main" id="gpMain"><div class="gp-loading"><span class="spinner"></span><b>正在加载游戏目录…</b></div></main></div>
  </div>`, { picker: true });
  const inp = $('#gpQ');
  if (inp) {
    inp.value = G.q;
    inp.focus();
    inp.addEventListener('input', () => {
      if (G.timer) clearTimeout(G.timer);
      const delay = G.source === 'steam' ? 560 : (G.source === 'all' ? 420 : 190);
      G.timer = setTimeout(() => {
        const v = inp.value.trim(); if (v === G.q && G.data) return;
        G.q = v; G.page = 1; G.detail = null; G.error = '';
        loadGp();
      }, delay);
    });
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); if (G.timer) clearTimeout(G.timer); G.q = inp.value.trim(); G.page = 1; G.detail = null; G.error = ''; loadGp(true); }
    });
  }
  renderGpSide(); renderGpMain(); loadGp();
}
function confirmRemoveGame(id, name, builtin) {
  if (!id) return;
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · LIBRARY</div><h3 class="modal-title">从游戏库移除「${esc(name || id)}」？</h3><p class="modal-sub">只从游戏库移除，不删除本机文件与存档。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body"><div class="rp-note">可在「添加游戏 → 已从库移除」中恢复。</div></div>
    <div class="modal-foot"><span class="grow"></span><button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" data-action="xi-game-remove-confirm" data-id="${escAttr(id)}" data-name="${escAttr(name || id)}">${ic('trash', 14)} 确认从库中移除</button></div>`, { wide: true });
}
function uninstallPlanBodyHTML(plan, id, name) {
  const running = plan.runningProcess ? `<div class="calib-banner" style="margin-bottom:12px"><span class="cb-icon">${ic('warn', 18)}</span><div class="grow"><b>游戏正在运行（${esc(plan.runningProcess)}）</b><small>请先退出游戏，再重新打开卸载窗口。</small></div></div>` : '';
  const dirLine = plan.gameDir ? `<div class="rp-note" style="word-break:break-all">安装目录：${esc(plan.gameDir)}</div>` : '';
  const destructive = plan.method === 'directory' ? `<div class="calib-banner" style="margin-bottom:12px"><span class="cb-icon">${ic('warn', 18)}</span><div class="grow"><b>将直接删除整个游戏目录，无法恢复</b><small>XI MOD 的存档备份不会被删除；卸载器不会进回收站。</small></div></div>` : '';
  const extra = plan.method === 'steam' ? `<div class="rp-note">Steam AppID：${esc(String(plan.appid || ''))}</div>` : (plan.method === 'registry' && plan.registryName ? `<div class="rp-note">卸载项：${esc(plan.registryName)}${plan.version ? ' · ' + esc(plan.version) : ''}</div>` : '');
  return `${running}${destructive}<div class="rp-note" style="font-size:12.5px;line-height:1.75;color:var(--ink)">${esc(plan.description || '')}</div>${dirLine}${extra}`;
}
function uninstallPlanFootHTML(plan, id, name) {
  if (plan.runningProcess) return `<span class="grow"></span><button class="btn ghost" data-action="close-modal">关闭</button>`;
  if (!plan.canUninstall) return `<span class="grow"></span><button class="btn ghost" data-action="close-modal">取消</button><button class="btn ghost" data-action="xi-game-remove" data-id="${escAttr(id)}" data-name="${escAttr(name)}">${ic('trash', 14)} 仅从库中移除</button>`;
  const label = plan.method === 'steam' ? '打开 Steam 卸载' : (plan.method === 'registry' ? '运行官方卸载程序' : '删除游戏目录');
  const cls = plan.method === 'directory' ? 'btn danger' : 'btn primary';
  return `<span class="grow"></span><button class="btn ghost" data-action="close-modal">取消</button><button class="${cls}" data-action="xi-game-uninstall-confirm" data-id="${escAttr(id)}" data-name="${escAttr(name)}" data-method="${escAttr(plan.method)}">${ic('trash', 14)} ${label}</button>`;
}
async function confirmUninstallGame(id, name) {
  if (!id) return;
  openModal(`<div class="modal-head"><div><div class="eyebrow">XI MOD · UNINSTALL</div><h3 class="modal-title">卸载「${esc(name || id)}」？</h3><p class="modal-sub">卸载会删除本机游戏文件，存档备份不会被 XI MOD 删除。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body" id="xiUninstallBody"><div class="scan-loading"><span class="spinner"></span><b>正在检查卸载方式</b><small>查找 Steam 清单与系统登记的官方卸载程序。</small></div></div>
    <div class="modal-foot" id="xiUninstallFoot"><span class="grow"></span><button class="btn ghost" data-action="close-modal">取消</button></div>`, { wide: true });
  try {
    const plan = await api('/api/v2/games/' + encodeURIComponent(id) + '/uninstall-info');
    const b = $('#xiUninstallBody'), f = $('#xiUninstallFoot');
    if (!b || !f) return;
    b.innerHTML = uninstallPlanBodyHTML(plan, id, name);
    f.innerHTML = uninstallPlanFootHTML(plan, id, name);
  } catch (e) {
    const b = $('#xiUninstallBody'); if (b) b.innerHTML = `<div class="calib-banner"><span class="cb-icon">${ic('warn', 18)}</span><div class="grow"><b>读取卸载信息失败</b><small>${esc(e.message || String(e))}</small></div></div>`;
  }
}
async function doRestoreGame(id) {
  if (!id) return;
  try { const r = await api('/api/v2/games/restore', { method: 'POST', body: { gameId: id } }); const wasOpen = !$('#modalRoot').classList.contains('hidden'); await reloadBoot(true); if (state.nav === 'library' && !wasOpen) await render(); toast(`已恢复「${(r.game && (r.game.short || r.game.name)) || id}」到游戏库`, 'ok'); if (wasOpen) { await openAddGameModal(); if (state.nav === 'library') await render(); } }
  catch (e) { toast('恢复失败：' + e.message, 'err'); }
}
function normalizePastedPath(raw) {
  let s = String(raw == null ? '' : raw).replace(/\r\n?/g, '\n').trim();
  s = (s.split('\n').map(x => x.trim()).find(Boolean) || '');
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) s = s.slice(1, -1).trim();
  s = s.replace(/^file:\/\/\//i, '');
  return s;
}
async function readClipboardPath() {
  let lastErr = '';
  try { const r = await api('/api/clipboard', { method: 'POST', body: { action: 'read' } }); if (r && typeof r.text === 'string') return r.text; }
  catch (e) { lastErr = e.message || String(e); }
  try { if (navigator.clipboard && navigator.clipboard.readText) return await navigator.clipboard.readText(); }
  catch (e) { lastErr = lastErr || e.message || String(e); }
  throw new Error('无法读取剪贴板，请点击输入框后按 Ctrl+V 粘贴' + (lastErr ? '（' + lastErr + '）' : ''));
}
async function writeClipboardText(text) {
  let lastErr = '';
  try { const r = await api('/api/clipboard', { method: 'POST', body: { action: 'write', text: String(text) } }); if (r && r.ok) return true; }
  catch (e) { lastErr = e.message || String(e); }
  try { if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(String(text)); return true; } }
  catch (e) { lastErr = lastErr || e.message || String(e); }
  throw new Error('无法写入剪贴板' + (lastErr ? '：' + lastErr : ''));
}
async function pastePathIntoInput(targetSel, btn) {
  const el = $(targetSel);
  if (!el) { toast('找不到要粘贴的输入框', 'err'); return; }
  const old = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span>'; }
  try {
    const raw = await readClipboardPath();
    const p = normalizePastedPath(raw);
    if (!p) { toast('剪贴板里没有可粘贴的路径', 'warn'); return; }
    el.value = p; el.dispatchEvent(new Event('input', { bubbles: true })); el.focus();
    const err = $('#saveDirErr'); if (err) err.textContent = '';
    toast('已粘贴路径：' + p, 'ok');
  } catch (e) { toast(e.message || String(e), 'err'); }
  finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}
async function copyPathFrom(targetSelOrValue, btn) {
  let text = '';
  if (targetSelOrValue && targetSelOrValue.startsWith('#')) { const el = $(targetSelOrValue); text = el ? String(el.value || '').trim() : ''; }
  else text = String(targetSelOrValue || '').trim();
  if (!text) { toast('这里没有可复制的路径', 'warn'); return; }
  const old = btn ? btn.innerHTML : '';
  try {
    await writeClipboardText(text);
    if (btn) { btn.innerHTML = '已复制'; setTimeout(() => { try { if (btn.isConnected) btn.innerHTML = old; } catch {} }, 1100); }
    toast('已复制路径：' + text, 'ok');
  } catch (e) { toast('复制失败：' + (e.message || e), 'err'); }
}
async function pickIntoInput(kind, targetSel, btn) {
  if (state.pickBusy) return;
  state.pickBusy = true;
  const oldHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 请选择…'; }
  try {
    const body = { kind };
    if (kind === 'folder' && targetSel) { const curEl = $(targetSel); const curVal = curEl ? normalizePastedPath(curEl.value || '') : ''; if (curVal) body.initial = curVal; }
    const r = await api('/api/pick', { method: 'POST', body });
    const p = r.paths && r.paths[0];
    if (p) { const el = $(targetSel); if (el) { el.value = p; el.dispatchEvent(new Event('input', { bubbles: true })); const err = $('#saveDirErr'); if (err) err.textContent = ''; } toast('已选择：' + p, 'ok'); }
  } catch (e) { toast('选择失败：' + e.message, 'err'); }
  finally { state.pickBusy = false; if (btn) { btn.disabled = false; btn.innerHTML = oldHtml; } }
}
function openSaveDirModal(gameId, presetPath) {
  const g = gameById(gameId) || (state.topic && state.topic.game) || {};
  const cur = presetPath || ((g.saveDirs || [])[0]) || '';
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">SAVE FOLDER</div><h3 class="modal-title">指定存档目录</h3><p class="modal-sub">可直接粘贴路径；点「浏览…」打开的窗口顶部地址栏也能粘贴或复制路径。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body">
      <label class="field-label" for="saveDirInput">存档文件夹路径</label>
      <div class="path-input-row"><input id="saveDirInput" class="input" value="${escAttr(cur)}" autocomplete="off" spellcheck="false" placeholder="粘贴路径，如 E:\\vodka\\data\\<账号ID>\\saves 或 C:\\Users\\你\\Documents\\Rockstar Games\\GTA VI"><button class="btn small primary" data-action="paste-path" data-target="#saveDirInput">粘贴</button><button class="btn small" data-action="pick-into-input" data-kind="folder" data-target="#saveDirInput">${ic('folder', 14)} 浏览…</button><button class="btn small ghost" data-action="copy-path" data-target="#saveDirInput">复制</button></div>
      <div id="saveDirErr" style="margin-top:8px;min-height:17px;font-size:12px;color:#ff8a8a"></div>
      <div class="path-box">可粘贴 <b>...\\saves</b> 文件夹，或粘贴它的上一级 <b>...\\data\\&lt;账号ID&gt;</b>，保存时会自动识别 saves 子目录。这个游戏没有存档时，请先运行游戏生成一次存档。</div>
    </div>
    <div class="modal-foot"><button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" data-action="save-save-dir" data-id="${escAttr(gameId || g.id || 'gta6')}">保存并使用</button></div>`);
}
async function saveSaveDirFromModal(gameId, btn) {
  const inp = $('#saveDirInput'); const errEl = $('#saveDirErr');
  let p = normalizePastedPath(inp ? inp.value : '');
  if (!p) { if (errEl) errEl.textContent = '请先粘贴或输入存档文件夹的完整路径'; if (inp) inp.focus(); return; }
  if (!/^[A-Za-z]:[\\/]|^\\\\/.test(p)) { if (errEl) errEl.textContent = '请输入 Windows 绝对路径，例如 D:\\GTA6 或 C:\\Users\\你\\Documents\\Rockstar Games\\GTA VI'; if (inp) inp.focus(); return; }
  if (inp) inp.value = p;
  const old = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:13px;height:13px"></span> 正在检查…'; }
  try {
    const r = await api('/api/v2/games/' + encodeURIComponent(gameId) + '/config', { method: 'POST', body: { saveDir: p } });
    const saved = (r && r.override && r.override.saveDir) || p;
    closeModal(true);
    toast('存档目录已保存：' + saved, 'ok');
    await reloadBoot(true);
    await refreshTopicOnly();
  } catch (e) {
    if (errEl) errEl.textContent = e.message || String(e);
    toast('保存失败：' + (e.message || e), 'err');
    if (btn) { btn.disabled = false; btn.innerHTML = old; }
    return;
  }
}
async function pickNative(kind, targetSel, btn) {
  if (state.pickBusy) return;
  state.pickBusy = true;
  const oldHtml = btn ? btn.innerHTML : '';
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 请选择…'; }
  try {
    const body = { kind };
    if (kind === 'folder' && targetSel) { const curEl = $(targetSel); const curVal = curEl ? normalizePastedPath(curEl.value || '') : ''; if (curVal) body.initial = curVal; }
    const r = await api('/api/pick', { method: 'POST', body });
    const p = r.paths && r.paths[0];
    if (p) {
      const el = $(targetSel); if (el) { el.value = p; el.dispatchEvent(new Event('input', { bubbles: true })); }
      toast('已选择：' + p, 'ok');
    }
  } catch (e) { toast('选择失败：' + e.message, 'err'); }
  finally {
    state.pickBusy = false;
    if (btn) { btn.disabled = false; btn.innerHTML = oldHtml; }
  }
}

/* ============================== 本机游戏扫描（2.0.2） ============================== */
const SCAN_SOURCE_LABEL = { steam: 'Steam', 'steam-dir': 'Steam 目录', epic: 'Epic', wegame: 'WeGame', local: '本机', registry: '注册表' };
function scanItemCoverHTML(it) {
  const src = it.cover || '';
  const ini = String(it.short || it.name || '?').slice(0, 2).toUpperCase();
  return `<span class="scan-cover" style="--sc:${escAttr((it.palette && it.palette.primary) || 'var(--g-primary)')}">${src ? `<img src="${escAttr(src)}" alt="" loading="lazy" onerror="this.style.display='none'">` : ''}<b>${esc(ini)}</b></span>`;
}
function renderScanModalHTML() {
  if (state.scanScanning) return `<div class="modal-head"><div><h3 class="modal-title">本机游戏扫描</h3><p class="modal-sub">正在检查 Steam 多库、Epic、WeGame、Riot/腾讯游戏与 Windows 注册表…</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body"><div class="scan-loading"><span class="spinner"></span><b>正在扫描本机已安装游戏</b><small>读取目录与可执行文件信息，不启动游戏。</small></div></div>`;
  if (state.scanError) return `<div class="modal-head"><div><h3 class="modal-title">本机游戏扫描</h3><p class="modal-sub">扫描失败</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="scan-loading"><b>${esc(state.scanError)}</b><small>请确认本地服务正常运行后重试。</small></div></div><div class="modal-foot"><button class="btn ghost" data-action="close-modal">关闭</button><button class="btn primary" data-action="scan-local">${ic('refresh', 15)} 重新扫描</button></div>`;
  const items = state.scanCandidates || [];
  const selected = new Set(state.scanSelected || []);
  if (!items.length) return `<div class="modal-head"><div><h3 class="modal-title">本机游戏扫描</h3><p class="modal-sub">没有发现可添加的游戏</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="scan-loading"><b>没有找到新的游戏</b><small>可在「添加游戏」中搜索并手动添加。</small></div></div><div class="modal-foot"><button class="btn ghost" data-action="close-modal">关闭</button></div>`;
  const addable = items.filter(x => !x.alreadyInLibrary).length;
  const pickNew = items.filter(it => !it.alreadyInLibrary && selected.has(it.key)).length;
  const pickAll = addable > 0 && pickNew === addable;
  const rows = items.map(it => {
    const on = selected.has(it.key);
    return `<button class="scan-item ${it.alreadyInLibrary ? 'disabled' : ''} ${on ? 'on' : ''}" data-action="scan-toggle" data-key="${escAttr(it.key)}" ${it.alreadyInLibrary ? 'disabled' : ''} title="${escAttr(it.gameDir)}">
      ${scanItemCoverHTML(it)}
      <span class="scan-item-main"><b>${esc(it.short || it.name)} ${it.name && it.short && it.name !== it.short ? `<small>${esc(it.name)}</small>` : ''}</b><small class="scan-path">${esc(it.gameDir)}${it.exeRel ? ' · ' + esc(it.exeRel) : ''}</small></span>
      <span class="scan-item-side"><span><span class="site-badge ${it.source === 'steam' || it.source === 'steam-dir' ? 'github' : ''}">${esc(SCAN_SOURCE_LABEL[it.source] || it.source)}</span>${it.sizeBytes ? `<small>${it.sizeBytes >= 1073741824 ? (it.sizeBytes / 1073741824).toFixed(1) + ' GB' : Math.round(it.sizeBytes / 1048576) + ' MB'}</small>` : ''}</span>${it.alreadyInLibrary ? `<span class="pill ok">已在库${it.existingName ? ' · ' + esc(it.existingName) : ''}</span>` : `<span class="scan-check">${on ? ic('check', 13) : ''}</span>`}</span>
    </button>`;
  }).join('');
  return `<div class="modal-head"><div><h3 class="modal-title">本机游戏扫描</h3><p class="modal-sub">发现 ${items.length} 款游戏，其中 <b>${addable}</b> 款可加入游戏库。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
    <div class="modal-body"><div class="scan-summary"><span>${ic('shield', 14)} 只读扫描</span><span class="grow"></span>${addable === 0 ? '<span class="pill ok">全部已在库</span>' : `<button class="btn ghost small" data-action="scan-select-all">${pickAll ? '取消全选' : '全选可添加'}</button>`}</div><div class="scan-list">${rows}</div></div>
    <div class="modal-foot"><span class="scan-count">已选 <b>${pickNew}</b> 款</span><span class="grow"></span><button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" data-action="scan-add-games" ${pickNew === 0 || state.scanRunning ? 'disabled' : ''}>${state.scanRunning ? '<span class="spinner" style="width:13px;height:13px"></span> 正在入库' : ic('plus', 15) + ' 添加选中 ' + pickNew + ' 款到游戏库'}</button></div>`;
}
function renderScanModal() { if (!$('#modalRoot') || $('#modalRoot').classList.contains('hidden')) return; openModal(renderScanModalHTML(), { wide: true }); }
async function openScanLocalModal() {
  state.scanScanning = true; state.scanError = ''; state.scanCandidates = []; state.scanSelected = []; state.scanRunning = false;
  openModal(renderScanModalHTML(), { wide: true });
  try {
    const r = await api('/api/v2/games/scan-local', { method: 'POST', body: {} });
    state.scanCandidates = r.items || [];
    state.scanSelected = state.scanCandidates.filter(x => !x.alreadyInLibrary).map(x => x.key);
  } catch (e) { state.scanError = e.message || '扫描失败'; state.scanCandidates = []; }
  state.scanScanning = false;
  renderScanModal();
}
async function addScannedGames() {
  if (state.scanRunning) return;
  const selected = new Set(state.scanSelected || []);
  const picks = (state.scanCandidates || []).filter(x => !x.alreadyInLibrary && selected.has(x.key));
  if (!picks.length) { toast('请先勾选要添加的游戏', 'err'); return; }
  state.scanRunning = true; renderScanModal();
  let added = 0, failed = [];
  for (const it of picks) {
    try {
      const payload = { id: it.id, name: it.name, short: it.short, tagline: it.tagline, genres: it.genres, year: it.year, cover: it.cover || '', palette: it.palette || undefined, gameDir: it.gameDir, exeRel: it.exeRel ? [it.exeRel] : [], steamAppId: it.steamAppId || null, sources: it.sources || {}, sizeBytes: it.sizeBytes || 0, scannedFrom: it.source };
      const r = await api('/api/v2/games/add', { method: 'POST', body: payload });
      added++;
      const cur = (state.scanCandidates || []).find(x => x.key === it.key);
      if (cur) { cur.alreadyInLibrary = true; cur.existingId = r.game.id; cur.existingName = r.game.short || r.game.name; }
    } catch (e) { failed.push((it.short || it.name) + '：' + e.message); }
  }
  state.scanRunning = false;
  await reloadBoot(true);
  if (state.nav === 'library') { const v = $('#view'); if (v) v.innerHTML = renderLibraryHTML(); afterLibraryRender(); }
  if (added) {
    if (failed.length) { toast(`已添加 ${added} 款，失败 ${failed.length} 款`, 'ok'); renderScanModal(); }
    else { closeModal(); toast(`已把 ${added} 款本机游戏加入游戏库`, 'ok'); }
  } else { toast('没有添加新游戏' + (failed[0] ? '：' + failed[0] : ''), 'err'); renderScanModal(); }
}

/* ============================== 命令面板 ============================== */
function buildPaletteItems(q) {
  q = (q || '').trim().toLowerCase();
  const items = [];
  const navs = [['library', '游戏库', 'library'], ['discover', 'Mod 浏览', 'discover'], ['downloads', '下载与任务', 'downloads'], ['ai', 'AI 助手', 'ai'], ['settings', '设置', 'settings']];
  navs.forEach(([k, label, icon]) => { if (!q || label.toLowerCase().includes(q)) items.push({ sec: '跳转', label, sub: '页面', icon, run: () => navigate('#/' + k) }); });
  const games = boot.games.filter(g => !q || gameSearchText(g).includes(q)).slice(0, q ? 6 : 5);
  games.forEach(g => items.push({ sec: '游戏', label: '打开 ' + (g.short || g.name), sub: g.installed ? '已安装' : '未安装', icon: 'cube', run: () => navigate(hashFor('topic', g.id, 'overview')) }));
  (state.paletteMods || []).forEach(it => {
    const title = it.title || it.name || 'Mod';
    items.push({ sec: '库内 Mod', label: title, sub: (it.author || '社区') + ' · ' + (it.category || '其他'), icon: 'cube', run: () => { state.rec.q = ''; state.rec.page = 1; state.rec.tab = 'lib'; state.rec.selectedId = it.id; navigate('#/discover').then(() => { setTimeout(() => openModDetail(it.id), 220); }); } });
  });
  if (q) items.push({ sec: '搜索', label: `在库内推荐搜索：“${q}”`, sub: '本机 Mod 库', icon: 'search', run: () => { state.rec.tab = 'lib'; state.rec.q = q; state.rec.page = 1; state.rec.selectedId = ''; navigate('#/discover'); } });
  if (q) items.push({ sec: '搜索', label: `在全网四站搜索：“${q}”`, sub: 'Nexus / ModDB / CurseForge / Thunderstore', icon: 'search', run: () => { state.rec.tab = 'web'; state.discover.q = q; state.discover.data = null; navigate('#/discover'); setTimeout(() => { const inp = $('#discQ'); if (inp) inp.value = q; loadDiscover(); }, 80); } });
  if (state.gameId) {
    const g = gameById(state.gameId) || (state.topic && state.topic.game);
    if (g) {
      if (!q || '启动 游戏 launch'.includes(q)) items.push({ sec: '当前游戏', label: '启动 ' + (g.short || g.name), sub: 'App 内启动', icon: 'play', run: () => launchGame(g.id) });
      if (!q || '精校 calibration'.includes(q)) items.push({ sec: '当前游戏', label: '按需精校 ' + (g.short || g.name), sub: '现场探测', icon: 'shield', run: () => runCalibration(g.id) });
    }
  }
  if (!q || '精校 calibrate'.includes(q)) items.push({ sec: '命令', label: '按需精校当前游戏', sub: '首次配置时使用', icon: 'shield', run: () => { if (state.gameId) runCalibration(state.gameId); else toast('先打开一款游戏的专题页'); } });
  if (!q || '刷新 catalog 更新 游戏'.includes(q)) items.push({ sec: '命令', label: '联网刷新游戏目录', sub: '拉取更新源', icon: 'refresh', run: () => doRefreshManifest() });
  if (!q || '添加 游戏 add'.includes(q)) items.push({ sec: '命令', label: '添加游戏到游戏库', sub: '搜索已收录游戏 / Steam 商店', icon: 'plus', run: () => openAddGameModal() });
  if (!q || '扫描 本机 游戏 scan'.includes(q)) items.push({ sec: '命令', label: '扫描本机游戏并加入库', sub: 'Steam / Epic / WeGame / 注册表', icon: 'search', run: () => openScanLocalModal() });
  if (!q || '减少动画 motion'.includes(q)) items.push({ sec: '命令', label: '切换「减少动画」', sub: state.reduceMotion ? '当前开启' : '当前关闭', icon: 'settings', run: async () => { const ok = await toggleBooleanSetting('reduceMotion'); if (ok) toast('已' + (state.reduceMotion ? '开启' : '关闭') + '减少动画'); await render(); } });
  return items;
}
function openPalette() {
  state.paletteOpen = true; state.paletteQuery = ''; state.paletteIndex = 0;
  state.paletteItems = buildPaletteItems('');
  const root = $('#paletteRoot');
  root.innerHTML = `<div class="modal-backdrop" data-action="close-palette"></div><div class="palette" role="dialog" aria-modal="true"><div class="palette-input">${ic('search', 18)}<input id="paletteInput" placeholder="搜索游戏、Mod，或输入命令…" autocomplete="off" spellcheck="false"><kbd>ESC</kbd></div><div class="palette-list" id="paletteList"></div></div>`;
  root.classList.remove('hidden'); root.setAttribute('aria-hidden', 'false');
  renderPaletteList();
  const inp = $('#paletteInput'); if (inp) { inp.focus(); let timer = null; inp.addEventListener('input', () => { state.paletteQuery = inp.value; state.paletteIndex = 0; state.paletteItems = buildPaletteItems(state.paletteQuery); renderPaletteList(); clearTimeout(timer); const q = state.paletteQuery.trim(); if (q.length >= 2) timer = setTimeout(() => fetchPaletteMods(q), 180); else { state.paletteMods = []; } }); }
}
async function fetchPaletteMods(q) {
  const seq = ++state.paletteSeq;
  try {
    const r = await api('/api/v2/recommend?' + new URLSearchParams({ q, game: '', pageSize: '6', page: '1', sort: 'hot' }).toString());
    if (seq !== state.paletteSeq || !state.paletteOpen) return;
    state.paletteMods = (r.items || []).slice(0, 6);
    state.paletteItems = buildPaletteItems(state.paletteQuery);
    renderPaletteList();
  } catch (e) { state.paletteMods = []; }
}
function closePalette() { const root = $('#paletteRoot'); if (root) { root.classList.add('hidden'); root.setAttribute('aria-hidden', 'true'); root.innerHTML = ''; } state.paletteOpen = false; state.paletteMods = []; }
function renderPaletteList() {
  const list = $('#paletteList'); if (!list) return;
  const items = state.paletteItems || [];
  if (!items.length) { list.innerHTML = `<div class="palette-sec">没有匹配的命令或游戏</div><div style="padding:14px 12px;color:var(--muted);font-size:12.5px">换个关键词试试，或直接回车搜索 Mod。</div>`; return; }
  let html = ''; let lastSec = '';
  items.forEach((it, i) => {
    if (it.sec !== lastSec) { html += `<div class="palette-sec">${esc(it.sec)}</div>`; lastSec = it.sec; }
    html += `<button class="cmd-item ${i === state.paletteIndex ? 'active' : ''}" data-action="palette-run" data-index="${i}"><span class="ci">${ic(it.icon, 15)}</span><span>${esc(it.label)}</span><small>${esc(it.sub || '')}</small></button>`;
  });
  list.innerHTML = html;
}
function runPaletteIndex(i) {
  const it = (state.paletteItems || [])[i]; if (!it) return;
  closePalette(); try { const r = it.run(); if (r && r.catch) r.catch(e => toast(e.message, 'err')); } catch (e) { toast(e.message, 'err'); }
}

async function doRefreshManifest() {
  toast('正在检查游戏目录更新源…');
  try {
    const r = await api('/api/v2/games/refresh', { method: 'POST', body: {} });
    toast(`游戏目录已更新：新增 ${r.added} 款，更新 ${r.updated} 款，共 ${r.total} 款`, 'ok');
    await reloadBoot(true); await render();
  } catch (e) { toast(e.message, 'err'); }
}
async function saveAdapter(gameId) {
  const gameDir = ($('#adGameDir') || {}).value || '';
  const loaderDir = ($('#adLoaderDir') || {}).value || '';
  const saveDir = ($('#adSaveDir') || {}).value || '';
  const launchExe = ($('#adLaunchExe') || {}).value || '';
  try {
    await api('/api/v2/games/' + encodeURIComponent(gameId) + '/config', { method: 'POST', body: { gameDir: gameDir.trim(), loaderDir: loaderDir.trim(), saveDir: saveDir.trim(), launchExe: launchExe.trim() } });
    toast('路径与适配已保存', 'ok'); await reloadBoot(true);
    state.topic = null; await renderTopic();
  } catch (e) { toast('保存失败：' + e.message, 'err'); }
}
function pickSaveDir(gameId) { return openSaveDirModal(gameId); }
async function backupSavesFor(gameId) {
  try {
    const r = await api('/api/v2/games/' + encodeURIComponent(gameId) + '/saves/backup', { method: 'POST', body: {} });
    toast('存档备份完成：' + (r.backup ? r.backup.name : ''), 'ok');
    await refreshTopicOnly();
  } catch (e) { toast('备份失败：' + e.message, 'err'); }
}
/* ============================== 2.0.2 封面 / 来源 / 对比度 / 存档还原 ============================== */
function openCoverSourceModal(id) {
  const g = gameById(id) || (state.topic && state.topic.game && state.topic.game.id === id ? state.topic.game : null);
  if (!g) return;
  const credit = (boot.coverCredits || {})[id];
  const pref = (boot.coverPrefs || {})[id] || {};
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">COVER SOURCE</div><h3 class="modal-title">${esc(g.short || g.name)} · 封面来源</h3><p class="modal-sub">封面来源与授权说明。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
  <div class="modal-body"><div class="cover-source-card"><div class="cover-source-thumb"><img src="${escAttr(gameCoverSrc(g, { noRaw: true }))}" alt=""></div><div class="grow"><b>${esc((credit && credit.source) || (g.source === 'custom' ? '用户添加游戏时提供的封面' : g.source === 'remote' ? '远程游戏目录清单提供的封面' : '内置封面'))}</b><small>${esc((credit && credit.license) || '版权归原游戏发行商或素材作者所有；仅用于游戏库内的封面展示。')}</small>${pref.custom ? '<div class="pill warn" style="margin-top:8px">当前使用自定义封面 URL</div>' : ''}</div></div></div>
  <div class="modal-foot">${credit && credit.url ? `<button class="btn" data-action="open-url" data-url="${escAttr(credit.url)}">${ic('external', 14)} 打开官方页面</button>` : ''}<button class="btn primary" data-action="close-modal">知道了</button></div>`);
}
function openCoverCreditsModal() {
  const rows = (boot.games || []).map(g => { const c = (boot.coverCredits || {})[g.id]; return `<div class="credit-row"><div class="credit-thumb"><img src="${escAttr(gameCoverSrc(g, { noRaw: true }))}" alt=""></div><div class="grow"><b>${esc(g.short || g.name)}</b><small>${esc((c && c.source) || (g.source === 'custom' ? '用户添加时提供的封面' : g.source === 'remote' ? '远程清单提供的封面' : '内置封面'))}</small><small class="faint">${esc((c && c.license) || '仅用于游戏库封面展示，版权归原权利人所有。')}</small></div>${c && c.url ? `<button class="btn small ghost" data-action="open-url" data-url="${escAttr(c.url)}">${ic('external', 13)} 官方页</button>` : ''}</div>`; }).join('');
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">COVER CREDITS & LICENSES</div><h3 class="modal-title">封面来源与许可</h3><p class="modal-sub">内置游戏封面来源与版权说明。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><div class="credit-list">${rows}</div></div><div class="modal-foot"><button class="btn primary" data-action="close-modal">关闭</button></div>`, { xwide: true });
}
function openCoverEditor(id) {
  const g = gameById(id) || (state.topic && state.topic.game && state.topic.game.id === id ? state.topic.game : null);
  if (!g) return;
  const pref = (boot.coverPrefs || {})[id] || {};
  state.coverEdit = { id, pos: pref.pos || '50% 50%', zoom: Number(pref.zoom) || 100, custom: pref.custom || '' };
  const raw = g.coverRaw || gameCoverSrc(g, { noRaw: true });
  const posList = [['0% 0%', '左上'], ['50% 0%', '上'], ['100% 0%', '右上'], ['0% 50%', '左'], ['50% 50%', '居中'], ['100% 50%', '右'], ['0% 100%', '左下'], ['50% 100%', '下'], ['100% 100%', '右下']];
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">COVER FOCAL EDITOR</div><h3 class="modal-title">调整封面 · ${esc(g.short || g.name)}</h3><p class="modal-sub">拖动焦点或输入封面 URL，保存后同步卡片与专题页。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
  <div class="modal-body"><div class="ce-grid">
    <div class="ce-preview-col"><div class="ce-frame"><img id="ceImg" class="cover-img" src="${escAttr(state.coverEdit.custom || raw)}" alt="封面预览" style="object-position:${escAttr(state.coverEdit.pos)};transform:scale(${state.coverEdit.zoom / 100})"></div><small class="faint">3 : 4 卡片裁切实时预览</small>${!g.coverRaw ? '<div class="rp-note">这款游戏不是内置 12 款之一，没有未裁切原图；焦点与缩放只作用于当前封面图。</div>' : ''}</div>
    <div class="ce-controls">
      <div><label class="field-label">焦点位置（9 宫格）</label><div class="ce-focus-grid">${posList.map(([p, l]) => `<button class="ce-pos ${state.coverEdit.pos === p ? 'on' : ''}" data-action="ce-pos" data-pos="${p}" title="${l}"><span></span></button>`).join('')}</div></div>
      <div><label class="field-label">缩放 <b id="ceZoomVal">${state.coverEdit.zoom}%</b></label><input id="ceZoom" type="range" min="100" max="180" step="1" value="${state.coverEdit.zoom}"></div>
      <div><label class="field-label">自定义封面 URL（可选，支持 https 或站内路径）</label><input id="ceCustom" class="input" value="${escAttr(state.coverEdit.custom)}" placeholder="留空则使用官方封面"></div>
      <div class="ce-current-pos faint">当前焦点：<b id="cePosText">${esc(state.coverEdit.pos)}</b></div>
      <div class="rp-note">提示：官方原图比例各异（如 2:3、4:5），调整焦点能找到更合适的 3:4 裁切位置，避免裁掉 Logo 或人物。</div>
    </div>
  </div></div>
  <div class="modal-foot"><button class="btn ghost" data-action="cover-reset" data-id="${escAttr(g.id)}">${ic('restart', 14)} 恢复默认</button><span class="grow"></span><button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" data-action="cover-save" data-id="${escAttr(g.id)}">${ic('check', 15)} 保存封面设置</button></div>`, { wide: true });
}
function updateCoverEditorPreview() {
  const E = state.coverEdit; if (!E) return;
  const g = gameById(E.id) || (state.topic && state.topic.game);
  const img = $('#ceImg'); if (img) {
    const raw = (g && g.coverRaw) || (g ? gameCoverSrc(g, { noRaw: true }) : '');
    const src = E.custom.trim() || raw;
    if (img.getAttribute('src') !== src) img.setAttribute('src', src);
    img.style.objectPosition = E.pos; img.style.transform = 'scale(' + (E.zoom / 100) + ')';
  }
  const zv = $('#ceZoomVal'); if (zv) zv.textContent = E.zoom + '%';
  const pt = $('#cePosText'); if (pt) pt.textContent = E.pos;
  $$('.ce-pos').forEach(b => b.classList.toggle('on', b.dataset.pos === E.pos));
}
async function saveCoverEditor(reset) {
  const E = state.coverEdit; if (!E) return;
  try {
    const body = reset ? { id: E.id, pos: '50% 50%', zoom: 100, custom: '' } : { id: E.id, pos: E.pos, zoom: E.zoom, custom: E.custom.trim() };
    const r = await api('/api/v2/cover-prefs', { method: 'POST', body });
    if (!boot.coverPrefs) boot.coverPrefs = {}; boot.coverPrefs[E.id] = r.prefs || {};
    closeModal(); state.coverEdit = null;
    await reloadBoot(true);
    if (state.nav === 'topic' && state.gameId === E.id) { const d = await api('/api/v2/games/' + encodeURIComponent(E.id)).catch(() => null); if (d && state.topic) state.topic.game = d.game; renderCurrentTopicPanel(); }
    else if (state.nav === 'library') await render();
    toast(reset ? '已恢复官方封面默认裁切' : '封面设置已保存', 'ok');
  } catch (e) { toast('保存封面失败：' + e.message, 'err'); }
}
async function toggleGameFavorite(id) {
  try {
    const r = await api('/api/v2/game-prefs/toggle', { method: 'POST', body: { id } });
    boot.gamePrefs = r.prefs || { favorites: [], recent: [] };
    boot.games.forEach(g => { g.favorite = boot.gamePrefs.favorites.includes(g.id); });
    if (state.topic && state.topic.game && state.topic.game.id === id) state.topic.game.favorite = r.favorite;
    if (state.nav === 'library') await render(); else if (state.nav === 'topic') renderCurrentTopicPanel();
    toast(r.favorite ? '已收藏游戏' : '已取消收藏游戏', 'ok');
  } catch (e) { toast('收藏失败：' + e.message, 'err'); }
}
async function applyPaletteFix(id) {
  try {
    await api('/api/v2/palettes/fix', { method: 'POST', body: { id } });
    await reloadBoot(true); state.settingsPreviewTheme = id;
    const g = gameById(id); if (g) setAmbient(g.palette, false);
    if (state.nav === 'settings') rerenderSettingsPane();
    toast('已保存该游戏的对比度修正配色', 'ok');
  } catch (e) { toast('修正失败：' + e.message, 'err'); }
}
async function setThemeMode(mode) {
  if ((mode === 'light' || mode === 'auto') && isBgSkin()) { toast('圣诞 / 新春 / 自定义背景主题固定使用深色玻璃；先切回「默认玻璃」再切换浅色', 'warn'); return; }
  if (!(await saveSetting({ theme: mode }))) return;
  applyTheme(); if (state.nav === 'settings') rerenderSettingsPane();
  toast(mode === 'dark' ? '已切换到深色界面' : mode === 'light' ? '已切换到浅色界面' : '已切换为跟随系统', 'ok');
}
async function setThemeSkin(skin) {
  if (!THEME_SKIN_NAMES[skin]) return;
  if (skin === 'custom-image' && !String((boot.settings && boot.settings.themeBgImage) || '').trim()) { toast('先选择一张本地图片，或粘贴图片链接', 'warn'); return; }
  if (skin === 'wallpaper' && !String((boot.settings && boot.settings.themeBgImage) || '').trim()) { await syncWallpaperTheme(); return; }
  if (!(await saveSetting({ themeSkin: skin }))) return;
  applyTheme(); setAmbient(viewPalette(), false);
  if (state.nav === 'settings') rerenderSettingsPane();
  toast(`已切换到：${THEME_SKIN_NAMES[skin]}`, 'ok');
}
async function setThemeBgColor(color) {
  if (!/^#[0-9a-f]{6}$/i.test(String(color || ''))) return;
  const c = String(color).toLowerCase();
  if (!(await saveSetting({ themeSkin: 'custom-color', themeBgColor: c }))) return;
  applyTheme(); setAmbient(viewPalette(), false);
  if (state.nav === 'settings') rerenderSettingsPane();
  toast('自定义背景色已应用', 'ok');
}
async function compressThemeImage(file) {
  if (!file || !/^image\//i.test(file.type || '')) throw new Error('请选择图片文件（JPG / PNG / WebP / GIF）');
  if (file.size > 25 * 1024 * 1024) throw new Error('图片超过 25 MB，请换一张小一点的图片');
  const objUrl = URL.createObjectURL(file);
  let img;
  try {
    img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('图片读取失败')); im.src = objUrl; });
  } finally { setTimeout(() => URL.revokeObjectURL(objUrl), 1000); }
  const MAX = 2560;
  let w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const scale = Math.min(1, MAX / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, cw, ch); ctx.drawImage(img, 0, 0, cw, ch);
  let q = 0.86; let data = c.toDataURL('image/jpeg', q);
  while (data.length > 1.75 * 1024 * 1024 && q > 0.45) { q -= 0.09; data = c.toDataURL('image/jpeg', q); }
  if (data.length > 1.75 * 1024 * 1024) {
    const k = Math.sqrt(1.75 * 1024 * 1024 / data.length) * 0.92;
    const c2 = document.createElement('canvas'); c2.width = Math.max(1, Math.round(cw * k)); c2.height = Math.max(1, Math.round(ch * k));
    const x2 = c2.getContext('2d'); x2.drawImage(c, 0, 0, c2.width, c2.height); data = c2.toDataURL('image/jpeg', 0.72);
  }
  return data;
}
async function uploadThemeBgFile(file) {
  try {
    toast('正在压缩并应用背景图片…', '');
    const dataUrl = await compressThemeImage(file);
    const r = await api('/api/v2/theme/upload-image', { method: 'POST', body: { dataUrl } });
    boot.settings = r.settings || boot.settings; applyTheme(); setAmbient(viewPalette(), false);
    if (state.nav === 'settings') rerenderSettingsPane();
    toast('自定义图片主题已应用', 'ok');
  } catch (e) { toast('应用失败：' + e.message, 'err'); }
}
async function applyThemeBgUrl() {
  const inp = $('#themeBgUrl'); const url = inp ? inp.value.trim() : '';
  if (!url) { toast('请先粘贴图片链接', 'warn'); return; }
  if (!/^https?:\/\//i.test(url)) { toast('请填写 http(s) 开头的图片链接，本地图片请用「选择本地图片」', 'warn'); return; }
  if (!(await saveSetting({ themeSkin: 'custom-image', themeBgImage: url }))) return;
  applyTheme(); setAmbient(viewPalette(), false);
  if (state.nav === 'settings') rerenderSettingsPane();
  toast('自定义图片主题已应用', 'ok');
}
async function syncWallpaperTheme(silent) {
  try {
    if (!silent) toast('正在读取当前桌面壁纸…', '');
    const r = await api('/api/v2/theme/wallpaper', { method: 'POST', body: {} });
    boot.settings = r.settings || boot.settings; applyTheme(); setAmbient(viewPalette(), false);
    if (state.nav === 'settings') rerenderSettingsPane();
    if (!silent) toast('已同步：' + (r.source || '当前桌面壁纸'), 'ok');
    return r;
  } catch (e) { if (!silent) toast('同步壁纸失败：' + e.message, 'err'); return null; }
}
let wallpaperFollowTimer = null;
async function checkWallpaperAutoFollow() {
  const s = boot.settings || {}; if (s.themeSkin !== 'wallpaper' || s.wallpaperAutoFollow === false) return;
  try {
    const info = await api('/api/v2/theme/wallpaper/info');
    if (info && info.available && info.changed) { const ok = await syncWallpaperTheme(true); if (ok) toast('检测到桌面壁纸已更换，软件背景已自动更新', 'ok'); }
  } catch {}
}
function startWallpaperFollow() { if (wallpaperFollowTimer) return; checkWallpaperAutoFollow(); wallpaperFollowTimer = setInterval(checkWallpaperAutoFollow, 30000); }
function xiHslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s; const x = c * (1 - Math.abs(((h / 60) % 2) - 1)); const m = l - c / 2;
  let r = 0, g = 0, b = 0; if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  const f = v => Math.round((v + m) * 255).toString(16).padStart(2, '0'); return '#' + f(r) + f(g) + f(b);
}
function xiHexToHsl(hex) {
  let h = String(hex || '').replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join('');
  if (!/^[0-9a-f]{6}$/i.test(h)) return { h: 210, s: 0.45, l: 0.16 };
  const r = parseInt(h.slice(0, 2), 16) / 255, g = parseInt(h.slice(2, 4), 16) / 255, b = parseInt(h.slice(4, 6), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let s = 0, hue = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); if (mx === r) hue = 60 * (((g - b) / d) % 6); else if (mx === g) hue = 60 * ((b - r) / d + 2); else hue = 60 * ((r - g) / d + 4); }
  return { h: (hue + 360) % 360, s, l };
}
function colorWheelCursorStyle(hex) {
  const c = xiHexToHsl(hex); const rad = (c.h - 90) * Math.PI / 180; const r = Math.max(0, Math.min(1, c.s)) * 44;
  return `left:${(50 + Math.cos(rad) * r).toFixed(1)}%;top:${(50 + Math.sin(rad) * r).toFixed(1)}%`;
}
function xiWheelColorFromEvent(ev) {
  const el = $('#themeColorWheel'); if (!el) return '';
  const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const dx = ev.clientX - cx, dy = ev.clientY - cy;
  const max = Math.min(r.width, r.height) / 2 - 6; const dist = Math.min(max, Math.hypot(dx, dy)); const sat = dist / max;
  const hue = (Math.atan2(dy, dx) * 180 / Math.PI + 90 + 360) % 360;
  const light = Math.max(4, Math.min(55, Number(($('#cwLightRange') || {}).value) || 22)) / 100;
  const hex = xiHslToHex(hue, sat, light);
  const cur = $('#cwCursor'); if (cur) { const rad = (hue - 90) * Math.PI / 180; cur.style.left = (50 + Math.cos(rad) * sat * 44).toFixed(1) + '%'; cur.style.top = (50 + Math.sin(rad) * sat * 44).toFixed(1) + '%'; cur.style.background = hex; }
  const cc = $('#themeBgColor'); if (cc) cc.value = hex; const prev = $('#cwPreview'); if (prev) prev.style.background = hex; const hexInp = $('#cwHex'); if (hexInp) hexInp.value = hex;
  state.tools.wheelColor = hex;
  rootEl.style.setProperty('--skin-bg-color', hex);
  return hex;
}
async function xiSaveWheelColor(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(String(hex || ''))) return;
  state.tools.wheelColor = hex; state.tools.wheelLight = Math.round(xiHexToHsl(hex).l * 100);
  if (!(await saveSetting({ themeSkin: 'custom-color', themeBgColor: hex }))) return;
  applyTheme(); setAmbient(viewPalette(), false); if (state.nav === 'settings') rerenderSettingsPane();
}
async function loadFeedbackList() {
  try { const r = await api('/api/v2/feedback/list'); state.tools.feedbackItems = r.items || []; if (state.nav === 'settings' && state.settingsTab === 'feedback') rerenderSettingsPane(); }
  catch (e) { state.tools.feedbackItems = []; }
}
function feedbackIssueUrl(type, content, contact) {
  const title = `[XI MOD 反馈] ${type} · ${String(content || '').split('\n')[0].slice(0, 48)}`;
  const body = `**类型**：${type}\n**版本**：${boot.version || ''}\n**联系方式**：${contact || '未填写'}\n\n${content || ''}\n\n---\n由 XI MOD 设置内的反馈表单发起。`;
  return `https://github.com/${xiGithubRepo()}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
function feedbackFormValues() {
  return { type: ($('#fbType') || {}).value || '建议', content: (($('#fbContent') || {}).value || '').trim(), contact: (($('#fbContact') || {}).value || '').trim() };
}
async function feedbackSubmit(mode) {
  const v = feedbackFormValues(); if (!v.content) { toast('先写点反馈内容', 'warn'); return; }
  const T = state.tools; T.feedbackBusy = true; rerenderSettingsPane();
  try {
    if (mode === 'save') {
      const r = await api('/api/v2/feedback/add', { method: 'POST', body: { ...v, appVersion: boot.version || '' } });
      T.feedbackItems = r.items || T.feedbackItems; T.feedbackMsg = '已保存到本机反馈记录。';
      toast('反馈已保存', 'ok');
    } else {
      const r = await api('/api/v2/feedback/submit', { method: 'POST', body: { ...v, appVersion: boot.version || '' } });
      T.feedbackItems = (await api('/api/v2/feedback/list')).items || T.feedbackItems;
      if (r.github && r.github.ok) { T.feedbackMsg = '已保存并提交到 GitHub：' + (r.github.issueUrl || ''); toast('反馈已提交到 GitHub', 'ok'); }
      else { T.feedbackMsg = (r.github && r.github.error) || '已保存到本机；正在打开 GitHub 新建页，登录后提交即可公开。'; api('/api/open-url', { method: 'POST', body: { url: feedbackIssueUrl(v.type, v.content, v.contact) } }).catch(() => {}); toast('已保存反馈，并打开 GitHub 新建页', 'ok'); }
      const ta = $('#fbContent'); if (ta) ta.value = '';
    }
  } catch (e) { T.feedbackMsg = '提交失败：' + e.message; toast('提交反馈失败：' + e.message, 'err'); }
  T.feedbackBusy = false; rerenderSettingsPane();
}
function themePackEncode(json) { const bytes = new TextEncoder().encode(JSON.stringify(json)); let bin = ''; for (const b of bytes) bin += String.fromCharCode(b); return 'XIMODTHEME1:' + btoa(bin); }
function themePackDecode(code) { const raw = String(code || '').trim(); if (!raw.startsWith('XIMODTHEME1:')) throw new Error('不是 XI MOD 主题包（应以 XIMODTHEME1: 开头）'); const bin = atob(raw.slice(12)); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return JSON.parse(new TextDecoder().decode(bytes)); }
async function themePackExport() {
  const s = boot.settings || {}; const pack = { v: 1, app: 'XI MOD', exportedAt: new Date().toISOString(), themeSkin: s.themeSkin || 'default', themeBgColor: s.themeBgColor || '#0b1220', themeBgImage: /^https?:\/\//i.test(String(s.themeBgImage || '')) ? s.themeBgImage : '', uiOpacity: Number(s.uiOpacity) || 100 };
  try {
    if ((s.themeSkin === 'custom-image') && /\/api\/v2\/theme\/image\?kind=custom/i.test(String(s.themeBgImage || ''))) {
      const r = await fetch(withToken(s.themeBgImage), { headers: { 'X-XI-Token': xiToken() } }); if (r.ok) { const blob = await r.blob(); if (blob.size <= 1.6 * 1024 * 1024) { pack.imageData = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); }); } }
    }
    const code = themePackEncode(pack); state.tools.themePackCode = code; state.tools.themePackMsg = '主题包已生成并复制（' + code.length + ' 字符）。'; rerenderSettingsPane(); xiCopyText(code, '主题包分享码已复制');
  } catch (e) { toast('导出主题包失败：' + e.message, 'err'); }
}
async function themePackImport() {
  const inp = $('#themePackCode'); const code = inp ? inp.value.trim() : (state.tools.themePackCode || '');
  try {
    const pack = themePackDecode(code); const patch = { themeSkin: THEME_SKIN_NAMES[pack.themeSkin] ? pack.themeSkin : 'default', themeBgColor: /^#[0-9a-f]{6}$/i.test(String(pack.themeBgColor || '')) ? pack.themeBgColor : '#0b1220', uiOpacity: Math.max(50, Math.min(100, Number(pack.uiOpacity) || 100)) };
    if (pack.imageData) { const up = await api('/api/v2/theme/upload-image', { method: 'POST', body: { dataUrl: pack.imageData } }); boot.settings = up.settings || boot.settings; patch.themeSkin = 'custom-image'; patch.themeBgImage = up.url; }
    else { patch.themeBgImage = /^https?:\/\//i.test(String(pack.themeBgImage || '')) ? String(pack.themeBgImage) : ''; }
    if (!(await saveSetting(patch))) return;
    applyTheme(); setUiOpacity(patch.uiOpacity, false); setAmbient(viewPalette(), false); state.tools.themePackMsg = '已导入主题包。'; rerenderSettingsPane(); toast('主题包已导入并应用', 'ok');
  } catch (e) { state.tools.themePackMsg = '导入失败：' + e.message; rerenderSettingsPane(); toast('导入主题包失败：' + e.message, 'err'); }
}
async function toolRunConflicts() {
  const T = state.tools; T.busy = 'conflicts'; T.conflictsGame = ($('#toolConflictGame') || {}).value || 'gta6'; rerenderSettingsPane();
  try { T.conflicts = await api('/api/v2/tools/conflicts?gameId=' + encodeURIComponent(T.conflictsGame)); }
  catch (e) { toast('冲突体检失败：' + e.message, 'err'); }
  T.busy = ''; rerenderSettingsPane();
}
async function toolRunCheckup() {
  const T = state.tools; T.busy = 'checkup'; T.checkupGame = ($('#toolCheckupGame') || {}).value || ''; rerenderSettingsPane();
  try { T.checkup = await api('/api/v2/tools/checkup?gameId=' + encodeURIComponent(T.checkupGame)); }
  catch (e) { toast('游戏体检失败：' + e.message, 'err'); }
  T.busy = ''; rerenderSettingsPane();
}
async function toolRunLangSearch() {
  const T = state.tools; T.langQ = (($('#toolLangQ') || {}).value || '').trim(); if (!T.langQ) { toast('先输入一句话描述', 'warn'); return; }
  T.langBusy = true; rerenderSettingsPane();
  try { T.langResult = await api('/api/v2/tools/natural-search', { method: 'POST', body: { q: T.langQ, gameId: '' } }); }
  catch (e) { toast('自然语言搜索失败：' + e.message, 'err'); }
  T.langBusy = false; rerenderSettingsPane();
}
async function toolLoadTimeline() {
  const T = state.tools; T.timelineGame = ($('#toolTimelineGame') || {}).value || T.timelineGame || 'gta6'; T.timelineBusy = true; rerenderSettingsPane();
  try {
    const r = await api('/api/v2/games/' + encodeURIComponent(T.timelineGame) + '/saves');
    const g = gameById(T.timelineGame) || {}; T.timeline = { backups: r.backups || [], saveDirs: r.saveDirs || [], name: g.short || g.name || T.timelineGame };
  } catch (e) { toast('读取存档时间线失败：' + e.message, 'err'); }
  T.timelineBusy = false; rerenderSettingsPane();
}
async function toolSnapshotNow() {
  const T = state.tools; T.timelineGame = ($('#toolTimelineGame') || {}).value || T.timelineGame || 'gta6'; T.timelineBusy = true; rerenderSettingsPane();
  try { await api('/api/v2/games/' + encodeURIComponent(T.timelineGame) + '/saves/backup', { method: 'POST', body: { note: '手动时间线快照' } }); toast('已创建存档快照', 'ok'); }
  catch (e) { toast('创建快照失败：' + e.message, 'err'); }
  T.timelineBusy = false; await toolLoadTimeline();
}
async function toolLanShare(el) {
  const T = state.tools; const sel = ($('#lanShareSel') || {}).value || ''; const pathVal = (($('#lanPathInput') || {}).value || '').trim();
  const body = sel && el && el.closest('.tool-inline') && el.closest('.tool-inline').querySelector('#lanShareSel') ? { downloadId: sel } : (pathVal ? { filePath: pathVal } : (sel ? { downloadId: sel } : {}));
  if (!body.downloadId && !body.filePath) { toast('先选一个已完成下载的文件，或粘贴本机文件路径', 'warn'); return; }
  T.lanBusy = true; rerenderSettingsPane();
  try { const r = await api('/api/v2/lan/share', { method: 'POST', body }); T.lan = r; toast('已开始局域网分享，复制地址发给朋友即可', 'ok'); }
  catch (e) { toast('开始分享失败：' + e.message, 'err'); }
  T.lanBusy = false; rerenderSettingsPane();
}
async function toolLanReceive() {
  const T = state.tools; const url = (($('#lanRecvUrl') || {}).value || '').trim(); if (!url) { toast('先粘贴局域网分享链接', 'warn'); return; }
  T.lanBusy = true; T.lanRecv = { url, result: null }; rerenderSettingsPane();
  try { const r = await api('/api/v2/lan/receive', { method: 'POST', body: { url } }); T.lanRecv = { url, result: r }; toast(r.message || '文件已接收', 'ok'); }
  catch (e) { T.lanRecv = { url, result: { message: '接收失败：' + e.message } }; toast('接收失败：' + e.message, 'err'); }
  T.lanBusy = false; rerenderSettingsPane();
}
async function setUiOpacity(val, save) {
  let n = Math.max(50, Math.min(100, Math.round(Number(val) || 100)));
  if (save) {
    if (!(await saveSetting({ uiOpacity: n }))) return;
    n = Number(boot.settings.uiOpacity) || n;
  }
  applyUiOpacity(n);
}
function restoreSavesConfirm(gameId, name) {
  openModal(`<div class="modal-head"><div><div class="eyebrow" style="margin-bottom:8px">RESTORE SAVE SNAPSHOT</div><h3 class="modal-title">还原存档到这个快照？</h3><p class="modal-sub">将快照 <b>${esc(name)}</b> 覆盖回原存档目录；还原前会自动备份当前存档。</p></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div>
  <div class="modal-body"><div class="engine-note" style="margin-top:0">建议先退出游戏再还原。</div></div>
  <div class="modal-foot"><button class="btn ghost" data-action="close-modal">取消</button><button class="btn primary" data-action="confirm-restore" data-id="${escAttr(gameId)}" data-name="${escAttr(name)}">${ic('restart', 15)} 确认还原</button></div>`, { wide: true });
}
async function doRestoreSaves(gameId, name) {
  try {
    const r = await api('/api/v2/games/' + encodeURIComponent(gameId) + '/saves/restore', { method: 'POST', body: { name } });
    closeModal(); toast('存档已还原到快照：' + name + (r.preBackup ? '（已自动保留还原前快照）' : ''), 'ok');
    if (state.nav === 'settings' && state.settingsTab === 'tools') await toolLoadTimeline();
    else await refreshTopicOnly();
  } catch (e) { toast('还原失败：' + e.message, 'err'); }
}

async function toggleMod(gameId, modId, enabled) {
  try {
    if (gameId === 'gta6') await api('/api/toggle', { method: 'POST', body: { id: modId, enabled } });
    else await api(`/api/v2/games/${encodeURIComponent(gameId)}/mods/${encodeURIComponent(modId)}/toggle`, { method: 'POST', body: { enabled } });
    toast(enabled ? '已启用 Mod' : '已停用 Mod（文件已安全改名）', 'ok');
    await refreshTopicOnly();
  } catch (e) { toast('切换失败：' + e.message, 'err'); await refreshTopicOnly(); }
}

/* ============================== App 内置浏览器 ============================== */
function normalizeWebUrl(raw) {
  let s = String(raw || '').trim(); if (!s) return '';
  if (!/^https?:\/\//i.test(s)) { if (/^[\w.-]+\.[a-z]{2,}/i.test(s)) s = 'https://' + s; else return ''; }
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; }
}
function renderBrowserLinksHTML() {
  const B = state.browser || {}; const links = B.links || [];
  if (!links.length) return B.linksNote ? `<div class="xi-sync-links"><h5>下载链接提取结果</h5><div class="faint">${esc(B.linksNote)}</div></div>` : '';
  return `<div class="xi-sync-links"><h5>${ic('download', 13)} 已提取 ${links.length} 个下载链接 <span class="faint" style="font-weight:400">${B.linksNote ? '· ' + esc(B.linksNote) : '· 勾选后会批量加入下载队列'}</span></h5>
    ${links.map((l, i) => `<div class="xi-sync-link"><span class="pill">${i + 1}</span><span class="ellipsis" title="${escAttr(l.url)}">${esc(l.label || l.url)}</span><button class="btn small ghost" data-action="copy-link" data-url="${escAttr(l.url)}">复制</button><button class="btn small soft" data-action="browser-link-dl" data-idx="${i}">${ic('download', 11)} 下载</button></div>`).join('')}
    <div class="xi-sd-actions"><button class="btn small primary" data-action="browser-links-all">${ic('download', 12)} 全部加入下载队列 (${Math.min(links.length, 12)})</button><button class="btn small ghost" data-action="browser-links-clear">收起</button></div></div>`;
}
function inAppBrowserHTML() {
  const B = state.browser; const host = (() => { try { return new URL(B.url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  return `<div class="inapp-browser">
    <div class="iab-top">
      <button class="iab-btn" data-action="browser-back" title="后退" ${B.history.length <= 1 ? 'disabled' : ''}>${ic('back', 16)}</button>
      <button class="iab-btn" data-action="browser-reload" title="刷新">${ic('refresh', 16)}</button>
      <div class="iab-urlwrap">${ic('globe', 14)}<input id="inAppUrl" class="iab-url" value="${escAttr(B.url)}" placeholder="输入网址，按回车打开" spellcheck="false" autocomplete="off" aria-label="网址"></div>
      <button class="btn small" data-action="browser-go" title="在当前窗口打开输入的网址">打开网址</button>
      <button class="btn small primary iab-ext" data-action="browser-external" title="在系统默认浏览器（Edge / Chrome 等）中打开当前网址">${ic('external', 15)} 用系统浏览器打开</button>
      <button class="btn small ghost" data-action="browser-download-import" title="从当前来源页提取所有压缩包直链，可单个或批量加入下载队列">${ic('download', 14)} 提取下载链接</button>
      <button class="modal-close" data-action="close-modal" title="关闭">${ic('x', 16)}</button>
    </div>
    <div class="iab-subbar"><span class="iab-dot"></span><b>内置浏览器</b><span>${esc(host || '')}</span><span class="grow"></span><span class="iab-note">复杂网页或登录页请用上方「用系统浏览器打开」</span></div>
    ${renderBrowserLinksHTML()}
    <div class="iab-frame-wrap"><div class="iab-loading"><span class="spinner"></span> 正在加载 ${esc(host)}…</div><iframe id="inAppFrame" class="iab-frame" sandbox="allow-scripts allow-forms allow-popups" referrerpolicy="no-referrer" title="App 内置浏览器"></iframe></div>
  </div>`;
}
function openInAppBrowser(url, gameId) {
  const u = normalizeWebUrl(url); if (!u) { toast('无效链接', 'err'); return; }
  state.browser = { open: true, url: u, title: '', history: [u], loading: true, error: '', frameKey: Date.now(), gameId: gameId || importContextGameId() || '', links: [], linksNote: '' };
  openModal(inAppBrowserHTML(), { xwide: true });
  bindBrowserFrame();
}
function loadInAppPage(url, skipHistory) {
  const u = normalizeWebUrl(url); if (!u) { toast('链接格式不正确', 'err'); return; }
  const B = state.browser; B.url = u; B.frameKey = Date.now(); B.loading = true; B.open = true; B.links = []; B.linksNote = '';
  if (!skipHistory && B.history[B.history.length - 1] !== u) B.history.push(u);
  openModal(inAppBrowserHTML(), { xwide: true });
  bindBrowserFrame();
}
let browserHideTimer = 0;
function hideBrowserLoading() { const l = document.querySelector('.iab-loading'); if (l) l.style.display = 'none'; }
function bindBrowserFrame() {
  const f = $('#inAppFrame'); const B = state.browser;
  if (!f || !B) return;
  const key = B.frameKey;
  clearTimeout(browserHideTimer);
  browserHideTimer = setTimeout(hideBrowserLoading, 7000);
  const urlInp = $('#inAppUrl');
  if (urlInp) urlInp.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    const v = urlInp.value.trim();
    if (!v) { toast('请先输入网址', 'warn'); return; }
    const u = normalizeWebUrl(v);
    if (!u) { toast('网址格式不正确，例如 https://example.com', 'err'); return; }
    loadInAppPage(u);
  });
  f.addEventListener('load', () => {
    if (state.browser && state.browser.frameKey === key) { state.browser.loading = false; hideBrowserLoading(); }
  });
  (async () => {
    try {
      // 通过带鉴权头的请求取回代理页，再用 srcdoc 注入 iframe：主令牌不会出现在第三方页面可读的 URL 中
      const res = await fetch('/api/v2/webview?u=' + encodeURIComponent(B.url), { headers: { 'X-XI-Token': xiToken() } });
      const html = await res.text();
      if (!state.browser || state.browser.frameKey !== key) return;
      if (!res.ok) throw new Error('本地服务返回 HTTP ' + res.status);
      f.srcdoc = html;
    } catch (e) {
      if (state.browser && state.browser.frameKey === key) {
        const msg = String((e && e.message) || e || '加载失败').replace(/[<>&]/g, '');
        f.srcdoc = '<!doctype html><meta charset="utf-8"><body style="margin:0;background:#0c0d14;color:#d7d9e6;font:14px/1.8 system-ui,sans-serif;padding:32px">页面加载失败：' + msg + '<br><br>可以点上方「用系统浏览器打开」查看完整页面。</body>';
        hideBrowserLoading();
      }
    }
  })();
}
window.addEventListener('message', ev => {
  const f = $('#inAppFrame');
  if (!f || ev.source !== f.contentWindow) return;
  const d = ev.data || {};
  if (d.type === 'vi-browser-ready') hideBrowserLoading();
  if (d.type === 'vi-browser-external' && d.url) {
    const u = normalizeWebUrl(d.url);
    if (u) api('/api/open-url', { method: 'POST', body: { url: u } }).then(() => toast('已用系统浏览器打开', 'ok')).catch(e => toast('无法打开系统浏览器：' + e.message, 'err'));
  }
  if (d.type === 'vi-browser-nav' && state.browser && state.browser.open && d.url) {
    const u = normalizeWebUrl(d.url); if (u) loadInAppPage(u);
  }
});

/* ============================== 检查更新 / 一键更新 / 更新推送 ============================== */
let autoUpdateTimer = null;
let autoUpdateFocusBound = false;
let autoUpdateRunning = false;
let updatePollTimer = null;
let updateAutoTimer = null;
function stopUpdateProgressPolling() {
  if (updatePollTimer) { clearInterval(updatePollTimer); updatePollTimer = null; }
}
function startUpdateProgressPolling() {
  stopUpdateProgressPolling();
  const pull = async () => {
    if (!state.update || (!state.update.applying && !state.update.installing)) return;
    try {
      const r = await api('/api/v2/update/progress');
      if (r && r.job) { state.update.job = r.job; applyUpdateJobToDom(r.job); }
    } catch {}
  };
  pull();
  updatePollTimer = setInterval(pull, 280);
}
function stopAutoInstallTimer(clearState) {
  if (updateAutoTimer) { clearInterval(updateAutoTimer); updateAutoTimer = null; }
  if (clearState && state.update) state.update.autoCountdown = 0;
}
function updateAutoCountdownDom() {
  const n = (state.update && state.update.autoCountdown) || 0;
  document.querySelectorAll('[data-upd-count]').forEach(el => { el.textContent = String(n); });
}
function startAutoInstallCountdown(sec) {
  stopAutoInstallTimer(false);
  const U = state.update = state.update || {};
  U.autoCountdown = Math.max(1, Number(sec) || 2);
  updateAutoCountdownDom();
  updateAutoTimer = setInterval(() => {
    const S = state.update || {};
    if (!S.applying && !S.installing && S.autoCountdown > 0) {
      S.autoCountdown -= 1;
      updateAutoCountdownDom();
      if (S.autoCountdown <= 0) { stopAutoInstallTimer(false); installStagedUpdateNow(); }
    } else if (!S.applying && !S.installing) {
      stopAutoInstallTimer(false);
    }
  }, 1000);
}
function updateJobMeta(J) {
  J = J || {};
  const phase = J.phase || 'checking';
  const pct = Math.max(0, Math.min(100, Math.round(Number(J.percent) || 0)));
  const isDone = phase === 'ready';
  const isErr = phase === 'error';
  const isActive = !isDone && !isErr;
  const label = J.phaseLabel || (isErr ? '更新失败' : '准备更新…');
  let left = '';
  if (Number(J.total) > 0) left = fmtBytes(J.downloaded || 0) + ' / ' + fmtBytes(J.total);
  else if (Number(J.downloaded) > 0) left = '已下载 ' + fmtBytes(J.downloaded);
  let speed = '';
  if (J.speed > 0 && (phase === 'downloading' || phase === 'connecting')) speed = fmtBytes(J.speed) + '/s';
  else if (phase === 'verifying') speed = 'SHA-256';
  else if (phase === 'extracting') speed = '解压中';
  else if (phase === 'installing') speed = '安装中';
  const note = J.error || J.message || '';
  return { phase, pct, isDone, isErr, isActive, label, left, speed, note };
}
function updateProgressHTML(J, compact) {
  const M = updateJobMeta(J);
  const cls = [compact ? 'upd-progress-sm' : '', M.isActive ? 'is-busy' : '', M.isDone ? 'is-done' : '', M.isErr ? 'is-error' : ''].filter(Boolean).join(' ');
  return `<div class="upd-progress ${cls}" data-upd-progress>
    <div class="upd-progress-head"><span data-upd-phase>${esc(M.label)}</span><b data-upd-pct>${M.pct}%</b></div>
    <div class="upd-progress-track"><div class="upd-progress-fill" data-upd-fill style="width:${M.pct}%"></div></div>
    <div class="upd-progress-meta"><span data-upd-bytes>${esc(M.left || ' ')}</span><span data-upd-speed>${esc(M.speed || '')}</span></div>
    <p class="upd-progress-note" data-upd-note${M.note ? '' : ' style="display:none"'}>${esc(M.note || '')}</p>
  </div>`;
}
function applyUpdateJobToDom(J) {
  const M = updateJobMeta(J);
  document.querySelectorAll('[data-upd-progress]').forEach(root => {
    root.classList.toggle('is-busy', M.isActive);
    root.classList.toggle('is-done', M.isDone);
    root.classList.toggle('is-error', M.isErr);
    const fill = root.querySelector('[data-upd-fill]'); if (fill) fill.style.width = M.pct + '%';
    const pct = root.querySelector('[data-upd-pct]'); if (pct) pct.textContent = M.pct + '%';
    const phase = root.querySelector('[data-upd-phase]'); if (phase) phase.textContent = M.label;
    const bytes = root.querySelector('[data-upd-bytes]'); if (bytes) bytes.textContent = M.left || ' ';
    const speed = root.querySelector('[data-upd-speed]'); if (speed) speed.textContent = M.speed || '';
    const note = root.querySelector('[data-upd-note]');
    if (note) { note.textContent = M.note || ''; note.style.display = M.note ? '' : 'none'; }
  });
}
function updateRepoConfigured() {
  const s = (boot && boot.settings) || {};
  return !!(s.githubRepo || s.defaultGithubRepo || s.resolvedGithubRepo);
}
function updateUpdatePill() {
  const el = $('#xiUpdatePill'); if (!el) return;
  const D = state.update && state.update.data;
  if (D && D.hasUpdate) {
    el.classList.remove('hidden');
    const v = $('#xiUpdateVer'); if (v) v.textContent = 'v' + (D.latestVersion || '');
    el.title = `发现新版本 v${D.latestVersion || ''}，点击查看更新内容与一键更新`;
  } else el.classList.add('hidden');
}
function renderUpdateBlock() {
  const U = state.update || {}; const D = U.data; const s = boot.settings || {};
  const staged = (D && D.staged) || U.staged || (U.job && U.job.result) || null;
  const running = U.applying || U.installing;
  const repoText = s.resolvedGithubRepo || s.defaultGithubRepo || s.githubRepo || '';
  const autoOn = s.autoCheckUpdate !== false;
  let body = '';
  if (U.loading && !running) body = `<div class="upd-row"><span class="spinner" style="width:14px;height:14px"></span> 正在检查 GitHub Release…</div>`;
  else if (running) body = `<div class="upd-row"><span class="pill accent">${U.installing ? '正在安装更新' : '正在更新'}</span><span>${esc((U.job && (U.job.phaseLabel || U.job.message)) || '准备中…')}</span></div>${updateProgressHTML(U.job, true)}`;
  else if (D && D.configured === false) body = `<div class="upd-row"><span class="pill">未配置仓库</span><span>发布包会自动内置更新仓库；也可以在下方填写 <code>owner/repo</code> 后检查并一键更新。当前版本 v${esc(boot.version || '2.3.12')}。</span></div>`;
  else if (staged) body = `<div class="upd-row"><span class="pill ok">更新包已就绪</span><span>v${esc(staged.version || '')} 已下载完成，点击「立即更新并重启」会自动替换文件并重新打开新版本。</span></div><div class="upd-actions"><button class="btn primary small" data-action="update-install">${ic('restart', 13)} 立即更新并重启</button><button class="btn ghost small" data-action="open-dir" data-dir="${escAttr(staged.stagedDir || '')}">${ic('folder', 13)} 打开更新目录</button></div>`;
  else if (D && D.hasUpdate) body = `<div class="upd-row"><span class="pill accent">发现新版本 ${esc(D.latestVersion || '')}</span><span>当前 v${esc(D.currentVersion || boot.version || '')}。${D.assetName ? '更新包：' + esc(D.assetName) : '该 Release 未附带 zip 资产'}</span></div><div class="upd-actions"><button class="btn primary small" data-action="update-apply" ${U.applying || !D.assetUrl ? 'disabled' : ''}>${ic('cube', 13)} 一键更新</button>${D.releaseUrl ? `<button class="btn ghost small" data-action="open-link" data-url="${escAttr(D.releaseUrl)}">${ic('globe', 13)} 查看 Release</button>` : ''}</div>`;
  else if (D && D.error) body = `<div class="upd-row"><span class="pill warn">检查失败</span><span>${esc(D.error)}</span></div>`;
  else if (D) body = `<div class="upd-row"><span class="pill ok">已是最新</span><span>当前 v${esc(D.currentVersion || boot.version || '')}${D.publishedAt ? ' · 最新 Release 发布于 ' + timeAgo(D.publishedAt) : ''}${D.cached ? ' · 5 分钟缓存' : ''}</span></div>`;
  else body = `<div class="upd-row"><span>点击右侧按钮检查 GitHub Release 更新${repoText ? ' · 当前更新源 ' + esc(repoText) : ''}。</span></div>`;
  return `<div class="soft-block update-block"><div class="section-head"><div><h3 class="section-title">${ic('refresh', 15)} 检查更新 / 一键更新</h3><p class="section-desc">从 GitHub Release 检查并下载新版本；自动检查${autoOn ? '已开启（每 4 小时）' : '已关闭'}。</p></div><button class="btn small" data-action="update-check" ${U.loading || running ? 'disabled' : ''}>${ic('refresh', 14)} 强制检查</button></div>${body}</div>`;
}
async function checkAppUpdate(auto, force) {
  const isAuto = auto === true;
  if (isAuto) {
    if (autoUpdateRunning || state.update.applying) return;
    if (!updateRepoConfigured()) return;
    autoUpdateRunning = true;
    state.update.lastAutoAt = Date.now();
  } else {
    state.update = Object.assign({}, state.update || {}, { loading: true });
    if (state.nav === 'settings') { rerenderSettingsPane(); }
  }
  try {
    const q = (!isAuto || force) ? '?force=1' : '';
    const D = await api('/api/v2/update/check' + q);
    state.update.data = D;
    updateUpdatePill();
    if (isAuto && D && D.hasUpdate) {
      let shown = ''; try { shown = localStorage.getItem('xi_update_notified') || ''; } catch {}
      if (shown !== String(D.latestVersion)) {
        try { localStorage.setItem('xi_update_notified', String(D.latestVersion)); } catch {}
        toast(`发现新版本 v${D.latestVersion}，点击右上角「发现新版本」即可查看并更新`, 'ok');
      }
    }
  } catch (e) {
    if (!isAuto) state.update.data = { error: e.message || String(e) };
  }
  if (isAuto) autoUpdateRunning = false;
  state.update.loading = false;
  updateUpdatePill();
  if (state.nav === 'settings') { rerenderSettingsPane(); }
}
function startAutoUpdatePolling() {
  if (autoUpdateTimer) { clearInterval(autoUpdateTimer); autoUpdateTimer = null; }
  if (!boot || !boot.settings || boot.settings.autoCheckUpdate === false) return;
  const tick = () => {
    if (document.hidden || !updateRepoConfigured() || state.update.applying) return;
    if (Date.now() - (state.update.lastAutoAt || 0) < 30 * 60 * 1000) return;
    checkAppUpdate(true, false);
  };
  setTimeout(tick, 3500);
  autoUpdateTimer = setInterval(tick, 4 * 60 * 60 * 1000);
  if (!autoUpdateFocusBound) {
    autoUpdateFocusBound = true;
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  }
}
function renderUpdateApplyingModal() {
  const U = state.update || {};
  const J = U.job || {};
  const D = U.data || {};
  if (U.installing) {
    const ver = (U.staged && U.staged.version) || (D.staged && D.staged.version) || J.version || D.latestVersion || '';
    const J2 = Object.assign({}, J, { active: true, phase: 'installing', phaseLabel: '正在替换文件并重启…', percent: 100, message: U.installMsg || J.message || '正在关闭旧版本并写入新文件…' });
    openModal(`<div class="modal-head"><div><div class="eyebrow">UPDATE · INSTALLING</div><h3 class="modal-title">正在安装更新${ver ? ' v' + esc(ver) : ''}</h3></div></div><div class="modal-body"><p class="md-desc">更新包已下载完成，正在替换文件并重启 XI MOD，请稍候…</p>${updateProgressHTML(J2)}<p class="rp-note">窗口会自动关闭并重新打开（不会弹出黑色命令行窗口），期间请不要重复启动 XI MOD。</p></div>`, { xwide: true });
    return;
  }
  const ver = J.version || D.latestVersion || '';
  openModal(`<div class="modal-head"><div><div class="eyebrow">UPDATE · DOWNLOADING</div><h3 class="modal-title">正在更新 XI MOD${ver ? ' v' + esc(ver) : ''}</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body"><p class="md-desc">实时显示下载、校验、解压进度；完成后会自动替换文件并重启 XI MOD。</p>${updateProgressHTML(J)}<p class="rp-note">更新时会先用镜像源重试；下载完成后自动安装，不需要手动运行脚本。</p><div class="modal-foot"><button class="btn ghost" data-action="close-modal">后台进行</button></div></div>`, { xwide: true });
}
function openUpdateModal() {
  const U = state.update || {};
  const D = U.data;
  if (U.applying || U.installing) { renderUpdateApplyingModal(); return; }
  if (!D && !U.loading) { checkAppUpdate(false, true).then(() => { if (state.update.data) openUpdateModal(); }); return; }
  if (!D) return;
  const staged = D.staged || U.staged || (U.job && U.job.result) || null;
  let body = '';
  if (D.configured === false) {
    body = `<p class="md-desc">尚未配置 GitHub 仓库。请在设置中填写 <code>owner/repo</code>。</p><div class="modal-foot"><button class="btn primary" data-action="update-goto-settings">去设置</button><button class="btn ghost" data-action="close-modal">关闭</button></div>`;
  } else if (D.error) {
    body = `<p class="md-desc">检查 GitHub Release 失败：${esc(D.error)}</p><div class="modal-foot"><button class="btn primary" data-action="update-check">重试</button><button class="btn ghost" data-action="close-modal">关闭</button></div>`;
  } else if (staged) {
    const readyJob = (U.job && U.job.phase === 'ready') ? U.job : { active: false, phase: 'ready', phaseLabel: '更新包已准备就绪', percent: 100, downloaded: U.job && U.job.downloaded || 0, total: U.job && U.job.total || 0, message: '已下载并解压完成，等待自动安装' };
    const cnt = Number(U.autoCountdown) || 0;
    body = `<p class="md-desc">版本 v${esc(staged.version || '')} 已下载并解压完成，将自动替换当前版本并重启 XI MOD。</p>
      ${updateProgressHTML(readyJob)}
      <p><code>${esc(staged.stagedDir || 'data/updates')}</code></p>
      ${cnt > 0 ? `<p class="rp-note"><b>将在 <span data-upd-count>${cnt}</span> 秒后自动安装并重启…</b></p>` : `<p class="rp-note">点击「立即更新并重启」，应用会自动替换文件并重新打开新版本。</p>`}
      ${U.applyError ? `<p class="rp-note" style="color:#ff7b8a">${esc(U.applyError)}</p>` : ''}
      <div class="modal-foot">${cnt > 0 ? `<button class="btn ghost" data-action="update-cancel-auto">暂停自动安装</button>` : ''}<button class="btn ghost" data-action="open-dir" data-dir="${escAttr(staged.stagedDir || '')}">${ic('folder', 14)} 打开更新目录</button><button class="btn primary" data-action="update-install">${ic('restart', 14)} 立即更新并重启</button></div>`;
  } else if (D.hasUpdate) {
    body = `<p class="md-desc">当前版本 v${esc(D.currentVersion || boot.version || '')} → 最新版本 <b>v${esc(D.latestVersion || '')}</b>${D.publishedAt ? ' · 发布于 ' + timeAgo(D.publishedAt) : ''}</p>
      <p class="rp-note">${D.assetName ? '更新包：' + esc(D.assetName) + (D.assetSize ? ' · ' + fmtBytes(D.assetSize) : '') : '该 Release 未附带 zip 更新包，只能打开 Release 页面手动查看。'}</p>
      ${D.notes ? `<div class="upd-notes">${esc(D.notes)}</div>` : ''}
      ${U.applyError ? `<p class="rp-note" style="color:#ff7b8a">上次更新失败：${esc(U.applyError)}</p>` : ''}
      <div class="upd-actions"><button class="btn primary" data-action="update-apply" ${U.applying || !D.assetUrl ? 'disabled' : ''}>${ic('cube', 14)} 一键更新</button>${D.releaseUrl ? `<button class="btn ghost" data-action="open-link" data-url="${escAttr(D.releaseUrl)}">${ic('globe', 14)} 查看 Release</button>` : ''}<button class="btn ghost" data-action="close-modal">稍后</button></div>
      <p class="rp-note">下载过程显示实时进度，完成后自动替换文件并重启 XI MOD，无需手动运行脚本。</p>`;
  } else {
    body = `<p class="md-desc">当前版本 v${esc(D.currentVersion || boot.version || '')} 已是最新${D.publishedAt ? '，最新 Release 发布于 ' + timeAgo(D.publishedAt) : ''}。</p><div class="modal-foot"><button class="btn primary" data-action="close-modal">知道了</button>${D.releaseUrl ? `<button class="btn ghost" data-action="open-link" data-url="${escAttr(D.releaseUrl)}">查看 Release</button>` : ''}</div>`;
  }
  openModal(`<div class="modal-head"><div><div class="eyebrow">UPDATE · GITHUB RELEASE</div><h3 class="modal-title">${staged ? '更新包已准备就绪' : (D.hasUpdate ? '发现新版本 v' + esc(D.latestVersion || '') : 'XI MOD 更新')}</h3></div><button class="modal-close" data-action="close-modal">${ic('x', 16)}</button></div><div class="modal-body">${body}</div>`, { xwide: true });
}
function cancelAutoInstall() {
  stopAutoInstallTimer(true);
  openUpdateModal();
}
async function applyAppUpdate() {
  if (state.update.applying || state.update.installing) return;
  state.update.applying = true; state.update.applyError = ''; state.update.autoCountdown = 0;
  state.update.job = { active: true, phase: 'checking', phaseLabel: '正在检查更新…', percent: 1, downloaded: 0, total: 0, speed: 0, message: '正在连接 GitHub Release…' };
  if (state.nav === 'settings') { rerenderSettingsPane(); }
  try { renderUpdateApplyingModal(); } catch {}
  startUpdateProgressPolling();
  try {
    const r = await api('/api/v2/update/apply', { method: 'POST', body: {} });
    stopUpdateProgressPolling();
    state.update.applying = false;
    state.update.staged = r;
    state.update.job = Object.assign({}, state.update.job || {}, { active: false, phase: 'ready', phaseLabel: '更新包已准备就绪', percent: 100, speed: 0, result: r, message: '已下载、校验并解压完成，即将自动安装' });
    state.update.data = Object.assign({}, state.update.data || {}, { hasUpdate: false, staged: r });
    updateUpdatePill();
    toast('更新包已下载完成，即将自动安装并重启 XI MOD', 'ok');
    openUpdateModal();
    startAutoInstallCountdown(2);
  } catch (e) {
    stopUpdateProgressPolling();
    state.update.applying = false;
    state.update.applyError = (e && e.message) || String(e);
    if (state.update.job) state.update.job = Object.assign({}, state.update.job, { active: false, phase: 'error', phaseLabel: '更新失败', error: state.update.applyError });
    toast('更新失败：' + state.update.applyError, 'err');
    try { openUpdateModal(); } catch {}
  }
  updateUpdatePill();
  if (state.nav === 'settings') { rerenderSettingsPane(); }
}
async function installStagedUpdateNow() {
  if (state.update.installing || state.update.applying) return;
  stopAutoInstallTimer(true);
  stopUpdateProgressPolling();
  clearTimeout(state.update.installWatchdog);
  const staged = state.update.staged || (state.update.data && state.update.data.staged) || (state.update.job && state.update.job.result) || {};
  state.update.installing = true;
  state.update.applyError = '';
  state.update.installMsg = '正在替换文件并重启 XI MOD…';
  state.update.job = Object.assign({}, state.update.job || {}, { active: true, phase: 'installing', phaseLabel: '正在替换文件并重启…', percent: 100, message: state.update.installMsg });
  try { renderUpdateApplyingModal(); } catch {}
  try {
    const r = await api('/api/v2/update/install', { method: 'POST', body: { version: staged.version || '' } });
    if (r && r.scheduled) {
      state.update.installMsg = '窗口即将关闭并自动重启，请稍候…';
      if (state.update.job) { state.update.job.message = state.update.installMsg; applyUpdateJobToDom(state.update.job); }
      const note = document.querySelector('[data-upd-progress] [data-upd-note]');
      if (note) { note.textContent = state.update.installMsg; note.style.display = ''; }
      clearTimeout(state.update.installWatchdog);
      state.update.installWatchdog = setTimeout(() => {
        if (!state.update.installing) return;
        state.update.installing = false;
        state.update.applyError = '更新程序没有在 25 秒内完成重启。请点「立即更新并重启」重试；如果仍然失败，关闭 XI MOD 后重新打开，或查看 data\\logs\\update-apply.log。';
        try { openUpdateModal(); } catch {}
      }, 25000);
    } else {
      state.update.installing = false;
      state.update.applyError = (r && r.message) || '未能自动重启，请打开更新目录并运行 apply-update.bat';
      openUpdateModal();
    }
  } catch (e) {
    state.update.installing = false;
    state.update.applyError = '自动安装请求中断：' + ((e && e.message) || e) + '。如果窗口没有自动重启，请关闭 XI MOD 后重新打开，新文件通常已经写入。';
    try { openUpdateModal(); } catch {}
  }
}

/* ============================== 全局事件 ============================== */
document.addEventListener('click', async ev => {
  if (!ev.target.closest('.launch-split')) closeLaunchMenu();
  const el = ev.target.closest('[data-action]');
  if (!el) return;
  const act = el.dataset.action;
  if (el.disabled) return;
  if (['open-game', 'toggle-mod', 'backup-saves'].includes(act)) ev.preventDefault();
  switch (act) {
    case 'nav': navigate('#/' + el.dataset.nav); break;
    case 'back-library': backToLibraryFromTopic(); break;
    case 'open-game': openGameFromCard(el); break;
    case 'lib-filter': state.libFilter = el.dataset.filter; { const v = $('#view'); if (v) { v.innerHTML = renderLibraryHTML(); afterLibraryRender(); } } break;
    case 'lib-cat': state.libCat = el.dataset.cat || 'all'; { const v = $('#view'); if (v) { v.innerHTML = renderLibraryHTML(); afterLibraryRender(); } } break;
    case 'sync-steam': syncSteamProgress(el); break;
    case 'progress-open': navigate(hashFor('topic', el.dataset.id, 'progress')); break;
    case 'open-game-page': navigate(hashFor('topic', el.dataset.id, 'overview')); break;
    case 'progress-refresh': loadProgressPage(true); break;
    case 'steam-save-cfg': saveSteamConfig(); break;
    case 'add-game': openAddGameModal(); break;
    case 'gp-search-go': { const G = gpState(); const inp = $('#gpQ'); G.q = (inp ? inp.value : '').trim(); G.page = 1; G.detail = null; G.error = ''; loadGp(true); break; }
    case 'gp-source': setGpSource(el.dataset.val || 'all'); break;
    case 'gp-status': setGpFilter({ status: el.dataset.val || 'all' }); break;
    case 'gp-genre': { const G = gpState(); const v = el.dataset.val || ''; setGpFilter({ genre: G.genre === v ? '' : v }); break; }
    case 'gp-page': { const G = gpState(); const p = Math.max(1, Number(el.dataset.page) || 1); if (p === G.page) break; G.page = p; G.detail = null; const main = $('#gpMain'); if (main) main.scrollTop = 0; loadGp(); break; }
    case 'gp-open': openGpDetail(el.dataset.key || ''); break;
    case 'gp-back': { const G = gpState(); G.detail = null; G.detailBusy = false; renderGpMain(); break; }
    case 'gp-add-confirm': confirmGpAdd(); break;
    case 'gp-retry': loadGp(true); break;
    case 'gp-reset-filters': setGpFilter({ status: 'all', genre: '' }); break;
    case 'gp-source-steam': setGpSource('steam'); break;
    case 'gp-steam-example': { const G = gpState(); const q = el.dataset.q || ''; G.q = q; G.page = 1; G.detail = null; const inp = $('#gpQ'); if (inp) inp.value = q; loadGp(true); break; }
    case 'refresh-manifest': doRefreshManifest(); break;
    case 'open-discover': state.rec.tab = 'lib'; navigate('#/discover'); break;
    case 'scan-local': openScanLocalModal(); break;
    case 'scan-toggle': { const k = el.dataset.key; if (!k) break; const it = (state.scanCandidates || []).find(x => x.key === k); if (!it || it.alreadyInLibrary) break; const arr = new Set(state.scanSelected || []); if (arr.has(k)) arr.delete(k); else arr.add(k); state.scanSelected = [...arr]; renderScanModal(); break; }
    case 'scan-select-all': { const fresh = (state.scanCandidates || []).filter(x => !x.alreadyInLibrary).map(x => x.key); const cur = new Set(state.scanSelected || []); state.scanSelected = fresh.every(k => cur.has(k)) ? [] : fresh; renderScanModal(); break; }
    case 'scan-add-games': addScannedGames(); break;
    case 'game-fav': ev.preventDefault(); toggleGameFavorite(el.dataset.id); break;
    case 'cover-edit': openCoverEditor(el.dataset.id); break;
    case 'cover-source': openCoverSourceModal(el.dataset.id); break;
    case 'cover-credits': openCoverCreditsModal(); break;
    case 'cover-save': saveCoverEditor(false); break;
    case 'cover-reset': saveCoverEditor(true); break;
    case 'ce-pos': { const E = state.coverEdit; if (E) { E.pos = el.dataset.pos || '50% 50%'; updateCoverEditorPreview(); } break; }
    case 'restore-saves': restoreSavesConfirm(el.dataset.id, el.dataset.name); break;
    case 'confirm-restore': doRestoreSaves(el.dataset.id, el.dataset.name); break;
    case 'set-language': {
      const code = el.dataset.lang || 'auto';
      if (!(code === 'auto' || (window.XI18N && XI18N.CODES.includes(code)))) break;
      if (await saveSetting({ language: code })) {
        boot.settings.language = code; state.rec.trans = '';
        const next = window.XI18N ? await XI18N.setLanguage(code) : code;
        const lname = code === 'auto' ? ('跟随系统（' + (window.XI18N ? XI18N.systemLabel() : '') + '）') : ((window.XI18N && (XI18N.LANGS.find(x => x.code === code) || {}).native) || code);
        toast(`界面语言已设为：${lname}`, 'ok');
        rerenderSettingsPane();
        if (window.XI18N && XI18N._flush) XI18N._flush();
        if (state.rec && state.rec.detail && !$('#modalRoot').classList.contains('hidden') && state.rec.autoTrans) translateCurrentMod(true);
        if (state.nav === 'discover' && state.rec.tab === 'lib' && state.rec.data) scheduleRecTranslate(160);
        if (state.nav === 'discover' && state.rec.tab === 'web' && state.discover && state.discover.data) scheduleDiscoverTranslate(160);
      }
      break;
    }
    case 'reapply-language': { if (window.XI18N) { XI18N.setLanguage((boot.settings && boot.settings.language) || 'auto'); if (XI18N._flush) XI18N._flush(); toast('正在重新翻译当前页面（已翻译过的文本会直接用本机缓存）', 'ok'); } break; }
    case 'set-theme': setThemeMode(el.dataset.theme); break;
    case 'theme-skin': setThemeSkin(el.dataset.skin || 'default'); break;
    case 'theme-bg-preset': setThemeBgColor(el.dataset.color || ''); break;
    case 'pick-theme-bg': { const inp = $('#themeBgFile'); if (inp) { inp.value = ''; inp.click(); } break; }
    case 'apply-theme-bg-url': applyThemeBgUrl(); break;
    case 'sync-wallpaper': syncWallpaperTheme(); break;
    case 'toggle-wallpaper-follow': saveSetting({ wallpaperAutoFollow: !(boot.settings.wallpaperAutoFollow !== false) }).then(ok => { if (ok) { if (boot.settings.wallpaperAutoFollow !== false) checkWallpaperAutoFollow(); rerenderSettingsPane(); toast(boot.settings.wallpaperAutoFollow !== false ? '已开启自动跟随桌面壁纸' : '已关闭自动跟随', 'ok'); } }); break;
    case 'toggle-color-wheel': state.tools.colorWheelOpen = !state.tools.colorWheelOpen; if (state.tools.colorWheelOpen) state.tools.wheelColor = (boot.settings && boot.settings.themeBgColor) || '#0b1220'; rerenderSettingsPane(); break;
    case 'apply-cw-color': { const v = (($('#cwHex') || {}).value || '').trim(); if (!/^#[0-9a-f]{6}$/i.test(v)) { toast('请输入 #RRGGBB 格式的颜色，例如 #d65a94', 'warn'); break; } xiSaveWheelColor(v); break; }
    case 'md-like': mdLikeToggle(el.dataset.id || ''); break;
    case 'md-comment-send': mdSendComment(el.dataset.id || ''); break;
    case 'md-github-discuss': mdOpenGithubDiscuss(el.dataset.id || '', el.dataset.title || ''); break;
    case 'tool-conflicts': toolRunConflicts(); break;
    case 'tool-checkup': toolRunCheckup(); break;
    case 'tool-checkup-copy': { const K = state.tools.checkup; if (!K) break; const lines = [`XI MOD 游戏体检 · ${K.gameName} · ${K.score}/100（${K.grade}）`, '统计：' + JSON.stringify(K.stats), ...(K.issues || []).map(x => `[${x.level}] ${x.title} — ${x.detail || ''} → ${x.suggestion || ''}`)]; xiCopyText(lines.join('\n'), '体检报告已复制'); break; }
    case 'tool-lang-search': toolRunLangSearch(); break;
    case 'tool-timeline': toolLoadTimeline(); break;
    case 'tool-snapshot': toolSnapshotNow(); break;
    case 'tool-restore-save': restoreSavesConfirm(el.dataset.id || '', el.dataset.name || ''); break;
    case 'toggle-save-auto': saveSetting({ saveAutoSnapshot: !(boot.settings.saveAutoSnapshot !== false) }).then(ok => { if (ok) { rerenderSettingsPane(); toast(boot.settings.saveAutoSnapshot !== false ? '已开启自动存档快照' : '已关闭自动存档快照', 'ok'); } }); break;
    case 'toggle-nightly': saveSetting({ nightlySync: !boot.settings.nightlySync }).then(ok => { if (ok) { rerenderSettingsPane(); toast(boot.settings.nightlySync ? '已开启夜间自动同步' : '已关闭夜间自动同步', 'ok'); } }); break;
    case 'theme-pack-export': themePackExport(); break;
    case 'theme-pack-import': themePackImport(); break;
    case 'lan-share': toolLanShare(el); break;
    case 'lan-stop': api('/api/v2/lan/stop', { method: 'POST', body: {} }).then(() => { state.tools.lan = { sharing: false }; rerenderSettingsPane(); toast('已停止局域网分享', 'ok'); }).catch(e => toast(e.message, 'err')); break;
    case 'lan-receive': toolLanReceive(); break;
    case 'copy-lan-url': xiCopyText(el.dataset.url || '', '局域网分享地址已复制'); break;
    case 'save-community-name': { const v = (($('#fbNickname') || {}).value || '').trim(); if (!v) { toast('昵称不能为空', 'warn'); break; } xiSaveCommunityIdentity({ nickname: v }); rerenderSettingsPane(); toast('评论昵称已保存：' + xiCommunityIdentity().nickname, 'ok'); break; }
    case 'feedback-save': feedbackSubmit('save'); break;
    case 'feedback-submit': feedbackSubmit('submit'); break;
    case 'feedback-refresh': loadFeedbackList().then(() => toast('反馈记录已刷新', 'ok')); break;
    case 'feedback-delete': api('/api/v2/feedback/delete', { method: 'POST', body: { id: el.dataset.id || '' } }).then(r => { state.tools.feedbackItems = r.items || []; rerenderSettingsPane(); toast('已删除这条反馈', 'ok'); }).catch(e => toast(e.message, 'err')); break;
    case 'feedback-github': { const v = feedbackFormValues(); if (!v.content) { toast('先写点反馈内容', 'warn'); break; } const url = feedbackIssueUrl(v.type, v.content, v.contact); api('/api/open-url', { method: 'POST', body: { url } }).then(() => toast('已打开 GitHub 新建 Issue 页面，登录后提交即可', 'ok')).catch(e => toast(e.message, 'err')); break; }
    case 'feedback-mail': { const v = feedbackFormValues(); if (!v.content) { toast('先写点反馈内容', 'warn'); break; } const url = `mailto:3284954548@qq.com?subject=${encodeURIComponent('[XI MOD 反馈] ' + v.type)}&body=${encodeURIComponent(v.content + '\n\n版本：' + (boot.version || '') + '\n联系方式：' + (v.contact || ''))}`; try { const a = document.createElement('a'); a.href = url; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 500); toast('已调用系统邮件客户端', 'ok'); } catch (e) { toast(e.message, 'err'); } break; }
    case 'feedback-package': { const T = state.tools; T.feedbackBusy = true; rerenderSettingsPane(); api('/api/feedback/package', { method: 'POST', body: { clientDiag: 'version=' + (boot.version || '') + '; ' + (feedbackFormValues().content || '') } }).then(r => { T.feedbackBusy = false; rerenderSettingsPane(); const a = document.createElement('a'); a.href = withToken(r.downloadUrl || ''); a.download = r.name || 'XI-MOD-feedback.zip'; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 800); toast('诊断包已生成并开始下载：' + (r.name || ''), 'ok'); }).catch(e => { T.feedbackBusy = false; rerenderSettingsPane(); toast('生成诊断包失败：' + e.message, 'err'); }); break; }
    case 'open-external-url': { const u = el.dataset.url || ''; if (u) api('/api/open-url', { method: 'POST', body: { url: u } }).catch(e => toast(e.message, 'err')); break; }
    case 'set-ui-opacity': setUiOpacity(Number(el.dataset.opacity) || 100, true); break;
    case 'custom-sources': openCustomSourcesModal(); break;
    case 'custom-source-open': await openCustomSource(el.dataset.id || ''); break;
    case 'community-open': await openCommunity(el.dataset.id || ''); break;
    case 'open-communities': openCommunitiesModal(); break;
    case 'custom-source-add': {
      const name = (($('#csName') || {}).value || '').trim();
      const url = (($('#csUrl') || {}).value || '').trim();
      if (!name) { toast('请填写来源名称', 'warn'); break; }
      if (!/^https?:\/\/[^\s]+$/i.test(url)) { toast('请填写 http(s) 开头的链接，例如 https://example.com/mods?q={q}', 'warn'); break; }
      const list = parseCustomSources();
      if (list.length >= 24) { toast('最多添加 24 个自定义来源', 'warn'); break; }
      if (list.some(x => x.url.toLowerCase() === url.toLowerCase())) { toast('这个链接已经添加过了', 'warn'); break; }
      const id = 'cs' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      list.push({ id, name: name.slice(0, 30), url });
      if (!(await saveCustomSources(list))) break;
      toast('已添加自定义来源：' + name, 'ok');
      await refreshAfterCustomSourceChange();
      openCustomSourcesModal();
      break;
    }
    case 'custom-source-del': {
      const id = el.dataset.id || ''; const list = parseCustomSources(); const tar = list.find(x => x.id === id); if (!tar) break;
      if (!(await saveCustomSources(list.filter(x => x.id !== id)))) break;
      toast('已删除自定义来源：' + tar.name, 'ok');
      await refreshAfterCustomSourceChange();
      openCustomSourcesModal();
      break;
    }
    case 'palette-fix': applyPaletteFix(el.dataset.id); break;
    case 'rec-tab': {
      state.rec.tab = ['web', 'fling'].includes(el.dataset.tab) ? el.dataset.tab : 'lib';
      if (state.nav === 'discover') {
        $('#view').innerHTML = renderDiscoverHTML();
        if (state.rec.tab === 'lib') { if (!state.rec.data) loadRec(); else { refreshRecDOM(true); if (state.rec.selectedId && !state.rec.detail) loadRecDetail(state.rec.selectedId, true); } }
        else if (state.rec.tab === 'fling') flingInit();
        else if (!state.discover.data && !state.discover.loading) loadDiscover();
        else { discoverTransPaint(); if (state.rec.autoTrans) scheduleDiscoverTranslate(80); }
      }
      break;
    }
    case 'fling-search': flingDoSearch(); break;
    case 'fling-use-game': { const g = gameById(el.dataset.id); if (g) { state.fling.q = flingGameQuery(g); const inp = $('#flingQ'); if (inp) inp.value = state.fling.q; flingDoSearch(); } break; }
    case 'fling-detail': flingOpenDetail(el.dataset.id, el.dataset.url || ''); break;
    case 'fling-pick-game': { state.fling.targetGame = el.dataset.id || ''; if (state.fling.detail) openModal(flingDetailHTML(state.fling.detail), { wide: true }); break; }
    case 'fling-deploy': flingDeploy(el.dataset.idx); break;
    case 'fling-launch': flingLaunch(el.dataset.id || ''); break;
    case 'fling-refresh-deployed': flingLoadDeployed(false); break;
    case 'clear-search': {
      const id = el.dataset.target || ''; const inp = $('#' + id); if (!inp) break;
      inp.value = '';
      if (id === 'recQ') { clearTimeout(recLiveSearchTimer); state.rec.q = ''; state.rec.page = 1; state.rec.selectedId = ''; loadRec(); }
      else if (id === 'discQ') { clearTimeout(discLiveSearchTimer); state.discover.q = ''; collectDiscoverInputs(); loadDiscover(); }
      else if (id === 'libSearch') { state.libQuery = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); }
      inp.focus();
      break;
    }
    case 'rec-search': { clearTimeout(recLiveSearchTimer); const q = $('#recQ'); state.rec.q = q ? q.value.trim() : state.rec.q; state.rec.page = 1; state.rec.selectedId = ''; loadRec(); break; }
    case 'rec-live': { const R = state.rec; R.live = !R.live; R.page = 1; R.selectedId = ''; if (R.live) { R.liveLoading = true; refreshRecDOM(false); if (R.data && R.data.items) { R.data.liveCount = undefined; } } loadRec(); break; }
    case 'rec-set': { const R = state.rec; const k = el.dataset.key; if (['game', 'source', 'group', 'tag', 'category', 'section'].includes(k)) { R[k] = el.dataset.val || ((k === 'source' || k === 'group' || k === 'tag' || k === 'category' || k === 'section') ? 'all' : ''); if (k === 'game' || k === 'group') { R.tag = 'all'; if (k === 'game') R.group = 'all'; } R.page = 1; R.detail = null; saveRecPrefs(); loadRec(); } break; }
    case 'rec-tags-toggle': { state.rec.tagsOpen = !state.rec.tagsOpen; refreshRecDOM(); break; }
    case 'rec-clear-tax': { const R = state.rec; R.group = 'all'; R.tag = 'all'; R.page = 1; R.detail = null; loadRec(); break; }
    case 'rec-toggle': { const R = state.rec; const k = el.dataset.key; if (['favorite', 'installed', 'coverOnly', 'directOnly'].includes(k)) { R[k] = !R[k]; R.page = 1; R.selectedId = ''; R.detail = null; saveRecPrefs(); loadRec(); } break; }
    case 'xi-sync-all': startCatalogSyncUi({ all: true }); break;
    case 'xi-sync-game': { const gid = el.dataset.id || state.rec.game || state.gameId || ''; startCatalogSyncUi(gid ? { gameId: gid, force: false } : { all: true }); break; }
    case 'catalog-refresh': { const gid = el.dataset.id || state.rec.game || state.gameId || ''; startCatalogSyncUi(gid ? { gameId: gid, force: true } : { all: true, force: true }); break; }
    case 'toggle-adult18': {
      const next = !(boot.settings && boot.settings.showAdult18);
      const ok = await saveSetting({ showAdult18: next });
      if (!ok) break;
      state.rec.data = null;
      toast(next ? '已允许显示 18+ 内容，正在重新抓取目录…' : '已关闭 18+ 内容显示', next ? 'ok' : 'warn');
      if (state.nav === 'discover') await render(); else rerenderSettingsPane();
      if (next) {
        const gid = state.rec.game || '';
        await startCatalogSyncUi(gid ? { gameId: gid, force: true } : { all: true, force: true });
      } else if (state.nav === 'discover' && state.rec.tab === 'lib') {
        await loadRec();
      }
      break;
    }
    case 'xi-sync-cancel': cancelCatalogSyncUi(); break;
    case 'xi-sync-panel': loadSyncStatus(true).then(() => openSyncPanel()); break;
    case 'xi-life-open': openModsLifecycleModal(el.dataset.id || state.gameId || ''); break;
    case 'xi-life-rollback': rollbackModSnapshot(el.dataset.id); break;
    case 'xi-upd-diff': openUpdateDiffModal(el); break;
    case 'xi-game-uninstall': confirmUninstallGame(el.dataset.id || state.gameId || '', el.dataset.name || ''); break;
    case 'xi-game-uninstall-confirm': {
      const id = el.dataset.id || '', method = el.dataset.method || '';
      if (!id) break;
      const old = el.innerHTML; el.disabled = true; el.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 正在处理…';
      try {
        const r = await api('/api/v2/games/' + encodeURIComponent(id) + '/uninstall', { method: 'POST', body: { method } });
        closeModal(true);
        toast(r.message || '已开始卸载', 'ok');
        if (method === 'directory') {
          await reloadBoot(true);
          if (state.nav === 'topic' && state.gameId === id) {
            try { const d = await api('/api/v2/games/' + encodeURIComponent(id)); if (state.topic) state.topic.game = d.game; renderCurrentTopicPanel(); } catch {}
          } else if (state.nav === 'library') await render();
        }
      } catch (e) { el.disabled = false; el.innerHTML = old; toast('卸载失败：' + e.message, 'err'); }
      break;
    }
    case 'xi-playtime-sync': {
      const id = el.dataset.id || state.gameId || '';
      if (!id) break;
      const old = el.innerHTML; el.disabled = true; el.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 同步中…';
      try {
        const r = await api('/api/v2/playtime/sync', { method: 'POST', body: { gameId: id } });
        if (r.game) {
          const idx = boot.games.findIndex(x => x.id === id); if (idx >= 0) boot.games[idx] = Object.assign({}, boot.games[idx], r.game);
          if (state.topic && state.topic.game && state.topic.game.id === id) state.topic.game = Object.assign({}, state.topic.game, r.game);
        }
        renderCurrentTopicPanel();
        const pt = r.playtime || (r.game && r.game.playtime) || {};
        const bits = [];
        if (pt.steamMinutes) bits.push((pt.steamSource || 'Steam') + ' ' + fmtPlaytimeMinutes(pt.steamMinutes));
        if (pt.saveMinutes) bits.push('存档 ' + fmtPlaytimeMinutes(pt.saveMinutes));
        if (pt.trackedMs >= 60000) bits.push('本机计时 ' + fmtPlaytimeMinutes(pt.trackedMs / 60000));
        toast('时长已同步：' + (bits.length ? bits.join(' · ') : '暂未发现时长记录'), (r.steamApi && r.steamApi.error) ? 'warn' : 'ok');
      } catch (e) { el.disabled = false; el.innerHTML = old; toast('同步时长失败：' + e.message, 'err'); }
      break;
    }
    case 'xi-game-remove': confirmRemoveGame(el.dataset.id || '', el.dataset.name || '', el.dataset.builtin || '0'); break;
    case 'xi-game-remove-confirm': { const id = el.dataset.id || '', name = el.dataset.name || id; el.disabled = true; try { const r = await api('/api/v2/games/remove', { method: 'POST', body: { gameId: id } }); closeModal(true); await reloadBoot(true); toast(r.message || `已从游戏库移除「${name}」${r.type === 'builtin-hidden' ? '（内置预设仅隐藏，可恢复）' : '，未删除本机文件'}`, 'ok'); if (String(location.hash || '').includes('/game/')) navigate('#/library'); else if (state.nav === 'library') await render(); } catch (e) { el.disabled = false; toast('移除失败：' + e.message, 'err'); } break; }
    case 'xi-game-restore': { const b = el; b.disabled = true; await doRestoreGame(el.dataset.id || ''); b.disabled = false; break; }
    case 'xi-import-hint': { const gid = state.life.gameId || state.gameId || ''; closeModal(); state.importBox.gameId = gid; openImportPicker(); break; }
    case 'xi-col-open': openCollectionsModal(); break;
    case 'xi-col-add-current': addCurrentModToCollection(); break;
    case 'xi-col-create': { const name = (($('#colNewName') || {}).value || '').trim() || ('我的 Mod 集合 ' + ((state.cols && state.cols.list.length) || 0 + 1)); colAction({ action: 'create', name, gameId: state.rec.game || state.gameId || '' }); break; }
    case 'xi-col-delete': { if (el.dataset.id) colAction({ action: 'delete', id: el.dataset.id }).then(async () => { const lr = await api('/api/v2/collections'); state.cols = { list: lr.collections || [], activeId: ((lr.collections || [])[0] || {}).id || '' }; renderCollectionsModal(); }); break; }
    case 'xi-col-export': { const id = el.dataset.id; if (!id) break; try { const r = await api('/api/v2/collections', { method: 'POST', body: { action: 'export', collectionId: id } }); const out = $('#colCodeOut'); if (out) out.textContent = r.code; try { await navigator.clipboard.writeText(r.code); toast('分享码已生成并复制到剪贴板（' + r.count + ' 个 Mod）', 'ok'); } catch { toast('分享码已生成，请手动复制', 'ok'); } } catch (e) { toast('导出失败：' + e.message, 'err'); } break; }
    case 'xi-col-import': { const code = (($('#colCodeInput') || {}).value || '').trim(); if (!code) { toast('请先粘贴 XIMOD1: 分享码', 'warn'); break; } try { const r = await api('/api/v2/collections', { method: 'POST', body: { action: 'import', code } }); state.cols = { list: (await api('/api/v2/collections')).collections || [], activeId: r.collection && r.collection.id }; renderCollectionsModal(); toast(`已导入集合「${r.collection.name}」· ${r.count} 个 Mod`, 'ok'); } catch (e) { toast('导入失败：' + e.message, 'err'); } break; }
    case 'xi-col-remove': { const col = (state.cols && state.cols.list || []).find(c => c.id === el.dataset.col); if (col) colAction({ action: 'remove-item', collectionId: col.id, itemId: el.dataset.id }).then(async () => { const lr = await api('/api/v2/collections'); state.cols = { list: lr.collections || [], activeId: col.id }; renderCollectionsModal(); }); break; }
    case 'xi-col-move': { const col = (state.cols && state.cols.list || []).find(c => c.id === (state.cols && state.cols.activeId)); if (!col) break; const ids = (col.items || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0)).map(x => x.id); const i = ids.indexOf(el.dataset.id); const j = i + Number(el.dataset.dir || 0); if (i < 0 || j < 0 || j >= ids.length) break; [ids[i], ids[j]] = [ids[j], ids[i]]; colAction({ action: 'reorder', collectionId: col.id, ids }).then(async () => { const lr = await api('/api/v2/collections'); state.cols = { list: lr.collections || [], activeId: col.id }; renderCollectionsModal(); }); break; }
    case 'xi-col-install-plan': await openCollectionInstallPlan(el.dataset.col || '', el.dataset.game || ''); break;
    case 'xi-col-back': openCollectionsModal(); break;
    case 'xi-col-queue-all': { const b = el; b.disabled = true; const old = b.innerHTML; b.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 排队中…'; await xiColQueueAll(el.dataset.col || ''); b.disabled = false; b.innerHTML = old; break; }
    case 'xi-col-plan-dl': { const idx = Number(el.dataset.idx); if (state.colPlan) { const t = await xiColPlanDownloadIdx(idx); if (t) { toast('已加入顺序下载队列；完成后会自动弹出导入确认', 'ok'); try { await fetchDownloads(true); } catch {} } } break; }
    case 'xi-col-apply-order': { const b = el; b.disabled = true; await xiColApplyOrder(el.dataset.col || '', el.dataset.game || ''); b.disabled = false; break; }
    case 'mod-view-set': {
      const v = el.dataset.view === 'list' ? 'list' : 'card';
      if (state.modView === v) break;
      state.modView = v;
      try { localStorage.setItem('xi_mod_view', v); } catch {}
      applyTopicTabInPlace('mods', { fromPop: true });
      const grid = $('#xiModGrid');
      if (grid && !state.reduceMotion) { grid.classList.add('xi-view-enter'); setTimeout(() => grid.classList.remove('xi-view-enter'), 380); }
      toast(v === 'card' ? '已切换为卡片视图：点击卡片查看详情或原站' : '已切换为列表视图', 'ok');
      break;
    }
    case 'xi-mod-open': xiOpenModDetail(el.dataset.game || state.gameId, el.dataset.mod); break;
    case 'xi-mod-detail-toggle': {
      const gid = el.dataset.game || state.gameId, mid = el.dataset.mod;
      await toggleMod(gid, mid, el.dataset.enabled === '1');
      xiOpenModDetail(gid, mid);
      break;
    }
    case 'xi-mod-find-online': {
      const q = String(el.dataset.q || '').trim();
      if (!q) break;
      closeModal();
      Object.assign(state.rec, { tab: 'lib', q, page: 1, selectedId: '', detail: null, data: null, loading: false });
      navigate('#/discover');
      setTimeout(() => { const qi = $('#recQ'); if (qi) qi.value = q; }, 120);
      break;
    }
    case 'xi-av-scan': avScanOne(el.dataset.game || state.gameId, el.dataset.mod, el.dataset.name || '', el); break;
    case 'xi-av-scan-all': avScanAll(el); break;
    case 'xi-av-result': avOpenResult(el.dataset.game || state.gameId, el.dataset.mod); break;
    case 'xi-av-status': avOpenStatusModal(); break;
    case 'xi-av-goto-settings': { closeModal(); state.settingsTab = 'sources'; navigate('#/settings'); setTimeout(() => { const t = $('#setKey_virusTotalApiKey'); if (t) { try { t.scrollIntoView({ block: 'center', behavior: state.reduceMotion ? 'auto' : 'smooth' }); t.focus(); } catch {} } }, 260); break; }
    case 'xi-glossary-export': xiExportGlossary(el.dataset.format || 'json'); break;
    case 'xi-glossary-manage': openGlossaryModal(); break;
    case 'xi-gloss-term-add': { const from = (($('#glNewFrom') || {}).value || '').trim(), to = (($('#glNewTo') || {}).value || '').trim(); if (!from || !to) { toast('请填写原词和统一译名', 'warn'); break; } const terms = xiGlossCollectFromDOM().concat([{ id: 'term_' + Date.now(), from, to }]); const map = new Map(); for (const t of terms) { if (t.from.trim() && t.to.trim()) map.set(t.from.trim().toLowerCase(), t); } state.gloss = { terms: Array.from(map.values()) }; xiSaveGlossaryTerms(state.gloss.terms); renderGlossaryModal(); toast(`已添加术语「${from} → ${to}」，翻译时会自动替换`, 'ok'); break; }
    case 'xi-gloss-term-save': { const terms = xiGlossCollectFromDOM(); state.gloss = { terms }; xiSaveGlossaryTerms(terms); renderGlossaryModal(); toast('术语词条已保存', 'ok'); break; }
    case 'xi-gloss-term-del': { const idx = Number(el.dataset.idx); const terms = xiGlossCollectFromDOM(); terms.splice(idx, 1); state.gloss = { terms }; xiSaveGlossaryTerms(terms); renderGlossaryModal(); toast('已删除该术语词条', 'ok'); break; }
    case 'xi-gloss-pair-del': { const id = el.dataset.id || ''; const arr = xiGlossary().filter(x => x.id !== id); try { localStorage.setItem('xi_glossary', JSON.stringify(arr)); } catch {} renderGlossaryModal(); toast('已删除该整段译文', 'ok'); break; }
    case 'xi-gloss-terms-export': xiExportTermsCSV(); break;
    case 'xi-test-key': await xiTestKey(el); break;
    case 'xi-gp-remap': state.gp.capture = ''; openGpRemapModal(); break;
    case 'xi-gp-capture': state.gp.capture = el.dataset.key || ''; openGpRemapModal(); break;
    case 'xi-gp-reset': { try { localStorage.removeItem('xi_gp_map'); } catch {} state.gp.capture = ''; openGpRemapModal(); toast('手柄映射已恢复默认', 'ok'); break; }
    case 'xi-gp-toggle-cursor': { xiToggleVirtualCursor(); openGpRemapModal(); break; }
    case 'xi-gp-export': xiGpExportMapping(); break;
    case 'xi-toggle-autosync': { const cur = boot.settings.autoSyncCatalog !== false; if (await saveSetting({ autoSyncCatalog: !cur })) { boot.settings.autoSyncCatalog = !cur; toast(!cur ? '已开启自动同步全站目录' : '已暂停自动同步', 'ok'); rerenderSettingsPane(); } break; }
    case 'xi-reset-sync': { try { await api('/api/v2/catalog/sync/reset', { method: 'POST', body: {} }); toast('已重置全站同步缓存，将重新补齐', 'ok'); await loadSyncStatus(true); if (state.nav === 'discover') loadRec(); } catch (e) { toast(e.message, 'err'); } break; }
    case 'xi-sync-stats': loadSyncStatus(true).then(() => toast(`已缓存 ${fmtNum(state.sync.status.cachedItems || 0)} 条，${(state.sync.status.jobs || []).length} 个来源任务`, 'ok')); break;
    case 'xi-reset-key': break;
    case 'rec-reset': { const R = state.rec; Object.assign(R, { q: '', game: '', source: 'all', group: 'all', tag: 'all', category: 'all', section: 'all', favorite: false, installed: false, coverOnly: false, directOnly: false, live: false, page: 1, selectedId: '', detail: null, trans: '' }); const qi = $('#recQ'); if (qi) qi.value = ''; saveRecPrefs(); loadRec(); break; }
    case 'rec-ai-search': { const q2 = el.dataset.q || ''; const R = state.rec; R.q = q2; R.page = 1; R.selectedId = ''; const qi = $('#recQ'); if (qi) qi.value = q2; loadRec(); break; }
    case 'rec-retry': loadRec(); break;
    case 'rec-to-web': recToWeb(); break;
    case 'rec-select': switchRecSelection(el.dataset.id); break;
    case 'rec-pagesize-menu': {
      const R = state.rec; R.pageSizeOpen = !R.pageSizeOpen;
      const m = $('#recPageSizeMenu'), b = $('#recPageSizeBtn');
      if (m) m.classList.toggle('open', R.pageSizeOpen);
      if (b) b.setAttribute('aria-expanded', R.pageSizeOpen ? 'true' : 'false');
      break;
    }
    case 'rec-pagesize-set': {
      const R = state.rec; const val = [48, 96, 120].includes(Number(el.dataset.val)) ? Number(el.dataset.val) : 48;
      R.pageSizeOpen = false; R.pageSize = val; R.page = 1; R.selectedId = '';
      const m = $('#recPageSizeMenu'), b = $('#recPageSizeBtn');
      if (m) m.classList.remove('open');
      if (b) { b.setAttribute('aria-expanded', 'false'); b.innerHTML = `每页 ${val} 条 ${ic('down', 12)}`; }
      saveRecPrefs(); loadRec(); break;
    }
    case 'rec-auto-trans': {
      const R = state.rec; R.autoTrans = !R.autoTrans; R.transErr = ''; state.discover.transErr = '';
      try { localStorage.setItem('xi_auto_translate_mods', R.autoTrans ? '1' : '0'); } catch {}
      if (R.tab === 'web') {
        discoverTransPaint();
        if (R.autoTrans) { toast('已开启自动翻译：外文标题和简介会显示为当前界面语言（机器翻译）', 'ok'); scheduleDiscoverTranslate(40); }
        else { toast('已关闭自动翻译，显示原文', 'ok'); }
      } else {
        recTransPaint();
        if (R.autoTrans) { toast('已开启自动翻译：外文标题和简介会显示为当前界面语言（机器翻译）', 'ok'); scheduleRecTranslate(40); }
        else { toast('已关闭自动翻译，显示原文', 'ok'); }
      }
      break;
    }
    case 'rec-trans-retry': { state.rec.transErr = ''; state.discover.transErr = ''; if (state.rec.tab === 'web') translateDiscoverPage(true); else translateRecPage(true); break; }
    case 'rec-open-detail': openModDetail(el.dataset.id || state.rec.selectedId); break;
    case 'rec-fav': { ev.preventDefault(); ev.stopPropagation(); toggleRecFavorite(el.dataset.id || state.rec.selectedId); break; }
    case 'rec-page': { const p = Math.max(1, Number(el.dataset.page) || 1); const old = state.rec.page || 1; state.rec.page = p; state.rec.selectedId = ''; state.rec.detail = null; const appending = p > old; loadRec({ append: appending }); if (!appending) { const v = $('#view'); if (v) v.scrollTo({ top: 0, behavior: state.reduceMotion ? 'auto' : 'smooth' }); } break; }
    case 'rec-goto-game': navigate(hashFor('topic', el.dataset.id || 'gta6', 'mods')); break;
    case 'open-rec-game': { const R = state.rec; Object.assign(R, { tab: 'lib', q: '', game: el.dataset.id || '', source: 'all', group: 'all', tag: 'all', category: 'all', section: 'all', favorite: false, installed: false, live: false, page: 1, selectedId: '', detail: null, trans: '' }); navigate('#/discover'); break; }
    case 'rec-related-open': openModDetail(el.dataset.id); break;
    case 'mod-translate': translateCurrentMod(); break;
    case 'mod-orig-toggle': state.rec.showOrig = !state.rec.showOrig; if (state.rec.detail) openModal(modDetailHTML(state.rec.detail), { xwide: true }); break;
    case 'copy-link': { const url = el.dataset.url || ''; if (!url) break; try { await navigator.clipboard.writeText(url); toast('已复制来源链接', 'ok'); } catch (e) { toast('复制失败，请手动复制：' + url, 'err'); } break; }
    case 'open-url': { const url = el.dataset.url; if (!url) break; try { await api('/api/open-url', { method: 'POST', body: { url } }); } catch (e) { toast('无法打开链接：' + e.message, 'err'); } break; }
    case 'open-link': { ev.preventDefault(); openInAppBrowser(el.dataset.url || '', el.dataset.game || ''); break; }
    case 'browser-go': {
        const inp = $('#inAppUrl'); const v = inp ? inp.value.trim() : '';
        if (!v) { toast('请先输入网址', 'warn'); break; }
        const u = normalizeWebUrl(v);
        if (!u) { toast('网址格式不正确，例如 https://example.com', 'err'); break; }
        loadInAppPage(u);
        break;
      }
    case 'browser-back': { if (state.browser.history.length > 1) { state.browser.history.pop(); const prev = state.browser.history[state.browser.history.length - 1]; loadInAppPage(prev, true); } break; }
    case 'browser-reload': loadInAppPage(state.browser.url); break;
    case 'browser-external': {
        const inp = $('#inAppUrl');
        const u = normalizeWebUrl((inp && inp.value.trim()) || (state.browser && state.browser.url) || '');
        if (!u) { toast('请先输入要打开的网址', 'warn'); break; }
        try { await api('/api/open-url', { method: 'POST', body: { url: u } }); toast('已用系统浏览器打开', 'ok'); }
        catch (e) { toast('无法打开系统浏览器：' + e.message, 'err'); }
        break;
      }
    case 'update-check': checkAppUpdate(false, true); break;
    case 'update-open': openUpdateModal(); break;
    case 'update-goto-settings': { closeModal(true); state.settingsTab = 'update'; navigate('#/settings'); break; }
    case 'toggle-auto-update': { const cur = boot.settings.autoCheckUpdate !== false; if (await saveSetting({ autoCheckUpdate: !cur })) { boot.settings.autoCheckUpdate = !cur; state.update.lastAutoAt = 0; startAutoUpdatePolling(); toast(!cur ? '已开启自动接收更新推送' : '已关闭自动检查更新', 'ok'); rerenderSettingsPane(); } break; }
    case 'update-apply': applyAppUpdate(); break;
    case 'update-install': installStagedUpdateNow(); break;
    case 'update-cancel-auto': cancelAutoInstall(); break;
    case 'open-site-docs': { const url = el.dataset.url; if (url) { try { await api('/api/open-url', { method: 'POST', body: { url } }); } catch (e) { toast(e.message, 'err'); } } break; }
    case 'go-tab': case 'topic-tab': {
      const tab = el.dataset.tab;
      if (state.nav === 'topic' && state.topic && state.topic.game && state.topic.game.id === state.gameId) applyTopicTabInPlace(tab);
      else navigate(hashFor('topic', state.gameId, tab));
      break;
    }
    case 'refresh-topic': { const old = el.innerHTML; el.disabled = true; el.innerHTML = `${ic('refresh', 14)} 扫描中…`; toast('正在重新检测…'); try { const r = await refreshTopicOnly(); if (r && r.error) toast('扫描未完成：' + r.error, 'err'); else toast(`重新扫描完成：发现 ${r && r.total != null ? r.total : 0} 个 Mod 入口`, 'ok'); } catch (e) { toast('扫描失败：' + e.message, 'err'); } finally { el.disabled = false; el.innerHTML = old; } break; }
    case 'refresh-launchers': { if (state.nav === 'topic' && state.topic) { state.topic.launcher = null; const panel = $('#topicPanel'); if (panel) panel.innerHTML = renderLaunchersPanel(state.topic.game, null); } loadLauncherReport(true); break; }
    case 'launch': launchGame(el.dataset.id || state.gameId, el); break;
    case 'launch-menu': toggleLaunchMenu(); break;
    case 'launch-mode-set': setLaunchModePref(el.dataset.id || state.gameId, el.dataset.mode || ''); break;
    case 'calibrate': runCalibration(el.dataset.id || state.gameId); break;
    case 'need-calibrate': runCalibration(el.dataset.id || state.gameId); break;
    case 'calib-submit': submitCalibAnswers(el.dataset.id); break;
    case 'calib-done': finishCalibration(el.dataset.id); break;
    case 'close-modal': closeModal(); break;
    case 'toggle-mod': toggleMod(el.dataset.id, el.dataset.mod, el.dataset.enabled === '1'); break;
    case 'backup-saves': backupSavesFor(el.dataset.id); break;
    case 'open-dir': { const old = el.innerHTML; el.disabled = true; el.innerHTML = `${ic('folder', 14)} 正在打开…`; try { const r = await api('/api/v2/open-dir', { method: 'POST', body: { dir: el.dataset.dir } }); toast('已在资源管理器打开：' + (r.dir || el.dataset.dir || ''), 'ok'); } catch (e) { toast(e.message, 'err'); } finally { el.disabled = false; el.innerHTML = old; } break; }
    case 'pick-save-dir': openSaveDirModal(el.dataset.id || state.gameId); break;
    case 'paste-save-dir': {
      const gid = el.dataset.id || state.gameId || 'gta6';
      try {
        const p = normalizePastedPath(await readClipboardPath());
        if (!p || !/^[A-Za-z]:[\\/]|^\\\\/.test(p)) { toast('剪贴板里没有完整的 Windows 路径，请先复制文件夹地址', 'warn'); break; }
        openSaveDirModal(gid, p);
      } catch (e) { toast(e.message || String(e), 'err'); }
      break;
    }
    case 'save-save-dir': saveSaveDirFromModal(el.dataset.id || state.gameId || 'gta6', el); break;
    case 'pick-folder': pickNative('folder', el.dataset.target, el); break;
    case 'pick-file': pickNative('files', el.dataset.target, el); break;
    case 'pick-into-input': pickIntoInput(el.dataset.kind === 'files' ? 'files' : 'folder', el.dataset.target, el); break;
    case 'paste-path': pastePathIntoInput(el.dataset.target, el); break;
    case 'copy-path': copyPathFrom(el.dataset.value || el.dataset.target || '', el); break;
    case 'clear-path': { const inp = document.querySelector(el.dataset.target || ''); if (inp) { inp.value = ''; inp.focus(); } break; }
    case 'dismiss-first-scan': state.firstScan = null; await render(); break;
    case 'save-adapter': saveAdapter(el.dataset.id); break;
    case 'source-toggle': { const site = el.dataset.site; const arr = state.discover.sites; const i = arr.indexOf(site); if (i >= 0) { if (arr.length > 1) arr.splice(i, 1); } else arr.push(site); el.classList.toggle('on'); break; }
    case 'discover-search': collectDiscoverInputs(); loadDiscover(); break;
    case 'goto-sources': state.settingsTab = 'sources'; navigate('#/settings'); break;
    case 'mod-download': {
      const url = el.dataset.url, name = el.dataset.name || '', gameId = el.dataset.game || '', catalogId = el.dataset.catalog || '', source = el.dataset.source || '';
      if (!url) break;
      el.disabled = true;
      try {
        const r = await api('/api/v2/downloads/start', { method: 'POST', body: { url, name, gameId, catalogId, source } });
        toast(r.task && r.task.cacheHit ? '命中本地缓存，已秒传' : '已开始下载，完成后去「下载」页点「导入到游戏」', 'ok');
        await fetchDownloads(true).catch(() => {}); const b = $('#dlActiveBadge'); if (b) b.textContent = String(((boot.downloads || []).filter(t => ['queued', 'connecting', 'downloading', 'paused'].includes(t.status)).length) || 1);
        if (r.task && r.task.status === 'completed' && gameId && r.task.filePath && $('#modalRoot') && !$('#modalRoot').classList.contains('hidden')) { startImportFromLocalPaths(gameId, [r.task.filePath], { catalogId, source }); }
      }
      catch (e) { toast('下载失败：' + e.message, 'err'); }
      el.disabled = false; break;
    }
    case 'dl-start': startDownloadFromForm(); break;
      case 'dl-open-motrix': navigate('#/motrix'); break;
      case 'dl-paste': {
        try {
          const txt = await readClipboardPath();
          const m = String(txt || '').match(/https?:\/\/[^\s"'<>]+/i);
          const link = m ? m[0] : String(txt || '').trim();
          if (!link) { toast('剪贴板里没有链接，请先复制下载链接', 'warn'); break; }
          const inp = $('#dlUrl'); if (inp) { inp.value = link; inp.focus(); }
          toast(m ? '已粘贴下载链接' : '已粘贴剪贴板内容', 'ok');
        } catch (e) { toast(e.message || '读取剪贴板失败', 'err'); }
        break;
      }
    case 'dl-pause': case 'dl-resume': case 'dl-cancel': case 'dl-remove': case 'dl-open': downloadAction(act, el.dataset.id); break;
    case 'dl-conn': { const n = Number(el.dataset.n); if (await saveSetting({ connections: n })) { boot.settings.connections = n; toast('已设置每任务 ' + n + ' 连接', 'ok'); $('#view').innerHTML = renderDownloadsHTML(); afterDownloadsRender(); } break; }
    case 'ai-send': { const inp = $('#aiInput'); const q = inp ? inp.value : ''; if (inp) inp.value = ''; sendAI(q); break; }
    case 'ai-suggest': sendAI(el.dataset.q); break;
    case 'ai-open-mod-search': { const R = state.rec; R.tab = 'lib'; R.game = el.dataset.game || ''; R.q = el.dataset.q || ''; R.source = 'all'; R.group = 'all'; R.tag = 'all'; R.page = 1; R.selectedId = ''; R.data = null; navigate('#/discover'); break; }
    case 'settings-tab': state.settingsTab = el.dataset.tab; if (el.dataset.tab !== 'appearance') state.settingsPreviewTheme = ''; refreshAmbient(true); rerenderSettingsPane(); if (el.dataset.tab === 'feedback') loadFeedbackList(); if (el.dataset.tab === 'tools') api('/api/v2/lan/status').then(r => { if (r && r.sharing) { state.tools.lan = r; if (state.nav === 'settings' && state.settingsTab === 'tools') rerenderSettingsPane(); } }).catch(() => {}); break;
    case 'theme-pick': { state.settingsPreviewTheme = el.dataset.id; const g = gameById(el.dataset.id); if (g) setAmbient(g.palette, false); rerenderSettingsPane(); break; }
    case 'toggle-reduce-motion': { const ok = await toggleBooleanSetting('reduceMotion'); if (ok) { toast('已' + (state.reduceMotion ? '开启' : '关闭') + '减少动画', 'ok'); rerenderSettingsPane(); } break; }
    case 'toggle-auto-catalog': { const ok = await toggleBooleanSetting('autoRefreshCatalog'); if (ok) { toast('已' + (boot.settings.autoRefreshCatalog ? '开启' : '关闭') + '自动检查', 'ok'); rerenderSettingsPane(); } break; }
    case 'save-settings': { const url = ($('#setManifestUrl') || {}).value || ''; if (await saveSetting({ manifestUrl: url.trim() })) { boot.settings.manifestUrl = url.trim(); toast('更新源已保存', 'ok'); } break; }
    case 'save-repo-settings': { const repo = (($('#setGithubRepo') || {}).value || '').trim(); if (await saveSetting({ githubRepo: repo })) { boot.settings.githubRepo = repo; state.update = { data: null, loading: false, applying: false, lastAutoAt: 0 }; updateUpdatePill(); toast(repo ? 'GitHub 仓库已保存，正在检查更新…' : '已清空手动仓库', 'ok'); rerenderSettingsPane(); startAutoUpdatePolling(); if (repo || boot.settings.defaultGithubRepo || boot.settings.resolvedGithubRepo) checkAppUpdate(false, true); } break; }
    case 'save-api-key': { const key = el.dataset.key; const inp = key === 'nexusApiKey' ? $('#setNexusKey') : $('#setCurseKey'); const val = inp ? inp.value.trim() : ''; if (!val) { toast('请先粘贴 API Key', 'err'); break; } if (await saveSetting({ [key]: val })) { toast('API Key 已保存', 'ok'); await reloadBoot(true); rerenderSettingsPane(); } break; }
    case 'clear-api-key': { const key = el.dataset.key; if (await saveSetting({ [key]: '' })) { toast('已清除 API Key', 'ok'); await reloadBoot(true); rerenderSettingsPane(); } break; }
    case 'set-connections': { const n = Number(el.dataset.n); if (await saveSetting({ connections: n })) { boot.settings.connections = n; toast('已设置 ' + n + ' 连接', 'ok'); rerenderSettingsPane(); } break; }
    case 'clear-cache': { try { const r = await api('/api/v2/cache/clear', { method: 'POST', body: {} }); toast(`已清空本地缓存（${r.removed || 0} 个文件）`, 'ok'); } catch (e) { toast(e.message, 'err'); } break; }
        case 'palette-run': runPaletteIndex(Number(el.dataset.index)); break;
    case 'close-palette': closePalette(); break;
    case 'import-pick-game': { state.importBox.gameId = el.dataset.id || ''; renderImportModal(); break; }
    case 'import-confirm-target': { const B = state.importBox; if (B.gameId && B.files && B.files.length) startImportAnalysis(B.gameId, B.files); else toast('请先选择目标游戏和文件', 'warn'); break; }
    case 'import-retry-pwd': retryImportWithPassword(); break;
    case 'import-retry-files': { const B = state.importBox; if (B.files && B.files.length) startImportAnalysis(B.gameId, B.files); break; }
    case 'import-replan': replanImport({ mode: el.dataset.mode || 'folder', modDirIndex: Number(el.dataset.dir) || 0 }); break;
    case 'import-install': doImportInstall(el.dataset.confirm === '1'); break;
    case 'import-cancel': cancelImport(); break;
    case 'import-goto-calibrate': { const id = el.dataset.id; cancelImport().then(() => { if (id) { navigate(hashFor('topic', id, 'overview')); toast('请点「按需精校」确认 Mod 目录后再导入', 'ok'); } }); break; }
    case 'set-ui-scale': { applyUiScale(Number(el.dataset.scale) || 100); saveSetting({ uiScale: state.uiScale }); break; }
    case 'toggle-gamepad': { const next = !state.gp.enabled; state.gp.enabled = next; try { localStorage.setItem('vi_gamepad', next ? '1' : '0'); } catch {} hideGpHud(); saveSetting({ gamepad: next }); const sw = el; sw.classList.toggle('on', next); sw.setAttribute('aria-checked', String(next)); toast(next ? '手柄导航已开启' : '手柄导航已关闭', 'ok'); break; }
    case 'save-xi-key': { const key = el.dataset.key || ''; const inp = $('#setKey_' + key); const val = inp ? inp.value.trim() : ''; if (!val) { toast('请先粘贴 Key / Token', 'err'); break; } if (!['githubToken', 'modioApiKey', 'steamWebApiKey', 'virusTotalApiKey'].includes(key)) { toast('不支持的 Key 类型', 'err'); break; } if (await saveSetting({ [key]: val })) { toast(key === 'virusTotalApiKey' ? 'VirusTotal Key 已保存，可回到库内 Mod 重新查毒' : '已保存，可在 Mod 推荐页重新同步', 'ok'); await reloadBoot(true); rerenderSettingsPane(); } break; }
    case 'clear-xi-key': { const key = el.dataset.key || ''; if (!['githubToken', 'modioApiKey', 'steamWebApiKey', 'virusTotalApiKey'].includes(key)) break; if (await saveSetting({ [key]: '' })) { toast('已清除', 'ok'); await reloadBoot(true); rerenderSettingsPane(); } break; }
    case 'browser-download-import': {
      const B = state.browser; if (!B || !B.url) break;
      const gameId = B.gameId || importContextGameId() || '';
      el.disabled = true; const old = el.innerHTML; el.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 提取中…';
      try {
        const r = await api('/api/v2/mods/resolve-download', { method: 'POST', body: { url: B.url } });
        B.links = r.links || []; B.linksNote = r.note || '';
        if (!B.links.length) { toast(B.linksNote || '当前页没有直接暴露压缩包直链，可复制直链到下载页', 'warn'); }
        else toast(`已从当前页提取 ${B.links.length} 个下载链接，可单个下载或一键全部加入队列`, 'ok');
        const linksHtml = renderBrowserLinksHTML(); const oldLinks = document.querySelector('.inapp-browser .xi-sync-links');
        if (oldLinks) oldLinks.outerHTML = linksHtml; else { const wrap = document.querySelector('.inapp-browser .iab-frame-wrap'); if (wrap) wrap.insertAdjacentHTML('beforebegin', linksHtml); }
      } catch (e) { toast('提取下载失败：' + e.message, 'err'); }
      el.disabled = false; el.innerHTML = old; break;
    }
    case 'browser-links-clear': { if (state.browser) { state.browser.links = []; state.browser.linksNote = ''; } const n = document.querySelector('.inapp-browser .xi-sync-links'); if (n) n.remove(); break; }
    case 'browser-link-dl': {
      const B = state.browser; if (!B || !B.links) break; const l = B.links[Number(el.dataset.idx)]; if (!l) break;
      const gameId = B.gameId || importContextGameId() || '';
      try {
        const t = await api('/api/v2/downloads/start', { method: 'POST', body: { url: l.url, gameId, source: 'browser' } });
        if (t.task && t.task.id && gameId) { state.autoImportQueue = state.autoImportQueue || []; state.autoImportQueue.push({ taskId: t.task.id, gameId, catalogId: '', source: 'browser' }); startDlPolling(); }
        toast(`已加入下载队列：${(l.label || '文件').slice(0, 48)}${gameId ? '，完成后自动进入导入确认' : ''}`, 'ok'); await fetchDownloads(true).catch(() => {});
      } catch (e) { toast('加入下载失败：' + e.message, 'err'); }
      break;
    }
    case 'browser-links-all': {
      const B = state.browser; if (!B || !B.links || !B.links.length) break;
      const gameId = B.gameId || importContextGameId() || ''; const picked = B.links.slice(0, 12); let ok = 0;
      const b = el; b.disabled = true; const old = b.innerHTML; b.innerHTML = '<span class="spinner" style="width:12px;height:12px"></span> 批量入队中…';
      for (const l of picked) {
        try { const t = await api('/api/v2/downloads/start', { method: 'POST', body: { url: l.url, gameId, source: 'browser' } }); if (t && t.task && t.task.id) { ok++; if (gameId) { state.autoImportQueue = state.autoImportQueue || []; state.autoImportQueue.push({ taskId: t.task.id, gameId, catalogId: '', source: 'browser' }); } } } catch (e) { /* 单个失败不影响其余 */ }
        await new Promise(r => setTimeout(r, 100));
      }
      if (ok) startDlPolling(); await fetchDownloads(true).catch(() => {});
      toast(`已批量加入 ${ok} / ${picked.length} 个下载任务${gameId ? '，完成后按顺序进入导入确认' : '；在下载页查看进度'}`, ok ? 'ok' : 'err');
      b.disabled = false; b.innerHTML = old; break;
    }
    case 'dl-import': { const t = (state.downloads || []).find(x => x.id === el.dataset.id); if (!t || !t.filePath) { toast('文件尚未下载完成', 'warn'); break; } if (!t.gameId) { toast('该下载未绑定游戏，无法自动导入', 'warn'); break; } startImportFromLocalPaths(t.gameId, [t.filePath], { catalogId: t.catalogId || '', source: t.source || 'download' }); break; }
    case 'xi-sync-drawer': openSyncDrawer(); break;
    case 'xi-sync-drawer-close': closeSyncDrawer(); break;
    case 'xi-sync-maintenance-refresh': await loadSyncMaintenance(); toast('已刷新存储信息', 'ok'); break;
    case 'xi-sync-src-pause': await xiSyncControl(el.dataset.source || '', { paused: el.dataset.paused === '1' }, el); break;
    case 'xi-sync-retry': await xiRetryGameFailures(el.dataset.id || ''); break;
    case 'xi-sync-compact': await xiCompactCache(); break;
    case 'xi-sync-hot-rebuild': { try { const r = await api('/api/v2/catalog/sync/hot/rebuild', { method: 'POST', body: {} }); toast(`冷热索引已重建：全量 ${fmtNum(r.total || 0)} 条，热区 ${fmtNum(r.hot || 0)} 条`, 'ok'); await loadSyncMaintenance(); await loadSyncStatus(true); state.rec.data = null; if (state.nav === 'discover' && state.rec.tab === 'lib') loadRec(); } catch (e) { toast('重建失败：' + e.message, 'err'); } break; }
    case 'xi-offline-export': await xiExportOffline(); break;
    case 'xi-offline-import': await xiImportOffline(el.dataset.name || ''); break;
    case 'xi-offline-download': { const n = el.dataset.name || ''; try { const a = document.createElement('a'); a.href = withToken('/api/v2/catalog/sync/offline/download?name=' + encodeURIComponent(n)); a.download = n; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 500); toast('已开始下载离线目录包：' + n, 'ok'); } catch (e) { toast('下载失败：' + e.message, 'err'); } break; }
    case 'xi-reload-boot': reloadBoot(true).then(() => toast('已刷新', 'ok')); break;
    case 'nexus-refresh': refreshNexusCatalog(); break;
    case 'diagnose-sources': diagnoseSourcesUI(); break;
  }
});
document.addEventListener('keydown', ev => {
  if ((ev.ctrlKey || ev.metaKey) && ['=', '+', '-', '_', '0'].includes(ev.key)) {
    ev.preventDefault();
    const cur = Number(state.uiScale) || 100;
    const next = ev.key === '0' ? 100 : Math.max(75, Math.min(150, cur + (ev.key === '-' || ev.key === '_' ? -5 : 5)));
    applyUiScale(next); saveSetting({ uiScale: next }); toast('界面缩放 ' + next + '%', 'ok'); return;
  }
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); if (state.paletteOpen) closePalette(); else openPalette(); return; }
  if (state.paletteOpen) {
    const root = $('#paletteRoot');
    if (ev.key === 'Escape') { ev.preventDefault(); closePalette(); }
    else if (ev.key === 'ArrowDown') { ev.preventDefault(); state.paletteIndex = Math.min((state.paletteItems || []).length - 1, state.paletteIndex + 1); renderPaletteList(); const a = $('.cmd-item.active'); if (a) a.scrollIntoView({ block: 'nearest' }); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); state.paletteIndex = Math.max(0, state.paletteIndex - 1); renderPaletteList(); const a = $('.cmd-item.active'); if (a) a.scrollIntoView({ block: 'nearest' }); }
    else if (ev.key === 'Enter') { ev.preventDefault(); runPaletteIndex(state.paletteIndex); }
    return;
  }
  if (ev.key === 'Escape') {
    if (!$('#modalRoot').classList.contains('hidden')) { closeModal(); return; }
    if (state.nav === 'topic') { navigate('#/library'); return; }
  }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.classList && ev.target.classList.contains('game-card')) { ev.preventDefault(); openGameFromCard(ev.target); return; }
  if (ev.key === 'Enter' && !ev.shiftKey && ev.target && ev.target.id === 'aiInput') { ev.preventDefault(); const q = ev.target.value; ev.target.value = ''; sendAI(q); }
    if (ev.key === 'Enter' && ev.target && ev.target.id === 'recQ') { ev.preventDefault(); state.rec.q = ev.target.value.trim(); state.rec.page = 1; state.rec.selectedId = ''; loadRec(); }
  if (ev.key === 'Enter' && ev.target && ev.target.id === 'flingQ') { ev.preventDefault(); flingDoSearch(); }
});
let recLiveSearchTimer = 0, discLiveSearchTimer = 0;
document.addEventListener('input', ev => {
  const t = ev.target; if (!t || !t.id) return;
  if (t.id === 'discQ') {
    state.discover.q = t.value;
    clearTimeout(discLiveSearchTimer);
    discLiveSearchTimer = setTimeout(() => {
      if (state.nav !== 'discover' || state.rec.tab !== 'web') return;
      collectDiscoverInputs(); loadDiscover();
    }, t.value.trim() ? (/[^\x00-\x7f]/.test(t.value) ? 620 : 450) : 120);
  }
  else if (t.id === 'flingQ') state.fling.q = t.value;
  else if (t.id === 'recQ') {
    state.rec.q = t.value;
    clearTimeout(recLiveSearchTimer);
    recLiveSearchTimer = setTimeout(() => {
      if (state.nav !== 'discover' || state.rec.tab !== 'lib') return;
      state.rec.page = 1; state.rec.selectedId = ''; loadRec();
    }, t.value.trim() ? (/[^\x00-\x7f]/.test(t.value) ? 620 : 180) : 0);
  }
  else if (t.id === 'uiScaleRange') { applyUiScale(Number(t.value) || 100); const out = $('#uiScaleOut'); if (out) out.textContent = state.uiScale + '%'; }
  else if (t.id === 'uiOpacityRange') { applyUiOpacity(Number(t.value) || 100); }
  else if (t.id === 'mdCommentInput') { const id = t.dataset.id || (state.rec.detail && state.rec.detail.item && state.rec.detail.item.id) || ''; if (id) state.community.drafts[id] = t.value; }
  else if (t.id === 'cwLightRange') { const out = $('#cwLightOut'); if (out) out.textContent = t.value + '%'; const cur = xiHexToHsl(state.tools.wheelColor || (($('#cwHex') || {}).value || '#0b1220')); const hex = xiHslToHex(cur.h, cur.s, Number(t.value) / 100); state.tools.wheelColor = hex; const prev = $('#cwPreview'); if (prev) prev.style.background = hex; const hi = $('#cwHex'); if (hi) hi.value = hex; const cc = $('#themeBgColor'); if (cc) cc.value = hex; rootEl.style.setProperty('--skin-bg-color', hex); }
  else if (t.id === 'cwHex') { const v = t.value.trim(); if (/^#[0-9a-f]{6}$/i.test(v)) { state.tools.wheelColor = v.toLowerCase(); const prev = $('#cwPreview'); if (prev) prev.style.background = v; rootEl.style.setProperty('--skin-bg-color', v); const cur = xiHexToHsl(v); state.tools.wheelLight = Math.round(cur.l * 100); const curEl = $('#cwCursor'); if (curEl) curEl.setAttribute('style', colorWheelCursorStyle(v)); } }
  else if (t.id === 'importPasswordInput') { state.importBox.password = t.value; }
  else if (t.id === 'ceZoom') { if (state.coverEdit) { state.coverEdit.zoom = Number(t.value) || 100; updateCoverEditorPreview(); } }
  else if (t.id === 'ceCustom') { if (state.coverEdit) { state.coverEdit.custom = t.value; updateCoverEditorPreview(); } }
});
document.addEventListener('change', async ev => {
  const t = ev.target; if (!t) return;
  if (t.id === 'discGame') state.discover.game = t.value;
  else if (t.id === 'uiScaleRange') { applyUiScale(Number(t.value) || 100); saveSetting({ uiScale: state.uiScale }); }
  else if (t.id === 'uiOpacityRange') { await setUiOpacity(Number(t.value) || 100, true); }
  else if (t.id === 'themeBgColor') { await setThemeBgColor(t.value); }
  else if (t.id === 'cwHex') { const v = t.value.trim(); if (/^#[0-9a-f]{6}$/i.test(v)) await xiSaveWheelColor(v.toLowerCase()); }
  else if (t.id === 'cwLightRange') { const v = state.tools.wheelColor || (($('#cwHex') || {}).value || ''); if (/^#[0-9a-f]{6}$/i.test(v)) await xiSaveWheelColor(v); }
  else if (t.id === 'nightlyHourSelect') { const h = Math.max(0, Math.min(23, Number(t.value) || 0)); await saveSetting({ nightlyHour: h }); if (state.nav === 'settings' && state.settingsTab === 'tools') rerenderSettingsPane(); toast('夜间同步时间已设为 ' + String(h).padStart(2, '0') + ':00', 'ok'); }
  else if (t.id === 'themeBgFile') { const f = t.files && t.files[0]; t.value = ''; if (f) uploadThemeBgFile(f); }
  else if (t.dataset && t.dataset.action === 'xi-sync-src-rate') { xiSyncControl(t.dataset.source || '', { rateMs: Number(t.value) || 0 }, t); }
  else if (t.dataset && t.dataset.action === 'xi-offline-upload') { const f = t.files && t.files[0]; t.value = ''; if (f) xiImportOffline('', f); }
  else if (t.dataset && t.dataset.action === 'xi-gp-import') { const f = t.files && t.files[0]; t.value = ''; if (f) xiGpImportMapping(f); }
  else if (t.dataset && t.dataset.action === 'xi-gloss-terms-import') {
    const f = t.files && t.files[0]; t.value = ''; if (!f) return;
    try { const txt = await f.text(); const n = xiImportTermsCSV(txt); state.gloss = { terms: xiGlossaryTerms() }; renderGlossaryModal(); toast(`已从 CSV 导入 ${n} 条术语词条，翻译时将自动替换`, 'ok'); } catch (e) { toast('CSV 导入失败：' + e.message, 'err'); }
  }
  else if (t.id === 'importPasswordInput') { state.importBox.password = t.value; }
  else if (t.id === 'recSort') { state.rec.sort = t.value || 'hot'; state.rec.page = 1; state.rec.selectedId = ''; saveRecPrefs(); loadRec(); }
  else if (t.id === 'recSection') { state.rec.section = t.value || 'all'; state.rec.page = 1; state.rec.detail = null; loadRec(); }
  else if (t.id === 'recGameQuick') { state.rec.game = t.value || ''; state.rec.page = 1; state.rec.detail = null; loadRec(); }
  else if (t.id === 'recPageSize') { state.rec.pageSize = [48, 96, 120].includes(Number(t.value)) ? Number(t.value) : 48; state.rec.page = 1; state.rec.selectedId = ''; saveRecPrefs(); loadRec(); }
});
document.addEventListener('pointerdown', ev => { const w = ev.target && ev.target.closest && ev.target.closest('#themeColorWheel'); if (!w || state.nav !== 'settings') return; ev.preventDefault(); state.tools.wheelDragging = true; try { w.setPointerCapture && w.setPointerCapture(ev.pointerId); } catch {} xiWheelColorFromEvent(ev); });
document.addEventListener('pointermove', ev => { if (!state.tools.wheelDragging) return; if (state.nav !== 'settings' || !$('#themeColorWheel')) { state.tools.wheelDragging = false; return; } xiWheelColorFromEvent(ev); });
document.addEventListener('pointerup', ev => { if (!state.tools.wheelDragging) return; state.tools.wheelDragging = false; const hex = $('#themeColorWheel') ? (xiWheelColorFromEvent(ev) || state.tools.wheelColor) : state.tools.wheelColor; if (hex) xiSaveWheelColor(hex); });
document.addEventListener('pointercancel', () => { state.tools.wheelDragging = false; });
/* 封面/图片加载失败：隐藏破图，露出底层渐变占位与分类字样 */
document.addEventListener('error', ev => {
  const img = ev.target;
  if (img && img.tagName === 'IMG' && img.classList.contains('cover-img')) {
    // 慢盘/服务短暂繁忙时，封面失败先自动重试一次，不直接把封面永久隐藏
    const orig = img.dataset.origSrc || img.getAttribute('src') || '';
    if (img.dataset.retry !== '1' && orig) {
      img.dataset.origSrc = orig; img.dataset.retry = '1';
      setTimeout(() => { try { img.style.visibility = ''; img.src = withToken(orig) + (orig.includes('?') ? '&' : '?') + '_r=' + Date.now(); } catch {} }, 320);
      return;
    }
    img.classList.add('cover-broken'); img.style.visibility = 'hidden';
    const wrap = img.parentElement; if (wrap) wrap.classList.add('cover-failed');
  }
  if (img && img.tagName === 'IMG' && img.classList.contains('fling-cover-img')) img.style.display = 'none';
}, true);
$('#globalSearchBtn').addEventListener('click', openPalette);
$('#brandBtn').addEventListener('click', () => navigate('#/library'));
setTimeout(() => { try { startWallpaperFollow(); if (state.nav === 'settings' && state.settingsTab === 'feedback' && state.tools.feedbackItems == null) loadFeedbackList(); } catch {} }, 4000);
$('#themeQuickBtn').addEventListener('click', () => { setThemeMode(state.theme === 'light' ? 'dark' : 'light'); });
window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').addEventListener && window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => { if ((boot.settings && boot.settings.theme) === 'auto') applyTheme(); });
// 初始化 Dock 上的图标
(function initChrome() {
  const map = { library: 'library', discover: 'discover', downloads: 'download', ai: 'ai', settings: 'settings' };
  $$('#nav .dock-item').forEach(b => { const i = $('.di', b); if (i) i.innerHTML = ic(map[b.dataset.nav], 16); b.addEventListener('click', () => navigate('#/' + b.dataset.nav)); });
  initDockIndicator();
  $('#searchIcon').innerHTML = ic('search', 15);
  $('#themeQuickIcon').innerHTML = ic('palette', 16);
  const ibi = $('#importBtnIcon'); if (ibi) ibi.innerHTML = ic('download', 15);
  const di = $('#dropIco'); if (di) di.innerHTML = ic('folder', 34);
  $('#globalImportBtn').addEventListener('click', openImportPicker);
  $('#modFileInput').addEventListener('change', ev => {
    const inp = ev.target; const files = Array.from(inp.files || []);
    if (!files.length) return;
    const ctx = inp.dataset.contextGame || importContextGameId();
    if (ctx) startImportAnalysis(ctx, files); else openImportForFiles(files);
    inp.value = '';
  });
})();
// 每页条数菜单：点击外部或按 Esc 关闭；内部选项的切换由 document 委托处理
document.addEventListener('click', ev => {
  const wrap = $('#recPageSizeWrap'); if (!wrap || !state.rec || !state.rec.pageSizeOpen) return;
  const target = ev.target;
  if (target && wrap.contains(target)) return;
  state.rec.pageSizeOpen = false;
  const m = $('#recPageSizeMenu'), b = $('#recPageSizeBtn');
  if (m) m.classList.remove('open');
  if (b) b.setAttribute('aria-expanded', 'false');
});
document.addEventListener('keydown', ev => {
  if (ev.key !== 'Escape' || !state.rec || !state.rec.pageSizeOpen) return;
  state.rec.pageSizeOpen = false;
  const m = $('#recPageSizeMenu'), b = $('#recPageSizeBtn');
  if (m) m.classList.remove('open');
  if (b) b.setAttribute('aria-expanded', 'false');
});
window.addEventListener('beforeunload', () => { stopDlPolling(); });

/* ============================== XI MOD 2.3 · 开启动画与首次欢迎 ============================== */
const xiSplashStartAt = Date.now();
let xiWelcomeIndex = 0;
const XI_WELCOME_SLIDES = [
  {
    kicker: 'WELCOME', title: '欢迎使用 <em>XI MOD</em>',
    body: '一个 App 管理游戏库、Mod 推荐、拖入导入、下载器与进度成就，液态玻璃界面覆盖全部模块。',
    tips: ['游戏库', 'Mod Atlas', 'Motrix 下载器'],
    visual: `<div class="xi-vis">
      <div class="xi-vis-logo">XI</div>
      <div class="xi-vis-head"><b>XI MOD 2.5</b><span>已就绪</span></div>
      <div class="xi-vis-stats"><div><b>5</b><small>核心模块</small></div><div><b>50+</b><small>Mod 来源</small></div><div><b>aria2</b><small>下载引擎</small></div></div>
      <div class="xi-vis-mini"><span>液态玻璃</span><span>多主题</span><span>手柄导航</span></div>
    </div>`
  },
  {
    kicker: 'LIBRARY', title: '游戏库与<em>进度成就</em>',
    body: '自动扫描本机游戏，也可以手动添加；游玩时长、章节进度与 Steam 成就直接汇总在游戏库和专题页。',
    tips: ['扫描本机', '添加游戏', 'Steam 成就'],
    visual: `<div class="xi-vis">
      <div class="xi-vis-head"><b>我的游戏库</b><span>已扫描</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">VI</span><div><b>GTA VI</b><small>故事进度 42% · 68 小时</small><div class="xi-vis-bar"><i style="width:42%"></i></div></div><span class="xi-vis-badge">24 成就</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">CP</span><div><b>Cyberpunk 2077</b><small>更新可用 · 12 个 Mod</small><div class="xi-vis-bar"><i style="width:78%"></i></div></div><span class="xi-vis-badge ghost">进行中</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">＋</span><div><b>添加游戏</b><small>Steam / Epic / 本地目录</small></div><span class="xi-vis-badge ghost">手动</span></div>
    </div>`
  },
  {
    kicker: 'MOD ATLAS', title: '全游戏 <em>Mod 搜索</em>',
    body: '按游戏、主分类和标签筛选 Mod，同步 Nexus Mods、Modrinth、GitHub、3DM 等来源，列表或卡片视图自由切换。',
    tips: ['多来源实时搜索', '分类筛选', '卡片 / 列表'],
    visual: `<div class="xi-vis">
      <div class="xi-vis-search">搜索 Mod、作者或标签<kbd>Ctrl K</kbd></div>
      <div class="xi-vis-sources"><span class="on">Nexus</span><span class="on">Modrinth</span><span>GitHub</span><span>3DM</span><span>GameBanana</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">★</span><div><b>LibertyCity Map Expansion</b><small>地图扩展 · 1.2k 收藏</small></div><span class="xi-vis-badge">热门</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">◆</span><div><b>Roadmap 1.2</b><small>体验优化 · 刚更新</small></div><span class="xi-vis-badge ghost">新</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">↧</span><div><b>拖拽压缩包到这里</b><small>自动识别安装路径与前置</small></div><span class="xi-vis-badge ghost">导入</span></div>
    </div>`
  },
  {
    kicker: 'MOTRIX ENGINE', title: 'Motrix 风格 <em>下载器</em>',
    body: '内置 aria2 引擎，支持 HTTP/HTTPS/FTP、BT 种子与磁力链接；断点续传、全局与单任务限速、BT 做种都能直接用。',
    tips: ['HTTP / FTP', 'BT / 磁力', '限速与做种'],
    visual: `<div class="xi-vis">
      <div class="xi-vis-head"><b>下载器</b><span>aria2 已就绪</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">↧</span><div><b>GTA6_Mod_Pack.zip</b><small>12.4 MB/s · 剩余 00:42</small><div class="xi-vis-bar"><i style="width:64%"></i></div></div><span class="xi-vis-badge">64%</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">◉</span><div><b>magnet:?xt=urn:btih…</b><small>做种中 · 8 个连接</small><div class="xi-vis-bar"><i style="width:100%"></i></div></div><span class="xi-vis-badge ghost">完成</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">＋</span><div><b>新建下载任务</b><small>粘贴多条链接 / 选择 .torrent</small></div><span class="xi-vis-badge ghost">添加</span></div>
    </div>`
  },
  {
    kicker: 'EXPERIENCE', title: '细节与<em>体验</em>',
    body: '多套液态玻璃主题、手柄与键盘导航、界面缩放、Mod 简介翻译、覆盖前备份与更新回滚，常用操作都在顺手的位置。',
    tips: ['多主题皮肤', '手柄导航', '更新与回滚'],
    visual: `<div class="xi-vis">
      <div class="xi-vis-head"><b>界面与主题</b><span>实时切换</span></div>
      <div class="xi-vis-swatches"><i style="background:linear-gradient(160deg,#0e1520,#1c2b40)"></i><i style="background:linear-gradient(160deg,#dbe6f2,#9fb4cc)"></i><i style="background:linear-gradient(160deg,#23243c,#5b4c86)"></i><i style="background:linear-gradient(160deg,#12271f,#2d6a4f)"></i><i style="background:linear-gradient(160deg,#2c1512,#8b3a2b)"></i></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">◎</span><div><b>手柄 / 键盘导航</b><small>方向键选择 · 确认键进入</small></div><span class="xi-vis-badge ghost">已适配</span></div>
      <div class="xi-vis-row"><span class="xi-vis-ico">A⁺</span><div><b>界面缩放</b><small>75% – 150% 全尺寸清晰适配</small></div><span class="xi-vis-badge ghost">自动</span></div>
      <div class="xi-vis-keys">快捷键 <kbd>Ctrl K</kbd> 搜索 <kbd>Esc</kbd> 返回 <kbd>← →</kbd> 翻页</div>
    </div>`
  },
].map((s, i, arr) => ({ ...s, last: i === arr.length - 1 }));
function xiSplashFinish() {
  return new Promise(resolve => {
    const el = $('#xiSplash'); const wait = Math.max(0, 520 - (Date.now() - xiSplashStartAt));
    setTimeout(() => { if (el) { el.classList.add('done'); setTimeout(() => { try { el.remove(); } catch {} }, 220); } resolve(); }, wait);
  });
}
function xiRenderWelcome() {
  const host = $('#xiWelcome'); if (!host) return; const i = Math.max(0, Math.min(XI_WELCOME_SLIDES.length - 1, xiWelcomeIndex)); const s = XI_WELCOME_SLIDES[i];
  host.innerHTML = `<div class="xi-slide ${state.reduceMotion ? 'no-anim' : ''}" data-xi-slide-advance>
    <div class="xi-slide-top"><span class="xi-slide-mark">XI</span><span>XI MOD · 新手引导</span><span class="xi-slide-step">${String(i + 1).padStart(2, '0')} / ${String(XI_WELCOME_SLIDES.length).padStart(2, '0')}</span></div>
    <div class="xi-slide-main">
      <div class="xi-slide-kicker">${esc(s.kicker || 'WELCOME')}</div>
      <h2>${s.title}</h2><p>${s.body}</p>
      <div class="xi-slide-tips">${s.tips.map(t => `<span>${esc(t)}</span>`).join('')}</div>
    </div>
    <div class="xi-slide-art">${s.visual || ''}</div>
    <div class="xi-slide-foot"><div class="xi-dots">${XI_WELCOME_SLIDES.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div><span class="xi-slide-hint">点击卡片或按 → 翻页</span><button class="xi-slide-skip" data-xi-welcome-skip type="button">跳过引导</button><button class="xi-slide-next" data-xi-welcome-next type="button">${s.last ? '开启 XI MOD' : '下一页 →'}</button></div>
  </div>`;
  host.classList.remove('open'); void host.offsetWidth; host.classList.add('open');
}
let xiWelcomePersisted = false;
function xiMarkWelcomeSeen() {
  try { localStorage.setItem('xi_welcome_seen', '1'); } catch {}
  try { if (boot && boot.settings) boot.settings.welcomeSeen = true; } catch {}
  if (xiWelcomePersisted) return;
  xiWelcomePersisted = true;
  try { saveSetting({ welcomeSeen: true }); } catch {}
}
function xiShowWelcome() { xiMarkWelcomeSeen(); xiWelcomeIndex = 0; xiRenderWelcome(); }
function xiAdvanceWelcome() {
  if (xiWelcomeIndex >= XI_WELCOME_SLIDES.length - 1) { xiCloseWelcome(); return; }
  xiWelcomeIndex++; xiRenderWelcome();
}
function xiFirstScanToast() {
  if (!state.firstScan || state.firstScanToastDone) return;
  state.firstScanToastDone = true;
  const f = Number(state.firstScan.found) || 0, a = Number(state.firstScan.added) || 0;
  if (f > 0) toast(`已自动扫描本机：发现 ${f} 款已安装游戏${a ? `，已加入游戏库 ${a} 款` : ''}`, 'ok');
  else toast('首次启动已扫描本机，没有检测到已安装游戏；可点「扫描本机」或「添加游戏」手动加入', 'ok');
}
function xiCloseWelcome() { const host = $('#xiWelcome'); if (host) { host.classList.remove('open'); host.innerHTML = ''; } xiMarkWelcomeSeen(); setTimeout(xiFirstScanToast, 260); }
function xiInitWelcomeEvents() {
  const host = $('#xiWelcome'); if (!host) return;
  host.addEventListener('click', ev => {
    if (ev.target.closest('[data-xi-welcome-skip]')) { ev.stopPropagation(); xiCloseWelcome(); return; }
    if (ev.target.closest('[data-xi-welcome-next]')) { ev.stopPropagation(); xiAdvanceWelcome(); return; }
    if (ev.target.closest('.xi-slide')) xiAdvanceWelcome();
  });
  window.addEventListener('keydown', ev => {
    const open = host.classList.contains('open'); if (!open) return;
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); xiCloseWelcome(); }
    else if (ev.key === 'ArrowRight' || ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); xiAdvanceWelcome(); }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); ev.stopPropagation(); if (xiWelcomeIndex > 0) { xiWelcomeIndex--; xiRenderWelcome(); } }
  }, true);
}

/* ============================== Liquid Glass 液态玻璃增强 ============================== */
const XI_LG_SELECTOR = '.dock,.cmd-trigger,.icon-btn,.set-card,.soft-block,.list-rows,.skin-card,.theme-swatch,.rec-card,.source-card,.dl-task,.dl-form,.topic-rail-card,.md-block,.modal,.xi-mod-card,.xi-mod-detail-sec,.ai-mod-card';
function xiEnhanceLiquidGlass(root) {
  root = root || document;
  const nodes = root.querySelectorAll ? root.querySelectorAll(XI_LG_SELECTOR) : [];
  for (const el of nodes) {
    if (!el.hasAttribute('data-lg-light')) el.setAttribute('data-lg-light', '');
    if (!el.style.getPropertyValue('--lg-light-x')) { el.style.setProperty('--lg-light-x', '28%'); el.style.setProperty('--lg-light-y', '-8%'); }
  }
  try { if (window.LG && LG.lightSource && typeof LG.lightSource.init === 'function') LG.lightSource.init(root); } catch {}
}
let xiLgRaf = 0;
function xiScheduleLiquidGlass() {
  if (xiLgRaf) return;
  xiLgRaf = requestAnimationFrame(() => { xiLgRaf = 0; try { xiEnhanceLiquidGlass(document); } catch {} });
}
function xiInitLiquidGlass() {
  xiEnhanceLiquidGlass(document);
  if (window.__xiLgObserved) return;
  window.__xiLgObserved = true;
  try {
    const obs = new MutationObserver(() => xiScheduleLiquidGlass());
    obs.observe(document.body, { childList: true, subtree: true });
    window.__xiLgObserver = obs;
  } catch {}
  document.addEventListener('keydown', ev => {
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    const t = ev.target && ev.target.closest && ev.target.closest('[role="button"][data-action]');
    if (!t || (ev.target.closest && ev.target.closest('button,input,select,textarea,a[href]'))) return;
    ev.preventDefault(); t.click();
  });
  window.addEventListener('resize', xiScheduleLiquidGlass, { passive: true });
}
window.__xiLiquidAudit = function () {
  const skinCards = Array.from(document.querySelectorAll('.skin-card[data-skin]')).map(b => b.dataset.skin);
  const glassNodes = Array.from(document.querySelectorAll(XI_LG_SELECTOR));
  const lightNodes = glassNodes.filter(el => el.hasAttribute('data-lg-light'));
  const grid = document.querySelector('#xiModGrid');
  const list = document.querySelector('#xiModList');
  const modal = document.querySelector('#modalRoot:not(.hidden) .xi-mod-detail');
  return {
    lgLoaded: !!(window.LG && LG.lightSource),
    lgVersion: window.LG && window.LG.version || '',
    skin: document.documentElement.dataset.skin || '',
    theme: document.documentElement.dataset.theme || '',
    skinCards,
    viceGlassThemes: ['obsidian', 'pearl', 'arctic', 'amethyst', 'emerald', 'ember'].filter(k => skinCards.includes(k)),
    glassSurfaceCount: glassNodes.length,
    lightBoundCount: lightNodes.length,
    modView: state.modView,
    modCardCount: grid ? grid.querySelectorAll('.xi-mod-card').length : 0,
    modListCount: list ? list.querySelectorAll('.list-row').length : 0,
    modGridVisible: !!grid,
    modListVisible: !!list,
    modDetailOpen: !!modal,
    modalOpen: !!document.querySelector('#modalRoot:not(.hidden)'),
    hasCardToggle: !!document.querySelector('.xi-view-toggle')
  };
};
window.__xiSetTheme = function (skin) { try { return Promise.resolve(setThemeSkin(skin)).then(() => window.__xiLiquidAudit()).catch(e => ({ ok: false, error: String(e) })); } catch (e) { return Promise.resolve({ ok: false, error: String(e) }); } };
window.__xiSetModView = function (v) { state.modView = v === 'list' ? 'list' : 'card'; try { localStorage.setItem('xi_mod_view', state.modView); } catch {} applyTopicTabInPlace('mods', { fromPop: true }); return window.__xiLiquidAudit(); };

/* ------------------------------ 启动 ------------------------------ */
(async function init() {
  applyHash(location.hash || '#/library');
  restoreRecPrefs();
  applyUiScale(Number(localStorage.getItem('vi_ui_scale') || 100));
  xiInitWelcomeEvents();
  const ok = await reloadBoot(false);
  state.bootReady = ok;
  if (!ok) { await xiSplashFinish(); $('#view').innerHTML = `<div class="page"><div class="empty" style="margin-top:80px"><b>无法连接 XI MOD 本地服务</b>请确认 server.js 正在运行后刷新页面。</div></div>`; return; }
  initImportDnD();
  initGamepad();
  // 启动时先读取全站同步状态，让 Atlas 来源条第一次渲染就显示真实“需 Key / 被拦截 / 无分区”
  await loadSyncStatus(true).catch(() => {});
  await render();
  xiInitLiquidGlass();
  await xiSplashFinish();
  updateUpdatePill();
  startAutoUpdatePolling();
  let seen = false; try { seen = localStorage.getItem('xi_welcome_seen') === '1' || /[?&]nowelcome=1/.test(location.search); } catch {}
  if (boot.settings && boot.settings.welcomeSeen === true) seen = true;
  if (!seen) xiShowWelcome(); else if (state.firstScan) setTimeout(xiFirstScanToast, 420);
})();


