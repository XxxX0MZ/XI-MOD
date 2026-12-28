(() => {
  'use strict';
  function xiClassicToken() {
    try {
      const q = new URL(location.href).searchParams.get('token');
      if (q) { sessionStorage.setItem('xi_auth_token', q); return q; }
      return sessionStorage.getItem('xi_auth_token') || '';
    } catch { return ''; }
  }
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const app = $('#app');
  const ic = (name, cls = '') => `<svg class="ic ${cls}"><use href="#i-${name}"/></svg>`;
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = (s) => (window.XI18N && window.XI18N.t) ? window.XI18N.t(s) : s;
  const safeUrl = (u) => { try { const x = new URL(String(u)); return (x.protocol === 'http:' || x.protocol === 'https:') ? x.href : ''; } catch { return ''; } };
  const ghDirectUrl = (u) => { try { const x = new URL(String(u)); if (/^(www\.)?github\.com$/i.test(x.hostname) || /^raw\.githubusercontent\.com$/i.test(x.hostname)) return 'https://gh-proxy.com/' + x.href; } catch {} return String(u || ''); };
  const fmtSize = (n) => { const v = Number(n) || 0; if (v >= 1073741824) return (v / 1073741824).toFixed(2) + ' GB'; if (v >= 1048576) return (v / 1048576).toFixed(1) + ' MB'; if (v >= 1024) return Math.round(v / 1024) + ' KB'; return v + ' B'; };
  const fmtNum = (n) => { const v = Number(n) || 0; return v >= 10000 ? (v / 1000).toFixed(1) + 'k' : v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(v); };
  const fmtDate = (s) => { if (!s) return ''; const d = new Date(s); if (isNaN(d.getTime())) return String(s).slice(0, 10); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const fmtTime = (s) => { const d = new Date(s); if (isNaN(d.getTime())) return ''; return `${fmtDate(s)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const isGithubOgCard = (u) => /^https?:\/\/(opengraph\.githubassets\.com|raw\.githubusercontent\.com)\//i.test(String(u || ''));
  function usableCover(c) { const u = (c && c.cover) || ''; return isGithubOgCard(u) ? '' : u; }
  function previewCoverUrl(p) {
    const gallery = ((p && p.gallery) || []).filter(u => u && !isGithubOgCard(u));
    return gallery[0] || usableCover(p) || '';
  }
  function coverTone(c) {
    const t = ((c && c.category) || '') + ' ' + ((c && c.title) || '') + ' ' + ((c && c.summary) || '');
    if (/修改器|trainer|mod[\s-]?menu|cheat|vicehook/i.test(t)) return 'cv-trainers';
    if (/载具|vehicle|car\b|cars\b|bike|honda|civic|porsche|ferrari|bmw|mustang/i.test(t)) return 'cv-vehicles';
    if (/画质|graphic|visual|weather|texture|reflection|shader|reshade|light/i.test(t)) return 'cv-graphics';
    if (/手机\s*\/\s*UI|手机|phone|ui\b|hud|tattoo|hair|outfit|skin|app\b/i.test(t)) return 'cv-phone';
    if (/工具|tool|editor|manager|launcher|save/i.test(t)) return 'cv-tools';
    if (/玩法|gameplay|script|mission|weapon|job|race|combat|radio/i.test(t)) return 'cv-gameplay';
    return 'cv-other';
  }
  function coverGlyph(title) {
    const s = String(title || 'MOD').trim().replace(/^[\s"'“”‘’(\[]+/, '');
    if (!s) return 'M';
    const cjk = s.match(/[\u4e00-\u9fa5]/);
    if (cjk && cjk.index === 0) return cjk[0];
    const words = s.split(/[\s\-_:]+/).filter(Boolean);
    if (words.length >= 2 && /^[A-Za-z0-9]/.test(words[0]) && /^[A-Za-z0-9]/.test(words[1])) return (words[0][0] + words[1][0]).toUpperCase();
    return /^[A-Za-z0-9]/.test(s) ? s.slice(0, 2).toUpperCase() : s[0];
  }
  function coverArt(c) {
    const tone = coverTone(c);
    const glyph = coverGlyph(c.title);
    const label = c.sourceLabel || (c.source === 'github' ? 'GitHub' : 'VI MOD');
    const name = c.title || 'GTA6 Mod';
    const cover = usableCover(c);
    const img = cover ? `<img src="${esc(cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('img-failed');this.remove();">` : '';
    return `<div class="cover-art ${tone} ${cover ? 'has-img' : 'no-img'}"><div class="cover-fallback"><span class="cf-halo"></span><span class="cf-grid"></span><span class="cf-glyph">${esc(glyph)}</span><span class="cf-copy"><span class="cf-kicker">VI MOD · ${esc(label)}</span><span class="cf-name">${esc(name)}</span></span></div>${img}</div>`;
  }

  const THEMES = [
    { id: 'night', name: '曜夜', desc: '近黑 + 珊瑚橙', sw: ['#09090b', '#ff6b4a', '#e9b964'] },
    { id: 'deep', name: '深海', desc: '深蓝 + 青绿', sw: ['#061019', '#3ad6c3', '#7ee0ff'] },
    { id: 'warm', name: '暖棕', desc: '炭棕 + 琥珀', sw: ['#120d08', '#f39c4a', '#e0c07a'] },
    { id: 'day', name: '浅昼', desc: '暖白 + 朱橙', sw: ['#f4f0e9', '#e85938', '#b2781d'] },
    { id: 'violet', name: '紫夜', desc: '墨紫 + 星辉紫', sw: ['#0b0812', '#b07cff', '#ff8bcb'] },
    { id: 'forest', name: '森绿', desc: '深林 + 嫩芽绿', sw: ['#06110c', '#5ee08a', '#c8e66a'] },
    { id: 'sakura', name: '樱雾', desc: '暗玫 + 樱粉', sw: ['#120a10', '#ff7eb6', '#ffc38a'] },
    { id: 'steel', name: '极简灰', desc: '石墨 + 银白', sw: ['#0b0c0d', '#e8e8e8', '#9aa0a6'] },
  ];
  const TITLES = {
    home: ['Mod 主页', 'GTA6 全量 Mod 目录，预览并在内置浏览器中下载'],
    my: ['我的 Mod', '管理已安装的 Mod：启用、停用、查看详情、卸载还原'],
    launchers: ['启动器社区排行', '汇总社区公开榜单、版本介绍与链接，并显示本机当前匹配状态'],
    prereqs: ['前置环境', 'VODKA、VISE、ViceHook、phone-kit 与游戏目录实时检测'],
    history: ['安装记录', '每次安装、启停、卸载与备份的操作时间线'],
    ai: ['AI 助手', '联网读社区排行，结合本机 Mod、前置与硬件回答'],
    settings: ['设置', '路径、GitHub、主题、动画与界面大小'],
  };
  const TYPE_LABEL = { phone_kit_app: 'phone-kit App', vise_plugin: 'VISE 插件', mixed_plugin: 'VISE 插件 + Luau', asi_dll: 'ASI / DLL Mod', luau_script: 'Luau 脚本', rpf_override: 'RPF 覆写', kaw_package: 'KAW 武器包', needs_review: '需要确认' };

  const state = {
    view: 'home', boot: null, runtime: null, prereqs: null, prereqsLoading: false,
    library: null, libraryLoading: true, libraryError: '',
    launchers: null, launchersLoading: false, launchersError: '', launcherFilter: 'all', launchersAt: 0,
    history: null, historyLoading: false,
    discover: { q: '', source: 'all', category: 'all', sort: 'hot', items: [], loading: false, loadingMore: false, loaded: false, errors: [], total: 0, totalAll: 0, page: 1, pageSize: 30, hasMore: false, fetchedAt: '', mode: 'catalog', query: '' },
    selectedId: '', preview: null, previewLoading: false, previewError: '', previewSeq: 0, quickBusy: false, quickMsg: '', quickMsgErr: false,
    inspection: null, inspectBusy: false,
    libFilter: 'all', libSearch: '',
    aiMessages: [{ role: 'ai', text: '你好，我是 XI MOD 智能助手。我会结合本机的 Mod 清单、前置检测、显卡配置和联网社区排行来回答。\n\n可以试试问：“我 4060 适合用什么？”、“现在缺什么前置？”、“启动器排行里哪个适合 Windows？”、“罪城通怎么用？”' }], aiBusy: false,
    zoom: 100, theme: 'night', noMotion: false, watchDownloads: false, favOnly: false,
    radius: 18, density: 'comfortable', glow: true, fontStyle: 'default', startView: 'home', defaultSort: 'hot',
    userId: '', community: {}, communityLoading: {}, communityBusy: {}, communityDraft: '', communityNick: '',
    communitySummary: { likes: {}, comments: {}, favorites: [], loaded: false, online: false },
    customColors: null, cwV: 96, cwMain: { h: 12, s: 0.82 }, cwAux: { h: 38, s: 0.6 },
    confirmResolver: null,
  };

  /* ---------- Persistent UI prefs (server-side, independent of random localhost port) ---------- */
  function hydrateUiPrefs() {
    const p = window.__VIPREFS__;
    if (!p || typeof p !== 'object') return;
    try {
      if (typeof p.theme === 'string' && THEMES.some(t => t.id === p.theme)) localStorage.setItem('vicemod_theme', p.theme);
      if (p.zoom != null && Number(p.zoom) >= 75 && Number(p.zoom) <= 150) localStorage.setItem('vicemod_zoom', String(Math.round(Number(p.zoom))));
      if (typeof p.noMotion === 'boolean') localStorage.setItem('vicemod_nomotion', p.noMotion ? '1' : '0');
      if (typeof p.watchDownloads === 'boolean') localStorage.setItem('xmod_watch_downloads', p.watchDownloads ? '1' : '0');
      if (p.radius != null && Number(p.radius) >= 8 && Number(p.radius) <= 24) localStorage.setItem('vicemod_radius', String(Math.round(Number(p.radius))));
      if (typeof p.density === 'string') localStorage.setItem('vicemod_density', p.density);
      if (typeof p.glow === 'boolean') localStorage.setItem('vicemod_glow', p.glow ? '1' : '0');
      if (typeof p.fontStyle === 'string') localStorage.setItem('vicemod_font', p.fontStyle);
      if (typeof p.startView === 'string') localStorage.setItem('vicemod_start_view', p.startView);
      if (typeof p.defaultSort === 'string') localStorage.setItem('vicemod_default_sort', p.defaultSort);
      if ('colors' in p) {
        if (p.colors && /^#[0-9a-f]{6}$/i.test(p.colors.c1 || '') && /^#[0-9a-f]{6}$/i.test(p.colors.c2 || '')) localStorage.setItem('xmod_colors', JSON.stringify(p.colors));
        else if (p.colors === null) localStorage.removeItem('xmod_colors');
      }
      if (Array.isArray(p.presets)) localStorage.setItem('xmod_cw_custom_v1', JSON.stringify(p.presets));
      if (typeof p.userId === 'string' && p.userId) localStorage.setItem('xmod_user_id', p.userId);
      if (Array.isArray(p.snapshots)) localStorage.setItem('xmod_snapshots_v1', JSON.stringify(p.snapshots));
    } catch {}
  }
  let uiPrefsTimer = 0;
  function uiPrefsPayload() {
    let presets = [], snapshots = [], userId = state.userId || '';
    try { presets = JSON.parse(localStorage.getItem('xmod_cw_custom_v1') || '[]'); } catch {}
    try { snapshots = JSON.parse(localStorage.getItem('xmod_snapshots_v1') || '[]'); } catch {}
    try { if (!userId) userId = localStorage.getItem('xmod_user_id') || ''; } catch {}
    return {
      theme: state.theme,
      colors: state.customColors ? { c1: state.customColors.c1, c2: state.customColors.c2, v: state.customColors.v } : null,
      presets: Array.isArray(presets) ? presets : [],
      zoom: state.zoom,
      noMotion: !!state.noMotion,
      watchDownloads: !!state.watchDownloads,
      radius: state.radius,
      density: state.density,
      glow: !!state.glow,
      fontStyle: state.fontStyle,
      startView: state.startView,
      defaultSort: state.defaultSort,
      userId,
      snapshots: Array.isArray(snapshots) ? snapshots : [],
    };
  }
  function sendUiPrefs() {
    clearTimeout(uiPrefsTimer); uiPrefsTimer = 0;
    try {
      return fetch('/api/ui-prefs', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-XI-Token': xiClassicToken() }, body: JSON.stringify(uiPrefsPayload()), keepalive: true }).catch(() => {});
    } catch { return Promise.resolve(); }
  }
  function queueUiPrefsSave() {
    if (uiPrefsTimer) clearTimeout(uiPrefsTimer);
    uiPrefsTimer = setTimeout(sendUiPrefs, 120);
  }
  window.addEventListener('pagehide', () => { if (uiPrefsTimer) sendUiPrefs(); });

  /* ---------- helpers ---------- */
  async function api(path, opts = {}) {
    const init = { method: opts.method || 'GET', headers: { ...(opts.headers || {}) } };
    if (opts.body !== undefined) {
      if (opts.raw) { init.body = opts.body; init.headers['Content-Type'] = 'application/octet-stream'; }
      else { init.body = JSON.stringify(opts.body); init.headers['Content-Type'] = 'application/json'; }
    }
    init.headers['X-XI-Token'] = xiClassicToken();
    const res = await fetch(path, init);
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('json') ? await res.json() : await res.text();
    if (!res.ok || (data && data.ok === false)) {
      const err = new Error((data && data.error) || ('请求失败（' + res.status + '）'));
      err.data = data; err.status = res.status; throw err;
    }
    return data;
  }
  function toast(msg, type = 'ok', ms = 3600) {
    const wrap = $('#toastWrap');
    const el = document.createElement('div');
    el.className = 'toast ' + (type === 'ok' ? '' : type);
    const icon = type === 'err' ? 'alert' : type === 'warn' ? 'alert' : 'check';
    el.innerHTML = ic(icon) + `<span>${esc(msg)}</span>`;
    wrap.appendChild(el);
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 300); }, ms);
  }
  function busy(show, text = '处理中…') {
    const el = $('#globalBusy'); $('#globalBusyText').textContent = text;
    el.classList.toggle('hidden', !show);
  }
  function openModal(id) { $('#' + id).classList.remove('hidden'); const b = $('#' + id).querySelector('.modal-body'); if (b) b.scrollTop = 0; }
  function closeModal(id) {
    $('#' + id).classList.add('hidden');
    if (id === 'browserModal') { if (window.__viceBrowserTimer) clearTimeout(window.__viceBrowserTimer); const f = $('#browserFrame'); if (f) { f.src = 'about:blank'; f.classList.add('hidden-frame'); } const p = $('#browserPage'); if (p) p.classList.add('hidden'); const l = $('#browserLoading'); if (l) l.classList.remove('hidden'); }
    if (id === 'confirmModal' && state.confirmResolver) { const r = state.confirmResolver; state.confirmResolver = null; r(false); }
    if (id === 'passwordModal' && state.passwordResolver) { const r = state.passwordResolver; state.passwordResolver = null; r(null); }
  }
  /* ---------- Download folder watcher (persistent while app is open) ---------- */
  const DL_SEEN_KEY = 'xmod_dl_seen_v1';
  function loadDlSeen() { try { const a = JSON.parse(localStorage.getItem(DL_SEEN_KEY) || '[]'); return new Set(Array.isArray(a) ? a : []); } catch { return new Set(); } }
  function saveDlSeen(set) { try { localStorage.setItem(DL_SEEN_KEY, JSON.stringify([...set].slice(-120))); } catch {} }
  function stopDownloadWatch() { if (window.__xmodWatchTimer) { clearInterval(window.__xmodWatchTimer); window.__xmodWatchTimer = 0; } }
  async function startDownloadWatch() {
    if (!state.watchDownloads) { stopDownloadWatch(); return; }
    if (window.__xmodWatchTimer) return; // already watching; don't reset the window
    const since = Date.now() - 1800;
    const seen = loadDlSeen();
    window.__xmodWatchTimer = setInterval(async () => {
      if (!state.watchDownloads && !window.__prereqWatch) { stopDownloadWatch(); return; }
      try {
        const r = await api('/api/downloads/recent?since=' + since);
        const hits = (r.items || []).filter(it => !seen.has(it.path + '|' + Math.round(it.mtime || 0)));
        if (!hits.length) return;
        const hit = hits[0];
        seen.add(hit.path + '|' + Math.round(hit.mtime || 0)); saveDlSeen(seen);
        const kindNote = hit.kind === 'split' ? '（分卷压缩包，已自动合并第一卷）' : '';
        toast('发现新下载：' + hit.name + kindNote + '，正在自动识别…', 'ok', 4800);
        await inspectLocalPaths([hit.path], { originalName: hit.name }, { auto: true, origin: 'download-watch' });
      } catch {}
    }, 3000);
  }
  function askPassword(message, hint = '') {
    return new Promise(resolve => {
      state.passwordResolver = resolve;
      const msg = $('#passwordMsg'), inp = $('#passwordInput'), h = $('#passwordHint');
      if (msg) msg.textContent = message || '这个压缩包已加密，请输入解压密码。';
      if (h) h.textContent = hint || '';
      if (inp) { inp.value = ''; inp.type = 'password'; }
      openModal('passwordModal');
      setTimeout(() => { const i = $('#passwordInput'); if (i) i.focus(); }, 60);
    });
  }
  function resolvePassword(ok) {
    const r = state.passwordResolver; state.passwordResolver = null;
    const modal = $('#passwordModal'); if (modal) modal.classList.add('hidden');
    if (r) r(ok ? ((($('#passwordInput') || {}).value) || '') : null);
  }
  function loadRawBrowser(url) {
    const page = $('#browserPage'), frame = $('#browserFrame'), loading = $('#browserLoading');
    if (page) page.classList.add('hidden');
    if (frame) { frame.classList.remove('hidden-frame'); frame.src = url; }
    if (loading) loading.classList.remove('hidden');
    if (window.__viceBrowserTimer) clearTimeout(window.__viceBrowserTimer);
    window.__viceBrowserTimer = setTimeout(() => { const l = $('#browserLoading'); if (l) l.classList.add('hidden'); }, 4500);
    startDownloadWatch();
  }
  function parseGithubRepo(u) {
    try {
      const x = new URL(String(u || ''));
      if (!/^(www\.)?github\.com$/i.test(x.hostname)) return '';
      const parts = x.pathname.split('/').filter(Boolean);
      if (parts.length >= 2) return parts[0] + '/' + parts[1].replace(/\.git$/i, '');
    } catch {}
    return '';
  }
  async function openGithubNative(repo, url, title) {
    const page = $('#browserPage'), frame = $('#browserFrame'), loading = $('#browserLoading');
    if (frame) { frame.classList.add('hidden-frame'); frame.src = 'about:blank'; }
    if (loading) loading.classList.add('hidden');
    $('#browserTitle').textContent = title || repo;
    $('#browserUrl').textContent = url + ' · GitHub 镜像直连';
    const nativeExt = $('#browserExternalBtn'); if (nativeExt) nativeExt.classList.add('hidden');
    if (page) {
      page.classList.remove('hidden');
      page.innerHTML = `<div class="bip-wrap"><div class="bip-card" style="padding:34px;text-align:center"><span class="spinner"></span><p style="margin-top:12px;color:var(--muted)">正在通过镜像读取 GitHub 仓库信息…</p></div></div>`;
      page.scrollTop = 0;
    }
    openModal('browserModal');
    try {
      const r = await api('/api/discover/preview?source=github&repo=' + encodeURIComponent(repo));
      if (!r || !r.preview) throw new Error('没有读取到仓库信息');
      renderGithubNativePage(r.preview, url);
    } catch (e) {
      if (page) page.innerHTML = `<div class="bip-wrap"><div class="bip-card"><h3>${ic('alert')} 读取失败</h3><p>${esc(e.message || String(e))}</p><div class="bip-note">GitHub 直连可能被当前网络阻断；请稍后重试，或在右侧预览面板直接点「一键下载并启用」。</div><div class="pv-actions"><button class="btn btn-primary btn-block" data-action="gh-open-page" data-repo="${esc(repo)}" data-url="${esc(url)}" data-title="${esc(title || repo)}">${ic('refresh')}<span>重试</span></button></div></div></div>`;
    }
  }
  function renderGithubNativePage(p, url) {
    const page = $('#browserPage'); if (!page) return;
    const repo = p.repo || '';
    const home = p.homeUrl || url || ('https://github.com/' + repo);
    const cover = previewCoverUrl(p);
    const feat = (p.features || []).filter(Boolean).slice(0, 4);
    const usage = (p.usage || []).filter(Boolean).slice(0, 4);
    const asset = p.downloadAsset;
    const mirrorAsset = asset && asset.url ? 'https://gh-proxy.com/' + asset.url : '';
    const installBtn = p.directDownload && asset
      ? `<button class="btn btn-primary btn-lg btn-block" data-action="gh-quick-install" data-repo="${esc(repo)}" data-asset="${esc(asset.name || '')}">${ic('download')}<span>一键下载并启用（镜像直连）</span></button>` : '';
    $('#browserTitle').textContent = p.title || repo || 'GitHub Mod';
    $('#browserUrl').textContent = home + ' · GitHub 镜像直连';
    $('#browserExternalBtn').dataset.url = mirrorAsset || ('https://gh-proxy.com/' + home);
    const summary = p.summary || p.rawDescription || '仓库没有填写简介。';
    page.innerHTML = `<div class="bip-wrap">
      <div class="bip-hero">
        <div class="cover-art ${coverTone(p)} ${cover ? 'has-img' : 'no-img'}">${coverArt({ ...p, cover })}</div>
        <div class="bip-hero-shade"></div>
        <div class="bip-hero-copy">
          <span class="bip-kicker">GITHUB · 镜像直连</span>
          <div class="bip-title">${esc(p.title || repo)}</div>
          <div class="bip-sub"><span>作者 ${esc(p.author || repo.split('/')[0] || '未知')}</span><span>★ ${fmtNum(p.stars || 0)}</span>${p.license ? `<span>${esc(p.license)}</span>` : ''}${p.updatedAt ? `<span>更新 ${esc(fmtDate(p.updatedAt))}</span>` : ''}</div>
        </div>
      </div>
      <div class="bip-grid">
        <div class="bip-card">
          <h3>${ic('info')} 这个 Mod 是什么</h3>
          <p data-mod-desc>${esc(summary)}</p>
          ${p.targetHint ? `<div class="pv-hint">${ic('folder')}<div><b style="color:var(--text)">安装位置预判：</b>${esc(p.targetHint)}</div></div>` : ''}
          ${feat.length ? `<div class="pv-section"><h4>${ic('spark')}功能要点</h4><ul class="pv-list">${feat.map(f => `<li data-mod-desc>${esc(f)}</li>`).join('')}</ul></div>` : ''}
          ${usage.length ? `<div class="pv-section"><h4>${ic('gamepad')}用法 / 按键</h4><ol class="pv-list ol">${usage.map(u => `<li data-mod-desc>${esc(u)}</li>`).join('')}</ol></div>` : ''}
          <div class="bip-note">GitHub 直连在当前网络会被拒绝；本页由 VI MOD 自动通过 gh-proxy.com 镜像读取仓库资料，下载也会优先走镜像。</div>
        </div>
        <div class="bip-card">
          <h3>${ic('download')} 下载与安装</h3>
          ${asset ? `<div class="pv-hint">${ic('download')}<div><b style="color:var(--text)">成品包：</b>${esc(asset.name)} · ${fmtSize(asset.size)}${p.release && p.release.downloadCount ? ` · 累计下载 ${fmtNum(p.release.downloadCount)}` : ''}</div></div>` : `<div class="alert-box">${ic('alert')}<div>这个仓库没有 Release 成品包（只有源码），VI MOD 不会把源码当 Mod 安装。</div></div>`}
          <div class="pv-actions">
            ${installBtn}
            ${mirrorAsset ? `<button class="btn btn-ghost btn-block" data-action="open-url" data-url="${esc(mirrorAsset)}">${ic('download')}<span>在外部浏览器用镜像下载</span></button>` : ''}
            <button class="btn btn-ghost btn-block" data-action="gh-open-page" data-repo="${esc(repo)}" data-url="${esc(home)}" data-title="${esc(p.title || repo)}">${ic('refresh')}<span>刷新仓库信息</span></button>
          </div>
          <div class="bip-note" style="margin-top:10px">源仓库：${esc(home)}</div>
          <ol class="bip-steps" style="margin-top:14px">
            <li><b class="num">1</b><span>点「一键下载并启用」，VI MOD 会通过镜像下载 Release 成品包到本机暂存区。</span></li>
            <li><b class="num">2</b><span>自动识别安装目录并检查前置；遇到覆盖或未知结构会先弹出确认清单，不会往 VODKA 根目录乱放。</span></li>
          </ol>
        </div>
      </div>
    </div>`;
    page.scrollTop = 0;
    try { if (window.XI18N && window.XI18N.queueModNodes) window.XI18N.queueModNodes(page); } catch {}
  }
  async function quickInstallRepo(repo, assetName) {
    if (state.quickBusy) return;
    state.quickBusy = true; busy(true, '正在通过镜像下载并识别…');
    try {
      const r = await api('/api/discover/quick-install', { method: 'POST', body: { source: 'github', repo, assetName: assetName || '' } });
      if (r.installed) {
        toast('已安装并启用：' + ((r.record && r.record.name) || repo));
        await Promise.allSettled([loadLibrary(), loadHistory(), loadBootstrap()]);
        if (state.runtime) updateChrome();
        closeModal('browserModal');
      } else if (r.inspection) {
        closeModal('browserModal');
        openInspectModal(r.inspection);
      } else {
        toast(r.message || '需要确认', 'warn', 5000);
      }
    } catch (e) {
      toast('下载/安装失败：' + (e.message || e), 'err', 7500);
    }
    state.quickBusy = false; busy(false);
  }
  function openBuiltin(rawUrl, title = '', itemId = '') {
    const url = safeUrl(rawUrl); if (!url) { toast('链接不合法', 'err'); return; }
    const item = itemId ? (state.discover.items.find(x => x.id === itemId) || (state.preview && state.preview.id === itemId ? state.preview : null)) : null;
    window.__lastBuiltin = { url, title, itemId };
    $('#browserTitle').textContent = title || 'GTA6 Mod 页面';
    const ghRepo = parseGithubRepo(url);
    if (ghRepo && !(item && item.source === 'libertycity')) { openGithubNative(ghRepo, url, title); return; }
    const navUrl = ghDirectUrl(url);
    $('#browserUrl').textContent = navUrl !== url ? url + ' · 镜像直连' : url;
    const gemExt = $('#browserExternalBtn'); if (gemExt) { gemExt.classList.remove('hidden'); gemExt.dataset.url = navUrl; }
    const page = $('#browserPage'), frame = $('#browserFrame'), loading = $('#browserLoading');
    if (item && item.source === 'libertycity') {
      // Clean native page inside the built-in browser: real mod info + guide, then open the official page in-place for download.
      if (window.__viceBrowserTimer) clearTimeout(window.__viceBrowserTimer);
      if (frame) { frame.classList.add('hidden-frame'); frame.src = 'about:blank'; }
      if (loading) loading.classList.add('hidden');
      const cover = item.coverFull || item.cover || '';
      page.classList.remove('hidden');
      page.innerHTML = `<div class="bip-wrap">
        <div class="bip-hero">
          <div class="cover-art ${coverTone(item)} ${cover ? 'has-img' : 'no-img'}">${coverArt({ ...item, cover })}</div>
          <div class="bip-hero-shade"></div>
          <div class="bip-hero-copy">
            <span class="bip-kicker">LIBERTYCITY · GTA6 MOD</span>
            <div class="bip-title">${esc(item.title || '')}</div>
            <div class="bip-sub"><span>作者 ${esc(item.author || '未知')}</span><span>${esc(item.category || '其他')}</span><span>下载 ${fmtNum(item.downloads || 0)}</span><span>${esc(item.size || '')}</span><span>发布 ${esc(fmtDate(item.datePublished || item.updatedAt || ''))}</span></div>
          </div>
        </div>
        <div class="bip-grid">
          <div class="bip-card">
            <h3>${ic('info')} 这个 Mod 是什么</h3>
            <p data-mod-desc>${esc(item.summary || '原帖没有提供摘要，打开官方页面查看完整介绍。')}</p>
            <div class="bip-note">来源页面：${esc(url)}</div>
          </div>
          <div class="bip-card">
            <h3>${ic('download')} 下载与安装</h3>
            <div class="bip-download">
              <button class="btn btn-primary" data-action="browser-raw" data-url="${esc(url)}">${ic('download')}<span>前往官方下载页</span></button>
              <button class="btn btn-ghost" data-action="open-url" data-url="${esc(url)}">${ic('external')}<span>在外部浏览器打开</span></button>
            </div>
            <div class="bip-note" style="margin-top:10px">仍然在内置浏览器里完成下载，不会强制跳出到系统浏览器。</div>
            <ol class="bip-steps" style="margin-top:14px">
              <li><b class="num">1</b><span>点「前往官方下载页」，这里会切换到 LibertyCity 官方原帖，不需要离开 VI MOD。</span></li>
              <li><b class="num">2</b><span>在官方页面点 Download；站点可能先倒计时 30 秒，属正常流程。</span></li>
              <li><b class="num">3</b><span>下载完成后，把文件直接拖进 VI MOD 窗口：自动识别安装位置、检查前置，并一键安装启用。</span></li>
            </ol>
          </div>
        </div>
      </div>`;
      page.scrollTop = 0;
      openModal('browserModal');
      return;
    }
    if (page) page.classList.add('hidden');
    if (frame) { frame.classList.remove('hidden-frame'); frame.src = navUrl; }
    if (loading) loading.classList.remove('hidden');
    if (window.__viceBrowserTimer) clearTimeout(window.__viceBrowserTimer);
    // Some ad-heavy pages never fire iframe load for 10s+; reveal the page after a short grace period.
    window.__viceBrowserTimer = setTimeout(() => { const l = $('#browserLoading'); if (l) l.classList.add('hidden'); }, 4500);
    openModal('browserModal');
  }
  function confirmDialog({ title, bodyHtml, confirmText = '确认', cancelText = '取消', danger = false }) {
    return new Promise(resolve => {
      $('#confirmTitle').textContent = title || '确认';
      $('#confirmBody').innerHTML = bodyHtml || '';
      $('#confirmFoot').innerHTML = `<button class="btn btn-ghost" data-confirm="no">${esc(cancelText)}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-confirm="yes">${esc(confirmText)}</button>`;
      state.confirmResolver = resolve;
      openModal('confirmModal');
    });
  }

  /* ---------- prefs: theme / color wheel / zoom / animations ---------- */
  const CW_PRESETS = [
    { name: '曜夜珊瑚', c1: '#FF6B4A', c2: '#E9B964' },
    { name: '赛博紫青', c1: '#A970FF', c2: '#22D3EE' },
    { name: '电光青蓝', c1: '#27D3C2', c2: '#4F8CFF' },
    { name: '日落玫金', c1: '#FF5E8A', c2: '#FFB15C' },
    { name: '极光绿蓝', c1: '#4ADE80', c2: '#38BDF8' },
    { name: '冰银蓝', c1: '#8AB4FF', c2: '#D7E3FF' },
    { name: '暗金', c1: '#F5B942', c2: '#FF7A45' },
    { name: '蜜桃粉', c1: '#FF8FB3', c2: '#FFD6A5' },
    { name: '薄荷绿', c1: '#5EEAD4', c2: '#A7F3D0' },
    { name: '香芋紫', c1: '#C4B5FD', c2: '#F0ABFC' },
    { name: '天空蓝', c1: '#7DD3FC', c2: '#BAE6FD' },
    { name: '枫叶红', c1: '#F87171', c2: '#FCA5A5' },
    { name: '奶油橙', c1: '#FDBA74', c2: '#FDE68A' },
  ];
  const WHEEL_CACHE = new Map();
  function hexToRgb(hex) { let h = String(hex || '').replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); if (!/^[0-9a-f]{6}$/i.test(h) || isNaN(n)) return { r: 255, g: 107, b: 74 }; return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }; }
  function rgbToHex(r, g, b) { return '#' + [r, g, b].map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('').toUpperCase(); }
  function hsvToRgb(h, s, v) { h = ((h % 360) + 360) % 360; const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; let r = 0, g = 0, b = 0; if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; } return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 }; }
  function rgbToHsv(r, g, b) { r /= 255; g /= 255; b /= 255; const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min; let h = 0; if (d) { if (max === r) h = 60 * (((g - b) / d) % 6); else if (max === g) h = 60 * ((b - r) / d + 2); else h = 60 * ((r - g) / d + 4); } h = (h + 360) % 360; return { h, s: max ? d / max : 0, v: max }; }
  function themeDefaultColors(themeId) { const t = THEMES.find(x => x.id === themeId) || THEMES[0]; return { c1: t.sw[1], c2: t.sw[2] }; }
  function loadPrefs() {
    try {
      const t = localStorage.getItem('vicemod_theme'); if (THEMES.some(x => x.id === t)) state.theme = t;
      const z = Number(localStorage.getItem('vicemod_zoom')); if (z >= 75 && z <= 150) state.zoom = z;
      state.noMotion = localStorage.getItem('vicemod_nomotion') === '1';
      state.watchDownloads = localStorage.getItem('xmod_watch_downloads') === '1';
      const rad = Number(localStorage.getItem('vicemod_radius')); if (rad >= 8 && rad <= 24) state.radius = Math.round(rad);
      const dens = localStorage.getItem('vicemod_density'); if (dens === 'compact' || dens === 'comfortable') state.density = dens;
      const gl = localStorage.getItem('vicemod_glow'); if (gl === '0' || gl === '1') state.glow = gl !== '0';
      const fs = localStorage.getItem('vicemod_font'); if (['default', 'rounded', 'mono', 'serif'].includes(fs)) state.fontStyle = fs;
      const sv = localStorage.getItem('vicemod_start_view'); if (['home', 'my', 'launchers', 'settings'].includes(sv)) state.startView = sv;
      const ds = localStorage.getItem('vicemod_default_sort'); if (['hot', 'new', 'name'].includes(ds)) state.defaultSort = ds;
      const raw = localStorage.getItem('xmod_colors');
      if (raw) { const c = JSON.parse(raw); if (c && /^#[0-9a-f]{6}$/i.test(c.c1 || '') && /^#[0-9a-f]{6}$/i.test(c.c2 || '')) { state.customColors = { c1: c.c1.toUpperCase(), c2: c.c2.toUpperCase(), v: Math.max(45, Math.min(100, Number(c.v) || 96)) }; state.cwV = state.customColors.v; const m = rgbToHsv(hexToRgb(c.c1).r, hexToRgb(c.c1).g, hexToRgb(c.c1).b), a = rgbToHsv(hexToRgb(c.c2).r, hexToRgb(c.c2).g, hexToRgb(c.c2).b); state.cwMain = { h: m.h, s: m.s }; state.cwAux = { h: a.h, s: a.s }; } }
    } catch {}
  }
  function saveColorPrefs() { try { if (state.customColors) localStorage.setItem('xmod_colors', JSON.stringify(state.customColors)); else localStorage.removeItem('xmod_colors'); } catch {} queueUiPrefsSave(); }
  const CW_CUSTOM_KEY = 'xmod_cw_custom_v1';
  function loadCustomCwPresets() { try { const a = JSON.parse(localStorage.getItem(CW_CUSTOM_KEY) || '[]'); return Array.isArray(a) ? a.filter(p => p && /^#[0-9a-f]{6}$/i.test(p.c1 || '') && /^#[0-9a-f]{6}$/i.test(p.c2 || '')).slice(0, 8) : []; } catch { return []; } }
  function saveCustomCwPresets(arr) { try { localStorage.setItem(CW_CUSTOM_KEY, JSON.stringify((arr || []).slice(0, 8))); } catch {} queueUiPrefsSave(); }
  function accentTextColor(hex) { const c = hexToRgb(hex); const lum = (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255; return lum > 0.62 ? '#111418' : '#ffffff'; }
  function relLum(hex) { const c = hexToRgb(hex); const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); }
  function contrastRatio(a, b) { const la = relLum(a), lb = relLum(b); const hi = Math.max(la, lb), lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); }
  function themeBgHex() { const t = THEMES.find(x => x.id === state.theme) || THEMES[0]; return (t.sw && t.sw[0]) || '#09090b'; }
  function applyCustomColors() {
    const root = document.documentElement;
    ['--accent', '--accent-text', '--accent-soft', '--accent-line', '--accent2', '--hero-grad'].forEach(k => root.style.removeProperty(k));
    const cc = state.customColors; if (!cc) { renderCwContrast(); return; }
    const c1 = hexToRgb(cc.c1), c2 = hexToRgb(cc.c2);
    root.style.setProperty('--accent', cc.c1);
    root.style.setProperty('--accent-text', accentTextColor(cc.c1));
    root.style.setProperty('--accent-soft', `rgba(${c1.r},${c1.g},${c1.b},.14)`);
    root.style.setProperty('--accent-line', `rgba(${c1.r},${c1.g},${c1.b},.44)`);
    root.style.setProperty('--accent2', cc.c2);
    root.style.setProperty('--hero-grad', `radial-gradient(120% 140% at 0% 0%, rgba(${c1.r},${c1.g},${c1.b},.17), transparent 55%), radial-gradient(90% 120% at 100% 100%, rgba(${c2.r},${c2.g},${c2.b},.10), transparent 60%)`);
    renderCwContrast();
  }
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    try { localStorage.setItem('vicemod_theme', state.theme); } catch {}
    applyCustomColors();
    queueUiPrefsSave();
  }
  function applyAppearance() {
    const root = document.documentElement;
    const r = Math.max(8, Math.min(24, Math.round(Number(state.radius) || 18)));
    state.radius = r;
    root.style.setProperty('--card-radius', r + 'px');
    root.style.setProperty('--r-lg', r + 'px');
    root.style.setProperty('--r-md', Math.max(8, r - 4) + 'px');
    root.style.setProperty('--r-sm', Math.max(6, r - 8) + 'px');
    root.classList.toggle('dense', state.density === 'compact');
    root.classList.toggle('no-glow', !state.glow);
    root.classList.toggle('font-rounded', state.fontStyle === 'rounded');
    root.classList.toggle('font-mono', state.fontStyle === 'mono');
    root.classList.toggle('font-serif', state.fontStyle === 'serif');
    try {
      localStorage.setItem('vicemod_radius', String(r));
      localStorage.setItem('vicemod_density', state.density === 'compact' ? 'compact' : 'comfortable');
      localStorage.setItem('vicemod_glow', state.glow ? '1' : '0');
      localStorage.setItem('vicemod_font', state.fontStyle);
    } catch {}
    const rad = $('#setRadius'); if (rad) rad.value = String(r);
    const rl = $('#radiusLabel'); if (rl) rl.textContent = r + 'px';
    $$('#densityPills [data-density]').forEach(b => b.classList.toggle('active', b.dataset.density === state.density));
    const gl = $('#setGlow'); if (gl) gl.checked = !!state.glow;
    const fs = $('#setFont'); if (fs) fs.value = state.fontStyle;
    queueUiPrefsSave();
  }
  function drawColorWheel(canvas, st, v) {
    if (!canvas) return;
    const size = 188; const dpr = Math.min(window.devicePixelRatio || 1, 2); const px = Math.round(size * dpr);
    canvas.width = px; canvas.height = px; canvas.style.width = size + 'px'; canvas.style.height = size + 'px';
    const ctx = canvas.getContext('2d'); const r = px / 2; const key = px + '|' + Math.round(v * 100);
    let base = WHEEL_CACHE.get(key);
    if (!base) {
      base = ctx.createImageData(px, px); const d = base.data;
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
        const dx = x + .5 - r, dy = y + .5 - r, dist = Math.hypot(dx, dy), i = (y * px + x) * 4;
        if (dist <= r) { const hue = ((Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360, sat = Math.min(1, dist / r); const c = hsvToRgb(hue, sat, v); d[i] = c.r; d[i + 1] = c.g; d[i + 2] = c.b; d[i + 3] = 255; } else d[i + 3] = 0;
      }
      WHEEL_CACHE.set(key, base); if (WHEEL_CACHE.size > 8) WHEEL_CACHE.delete(WHEEL_CACHE.keys().next().value);
    }
    ctx.putImageData(base, 0, 0);
    const rad = st.h * Math.PI / 180, kr = r * st.s, kx = r + Math.cos(rad) * kr, ky = r + Math.sin(rad) * kr;
    const col = hsvToRgb(st.h, st.s, v);
    ctx.beginPath(); ctx.arc(kx, ky, Math.max(6, 6.5 * dpr), 0, Math.PI * 2); ctx.fillStyle = `rgb(${Math.round(col.r)},${Math.round(col.g)},${Math.round(col.b)})`; ctx.fill();
    ctx.lineWidth = 2.2 * dpr; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.beginPath(); ctx.arc(kx, ky, Math.max(9, 9.5 * dpr), 0, Math.PI * 2); ctx.lineWidth = 1.4 * dpr; ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.stroke();
  }
  function renderCwPresets() {
    const box = $('#cwPresets'); if (!box) return;
    const cc = state.customColors;
    const builtins = CW_PRESETS.map((p, i) => `<button type="button" class="cw-preset ${cc && cc.c1 === p.c1 && cc.c2 === p.c2 ? 'active' : ''}" data-cw-preset="${i}" title="${esc(p.name)}" style="--p1:${p.c1};--p2:${p.c2}"></button>`).join('');
    const customs = loadCustomCwPresets().map((p, i) => `<button type="button" class="cw-preset custom ${cc && cc.c1 === p.c1 && cc.c2 === p.c2 ? 'active' : ''}" data-cw-custom="${i}" title="自定义预设：${esc(p.name)}（右键删除）" style="--p1:${p.c1};--p2:${p.c2}"></button>`).join('');
    box.innerHTML = builtins + customs + `<button type="button" class="cw-preset cw-add" id="cwAddPreset" title="保存当前配色为自定义预设">＋</button>`;
  }
  function renderCwContrast() {
    const box = $('#cwContrast'); if (!box) return;
    const d = themeDefaultColors(state.theme);
    const cc = state.customColors || { c1: d.c1, c2: d.c2 };
    const text = accentTextColor(cc.c1);
    const ratio = contrastRatio(cc.c1, text);
    const bg = themeBgHex();
    const bgRatio = contrastRatio(cc.c1, bg);
    const auxRatio = contrastRatio(cc.c2, bg);
    const lvl = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA Large' : '不达标';
    box.innerHTML = `<div class="cw-contrast-head"><b>WCAG 对比度自检</b><span class="cw-ratio ${ratio >= 4.5 ? 'pass' : 'fail'}">按钮文字 ${ratio.toFixed(2)}:1 · ${lvl}</span>${ratio < 4.5 ? `<button type="button" class="btn btn-primary btn-sm" id="cwFixContrast">${ic('spark')}<span>一键修正到 ≥4.5:1</span></button>` : `<span class="cw-ok">${ic('check')}按钮文字对比度达标</span>`}</div><div class="cw-contrast-bar"><span class="cw-chip" style="background:${cc.c1};color:${text}">主按钮预览</span><span class="cw-chip aux" style="border-color:${cc.c2};color:${cc.c2}">辅色标签</span><span class="cw-meta">主色对背景 ${bgRatio.toFixed(2)}:1 · 辅色对背景 ${auxRatio.toFixed(2)}:1</span></div>`;
    const btn = $('#cwFixContrast'); if (btn) btn.onclick = fixCwContrast;
  }
  function fixCwContrast() {
    const d = themeDefaultColors(state.theme);
    const cc = state.customColors || { c1: d.c1, c2: d.c2, v: 96 };
    const curText = accentTextColor(cc.c1);
    if (contrastRatio(cc.c1, curText) >= 4.5) { toast('当前按钮文字对比度已达标', 'ok', 1800); return; }
    const hsv = rgbToHsv(hexToRgb(cc.c1).r, hexToRgb(cc.c1).g, hexToRgb(cc.c1).b);
    let best = null;
    for (let v = 0.15; v <= 1.0001; v += 0.01) {
      const rgb = hsvToRgb(hsv.h, hsv.s, v); const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
      if (contrastRatio(hex, accentTextColor(hex)) >= 4.5) {
        if (!best || Math.abs(v - hsv.v) < Math.abs(best.v - hsv.v)) best = { hex, v };
      }
    }
    if (!best) { toast('这组色相/饱和度无法达标，请降低饱和度后重试', 'warn', 3600); return; }
    const nv = Math.max(45, Math.min(100, Math.round(best.v * 100)));
    state.customColors = { c1: best.hex, c2: cc.c2, v: nv };
    state.cwV = nv;
    const br = $('#cwBright'), bl = $('#cwBrightLabel'); if (br) br.value = nv; if (bl) bl.textContent = nv + '%';
    saveColorPrefs(); applyCustomColors(); renderColorWheels();
    toast('已校正主色亮度 → ' + best.hex + '，按钮文字对比度 ' + contrastRatio(best.hex, accentTextColor(best.hex)).toFixed(2) + ':1', 'ok', 3600);
  }
  function updateWheelUI() {
    const cc = state.customColors; if (!cc) return;
    const mh = $('#cwMainHex'), ah = $('#cwAuxHex'); if (mh) mh.textContent = cc.c1; if (ah) ah.textContent = cc.c2;
    drawColorWheel($('#cwMain'), state.cwMain, state.cwV / 100);
    drawColorWheel($('#cwAux'), state.cwAux, state.cwV / 100);
    renderCwPresets(); renderCwContrast();
  }
  function renderColorWheels() {
    const cwM = $('#cwMain'); if (!cwM) return;
    let c1, c2;
    if (state.customColors) { c1 = state.customColors.c1; c2 = state.customColors.c2; state.cwV = state.customColors.v; }
    else { const d = themeDefaultColors(state.theme); c1 = d.c1; c2 = d.c2; state.cwV = 96; }
    const m = rgbToHsv(hexToRgb(c1).r, hexToRgb(c1).g, hexToRgb(c1).b), a = rgbToHsv(hexToRgb(c2).r, hexToRgb(c2).g, hexToRgb(c2).b);
    state.cwMain = { h: m.h, s: m.s }; state.cwAux = { h: a.h, s: a.s };
    const mh = $('#cwMainHex'), ah = $('#cwAuxHex'); if (mh) mh.textContent = c1.toUpperCase(); if (ah) ah.textContent = c2.toUpperCase();
    const br = $('#cwBright'), bl = $('#cwBrightLabel'); if (br) br.value = state.cwV; if (bl) bl.textContent = state.cwV + '%';
    drawColorWheel($('#cwMain'), state.cwMain, state.cwV / 100);
    drawColorWheel($('#cwAux'), state.cwAux, state.cwV / 100);
    renderCwPresets(); renderCwContrast();
  }
  function currentWheelHex(st) { const c = hsvToRgb(st.h, st.s, state.cwV / 100); return rgbToHex(c.r, c.g, c.b); }
  function commitWheelColors() {
    state.customColors = { c1: currentWheelHex(state.cwMain), c2: currentWheelHex(state.cwAux), v: state.cwV };
    saveColorPrefs(); applyCustomColors(); updateWheelUI();
  }
  function applyCwPreset(idx) {
    const p = CW_PRESETS[idx]; if (!p) return;
    state.cwV = 96; const m = rgbToHsv(hexToRgb(p.c1).r, hexToRgb(p.c1).g, hexToRgb(p.c1).b), a = rgbToHsv(hexToRgb(p.c2).r, hexToRgb(p.c2).g, hexToRgb(p.c2).b);
    state.cwMain = { h: m.h, s: m.s }; state.cwAux = { h: a.h, s: a.s };
    const br = $('#cwBright'), bl = $('#cwBrightLabel'); if (br) br.value = 96; if (bl) bl.textContent = '96%';
    state.customColors = { c1: p.c1, c2: p.c2, v: 96 };
    saveColorPrefs(); applyCustomColors(); updateWheelUI(); toast('配色：' + p.name, 'ok', 1600);
  }
  function resetCustomColors(silent) {
    state.customColors = null; state.cwV = 96; saveColorPrefs(); applyCustomColors(); renderColorWheels();
    if (!silent) toast('已恢复当前主题默认配色', 'ok', 1800);
  }
  function applyCustomCwPreset(idx) {
    const p = loadCustomCwPresets()[idx]; if (!p) return;
    state.cwV = 96; const m = rgbToHsv(hexToRgb(p.c1).r, hexToRgb(p.c1).g, hexToRgb(p.c1).b), a = rgbToHsv(hexToRgb(p.c2).r, hexToRgb(p.c2).g, hexToRgb(p.c2).b);
    state.cwMain = { h: m.h, s: m.s }; state.cwAux = { h: a.h, s: a.s };
    const br = $('#cwBright'), bl = $('#cwBrightLabel'); if (br) br.value = 96; if (bl) bl.textContent = '96%';
    state.customColors = { c1: p.c1, c2: p.c2, v: 96 };
    saveColorPrefs(); applyCustomColors(); updateWheelUI(); toast('配色：' + p.name, 'ok', 1600);
  }
  function saveCurrentCwPreset() {
    const d = themeDefaultColors(state.theme);
    const cc = state.customColors ? { c1: state.customColors.c1, c2: state.customColors.c2 } : { c1: d.c1, c2: d.c2 };
    const list = loadCustomCwPresets();
    if (list.some(p => p.c1 === cc.c1 && p.c2 === cc.c2)) { toast('这组配色已在自定义预设里', 'ok', 1800); return; }
    if (list.length >= 8) { toast('自定义预设最多 8 个，右键可删除旧预设', 'warn', 3000); return; }
    list.push({ name: '自定义 ' + (list.length + 1), c1: cc.c1, c2: cc.c2 });
    saveCustomCwPresets(list); renderCwPresets(); toast('已保存为自定义预设', 'ok', 1800);
  }
  function deleteCustomCwPreset(idx) {
    const list = loadCustomCwPresets(); if (!list[idx]) return;
    const removed = list.splice(idx, 1)[0]; saveCustomCwPresets(list); renderCwPresets(); toast('已删除自定义预设：' + removed.name, 'ok', 1800);
  }
  function downloadTextFile(name, text, type = 'application/json') {
    const blob = new Blob([text], { type: type + ';charset=utf-8' });
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function exportThemeJson() {
    const d = themeDefaultColors(state.theme);
    const cc = state.customColors || { c1: d.c1, c2: d.c2, v: 96 };
    const data = { app: 'VI MOD', kind: 'theme', version: 1, exportedAt: new Date().toISOString(), theme: state.theme, c1: cc.c1, c2: cc.c2, v: cc.v || state.cwV || 96, presets: loadCustomCwPresets() };
    downloadTextFile('vimod-theme-' + Date.now() + '.json', JSON.stringify(data, null, 2));
    toast('主题 JSON 已导出，可分享给别人导入', 'ok', 2800);
  }
  function importThemeText(text) {
    let data;
    try { data = JSON.parse(text); } catch { toast('主题文件不是合法 JSON', 'err', 3200); return; }
    const d = Array.isArray(data) ? (data[0] || {}) : (data || {});
    if (!/^#[0-9a-f]{6}$/i.test(d.c1 || '') || !/^#[0-9a-f]{6}$/i.test(d.c2 || '')) { toast('主题文件缺少合法的 c1 / c2 颜色', 'err', 3600); return; }
    if (THEMES.some(t => t.id === d.theme)) state.theme = d.theme;
    state.customColors = { c1: d.c1.toUpperCase(), c2: d.c2.toUpperCase(), v: Math.max(45, Math.min(100, Number(d.v) || 96)) };
    state.cwV = state.customColors.v;
    if (Array.isArray(d.presets) && d.presets.length) {
      const cur = loadCustomCwPresets();
      for (const p of d.presets.slice(0, 8)) {
        if (!p || !/^#[0-9a-f]{6}$/i.test(p.c1 || '') || !/^#[0-9a-f]{6}$/i.test(p.c2 || '')) continue;
        if (cur.some(x => x.c1 === p.c1.toUpperCase() && x.c2 === p.c2.toUpperCase())) continue;
        if (cur.length >= 8) break;
        cur.push({ name: String(p.name || '导入预设').slice(0, 16), c1: p.c1.toUpperCase(), c2: p.c2.toUpperCase() });
      }
      saveCustomCwPresets(cur);
    }
    saveColorPrefs(); applyTheme(); renderThemeGrid(); renderColorWheels();
    toast('已应用导入的主题配色', 'ok', 2600);
  }
  function bindColorWheel(canvas, key) {
    if (!canvas || canvas.dataset.wheelBound) return; canvas.dataset.wheelBound = '1';
    let dragging = false, raf = 0, lastEv = null;
    const apply = () => { raf = 0; if (!lastEv) return; const e = lastEv; const r = canvas.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; const dx = e.clientX - cx, dy = e.clientY - cy; const dist = Math.hypot(dx, dy); const s = Math.min(1, dist / (r.width / 2)); let h = ((Math.atan2(dy, dx) * 180 / Math.PI) + 360) % 360; if (dist < 2) h = state[key].h; state[key] = { h, s }; commitWheelColors(); };
    canvas.addEventListener('pointerdown', (e) => { dragging = true; if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch {} } lastEv = e; apply(); e.preventDefault(); });
    canvas.addEventListener('pointermove', (e) => { if (!dragging) return; lastEv = e; if (!raf) raf = requestAnimationFrame(apply); });
    const stop = () => { dragging = false; lastEv = null; if (raf) { cancelAnimationFrame(raf); raf = 0; } };
    canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop); canvas.addEventListener('lostpointercapture', stop);
  }
  function applyMotion() {
    document.documentElement.classList.toggle('no-motion', !!state.noMotion);
    try { localStorage.setItem('vicemod_nomotion', state.noMotion ? '1' : '0'); } catch {}
    queueUiPrefsSave();
  }
  function applyZoom() {
    const z = state.zoom / 100;
    const w = window.innerWidth / z, h = window.innerHeight / z;
    app.style.zoom = String(z);
    app.style.width = w + 'px';
    app.style.height = h + 'px';
    app.style.setProperty('--app-h', h + 'px');
    app.style.setProperty('--app-w', w + 'px');
    app.classList.toggle('narrow', w < 1180);
    app.classList.toggle('compact', w < 980);
    const zs = $('#zoomSlider'); if (zs) zs.value = state.zoom;
    const sz = $('#setZoom'); if (sz) sz.value = state.zoom;
    const zl = $('#zoomLabel'); if (zl) zl.textContent = state.zoom + '%';
    const sl = $('#setZoomLabel'); if (sl) sl.textContent = state.zoom + '%';
  }
  function setZoom(v) {
    const z = Math.max(75, Math.min(150, Math.round(Number(v) || 100)));
    state.zoom = z;
    try { localStorage.setItem('vicemod_zoom', String(z)); } catch {}
    applyZoom();
    queueUiPrefsSave();
    if (state.view === 'home' && state.selectedId) renderPreview();
  }
  function renderThemeGrid() {
    const grid = $('#themeGrid'); if (!grid) return;
    grid.innerHTML = THEMES.map(t => `<button class="theme-card ${state.theme === t.id && !state.customColors ? 'active' : ''}" data-theme-pick="${t.id}"><span class="theme-swatches">${t.sw.map(c => `<i style="background:${c}"></i>`).join('')}</span><span><span class="theme-name">${esc(t.name)}</span><span class="theme-desc">${esc(t.desc)}</span></span></button>`).join('');
  }
  function pickTheme(id) {
    if (!THEMES.some(t => t.id === id)) return;
    state.theme = id; state.customColors = null; state.cwV = 96; saveColorPrefs();
    applyTheme(); renderThemeGrid(); renderColorWheels();
  }
  function resetAppearanceSettings() {
    state.theme = 'night'; state.customColors = null; state.cwV = 96;
    state.radius = 18; state.density = 'comfortable'; state.glow = true; state.fontStyle = 'default';
    state.zoom = 100; state.noMotion = false;
    saveColorPrefs(); applyTheme(); applyAppearance(); applyMotion(); applyZoom();
    renderThemeGrid(); renderColorWheels();
    toast('已恢复默认外观设置', 'ok', 1800);
  }

  /* ---------- bootstrap / chrome ---------- */
  async function loadBootstrap() {
    try {
      const d = await api('/api/bootstrap');
      state.boot = d; state.runtime = d.runtime; state.prereqs = d.prereqs;
      updateChrome(); fillSettings();
    } catch (e) { toast('读取环境失败：' + e.message, 'err', 5000); }
  }
  function updateChrome() {
    const lib = state.library;
    const abV = $('#aboutVersion'); if (abV) abV.textContent = 'v' + ((state.boot && state.boot.appVersion) || '1.3.3');
    const counts = lib ? lib.counts : (state.boot && state.boot.counts);
    $('#navCount').textContent = counts ? String(counts.total || 0) : '';
    const miss = (state.prereqs || []).filter(p => !p.ok && ['vise', 'vicehook', 'phone_kit', 'vicerpf_mods', 'vise_luau'].includes(p.id));
    const preEl = $('#navPre'); preEl.textContent = miss.length ? String(miss.length) : ''; preEl.classList.toggle('warn', !!miss.length);
    const rt = state.runtime || (lib && lib.runtime);
    const side = $('#sideStatus'); const txt = side.querySelector('.side-status-text');
    side.classList.remove('warn', 'bad');
    if (!rt) { txt.textContent = '正在检测环境…'; return; }
    if (rt.busy || (rt.running && rt.running.length)) { side.classList.add('warn'); txt.textContent = (rt.running || []).slice(0, 1).join('') + ' 运行中 · 安装已暂停'; }
    else if (!rt.loaderExists) { side.classList.add('bad'); txt.textContent = '未检测到 VODKA 目录'; }
    else if (!rt.gameExists) { side.classList.add('warn'); txt.textContent = '已连接启动器 · 游戏目录缺失'; }
    else { txt.textContent = `VODKA ${rt.vodkaVersion || '已连接'} · 就绪`; }
  }
  function setView(view) {
    if (!TITLES[view]) view = 'home';
    state.view = view;
    $$('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.nav === view));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    $('#pageTitle').textContent = TITLES[view][0];
    $('#pageSub').textContent = TITLES[view][1];
    if (view === 'home') renderHome();
    if (view === 'my') { renderMy(); if (!state.library) loadLibrary(); }
    if (view === 'launchers') {
      renderLaunchers();
      const stale = !state.launchersAt || (Date.now() - state.launchersAt) > 5 * 60 * 1000;
      if (!state.launchersLoading && (!state.launchers || stale)) loadLaunchers(false);
    }
    if (view === 'prereqs') { renderPrereqs(); loadPrereqs(); }
    if (view === 'history') { renderHistory(); if (!state.history && !state.historyLoading) loadHistory(); }
    if (view === 'ai') { renderAI(); setTimeout(() => { const i = $('#aiInput'); if (i) i.focus(); }, 80); }
    if (view === 'settings') { fillSettings(); renderThemeGrid(); renderColorWheels(); }
  }

  /* ---------- Discover / Home ---------- */
  function renderHome() {
    const d = state.discover;
    const grid = $('#homeGrid'); const meta = $('#discoverMeta'); const empty = $('#homeEmpty'); const more = $('#homeMore');
    if (d.loading) {
      meta.innerHTML = `<div class="meta-left"><span class="spinner"></span><span>正在加载 GTA6 全量 Mod 目录…</span></div>`;
    } else if (d.mode === 'catalog') {
      const src = d.source || 'all';
      const srcLabel = src === 'libertycity' ? 'LibertyCity' : src === 'github' ? 'GitHub' : src === 'nexus' ? 'N网（Nexus Mods）' : src === 'web' ? '网页聚合' : '';
      const totalShown = state.favOnly ? d.total : (src === 'all' ? (d.totalAll || d.total || d.items.length) : d.total);
      const qPart = d.q ? ` · 搜索“${String(d.q).slice(0, 24)}”匹配 ${d.total} 个` : '';
      let metaCore = '';
      if (d.notice === 'NEXUS_NO_GTA6') metaCore = '来源：N网（Nexus Mods） · GTA6 分区暂时没有 Mod · 共 0 个';
      else if (d.notice === 'GITHUB_NO_GTA6') metaCore = '来源：GitHub · 暂未发现 GTA6 Mod 仓库 · 共 0 个';
      else if (state.favOnly) metaCore = `我的收藏 · 共 ${totalShown} 个 Mod · 已显示 ${d.items.length}`;
      else if (src !== 'all' && srcLabel) metaCore = `来源：${srcLabel} · 共 ${totalShown} 个 GTA6 Mod${qPart} · 已显示 ${d.items.length}`;
      else metaCore = `共 ${totalShown} 个 GTA6 Mod${qPart} · 已显示 ${d.items.length}`;
      const liveBits = [];
      if (d.liveCounts && d.liveCounts.github) liveBits.push(`GitHub 实时 ${d.liveCounts.github}`);
      if (d.liveCounts && d.liveCounts.web) liveBits.push(`网页聚合 ${d.liveCounts.web}`);
      const liveErr = d.liveErrors || [];
      meta.innerHTML = `<div class="meta-left"><span>${esc(tr(metaCore))}</span>${liveBits.map(b => `<span class="badge accent">${esc(b)}</span>`).join('')}${d.fetchedAt ? `<span class="badge">${esc(tr('目录更新 ' + fmtTime(d.fetchedAt)))}</span>` : ''}${(d.errors || []).length ? `<span class="badge gold" title="${esc(d.errors.join('；'))}">${esc(tr('部分来源刷新失败'))}</span>` : ''}${liveErr.length ? `<span class="badge gold" title="${esc(liveErr.join('；'))}">${esc(tr('实时来源部分失败'))}</span>` : ''}</div>`;
    } else {
      meta.innerHTML = `<div class="meta-left"><span>${d.loaded ? `找到 <b style="color:var(--text)">${d.items.length}</b> 个候选` : '准备搜索'}${d.query ? ` · 查询：${esc(String(d.q || '').slice(0, 40))}` : ''}</span>${(d.errors || []).length ? `<span class="badge gold" title="${esc(d.errors.join('；'))}">部分来源不可用</span>` : ''}</div><span>点击卡片查看大图预览与安装位置</span>`;
    }
    if (d.loading) {
      grid.innerHTML = Array.from({ length: 6 }).map((_, i) => `<div class="skeleton-card" style="--i:${i}"><div class="skel skel-cover"></div><div class="skel skel-line"></div><div class="skel skel-line w85"></div><div class="skel skel-line short"></div></div>`).join('');
      empty.classList.add('hidden'); if (more) more.classList.add('hidden'); renderPreview(); return;
    }
    if (!d.items.length) {
      grid.innerHTML = ''; if (more) more.classList.add('hidden'); empty.classList.remove('hidden');
      if (d.notice === 'WEB_NO_RESULT') {
        empty.innerHTML = `<div class="empty-ic">${ic('search')}</div><h3>网页聚合暂未找到结果</h3><p>可以输入更具体的关键词（例如 reflection、vehicle、phone-kit），或切换到全部来源 / GitHub 再试。</p><div class="chips"><button class="chip" data-source-jump="all">全部来源</button><button class="chip" data-source-jump="github">GitHub</button></div>`;
      } else if (d.notice === 'GITHUB_NO_GTA6') {
        empty.innerHTML = `<div class="empty-ic">${ic('layers')}</div><h3>GitHub 暂无 GTA6 Mod 仓库</h3><p>VI MOD 已接入 GitHub 搜索；目前还没有找到公开的 GTA6 Mod 仓库。有新仓库出现后会自动显示在这里，也可以先浏览 LibertyCity 或全部来源。</p><div class="chips"><button class="chip" data-source-jump="all">全部来源</button><button class="chip" data-source-jump="libertycity">LibertyCity</button></div>`;
      } else if (state.favOnly && state.communitySummary.loaded && !(state.communitySummary.favorites || []).length) {
        empty.innerHTML = `<div class="empty-ic">${ic('heart')}</div><h3>还没有收藏任何 Mod</h3><p>在 Mod 预览里点「收藏」，收藏的 Mod 会集中显示在这里，方便下次快速找到。</p><div class="chips"><button class="chip" data-action="clear-fav">去逛全部 Mod</button></div>`;
      } else if (state.favOnly) {
        empty.innerHTML = `<div class="empty-ic">${ic('heart')}</div><h3>收藏里没有匹配的 Mod</h3><p>换个关键词、分类或来源再试；也可以清空搜索后查看全部收藏。</p><div class="chips"><button class="chip" data-action="clear-fav">查看全部 Mod</button></div>`;
      } else if (d.notice === 'NEXUS_NO_GTA6') {
        empty.innerHTML = `<div class="empty-ic">${ic('layers')}</div><h3>N网（Nexus Mods）暂时没有 GTA6 Mod</h3><p>Nexus Mods 目前还没有上架 GTA6 的 Mod；等 N 网有可用条目后会自动显示在这里。你可以先切到 LibertyCity、GitHub 或在全部来源中浏览。</p><div class="chips"><button class="chip" data-source-jump="all">全部来源</button><button class="chip" data-source-jump="libertycity">LibertyCity</button><button class="chip" data-source-jump="github">GitHub</button><button class="chip" data-action="open-url" data-url="https://www.nexusmods.com/">${ic('external')} 打开 Nexus Mods 官网</button></div>`;
      } else {
        empty.innerHTML = `<div class="empty-ic">${ic('search')}</div><h3>${d.loaded ? '没有找到匹配的 Mod' : '来搜一个 Mod'}</h3><p>${d.loaded ? '换个关键词、放宽来源或分类再试；也可以直接粘贴 Mod 原帖 / GitHub 链接。' : '试试热门方向，或者把 Mod 压缩包直接拖进窗口识别安装。'}</p><div class="chips"><button class="chip" data-quick-search="画质">画质</button><button class="chip" data-quick-search="载具">载具</button><button class="chip" data-quick-search="phone-kit">手机 App</button><button class="chip" data-quick-search="editor">角色编辑</button><button class="chip" data-quick-search="reflection">反射</button></div>`;
      }
      renderPreview(); return;
    }
    empty.classList.add('hidden');
    grid.innerHTML = d.items.map((c, i) => {
      const sel = state.selectedId === c.id;
      const tone = coverTone(c);
      const foot = c.source === 'libertycity'
        ? `下载 ${fmtNum(c.downloads)}${c.size ? ' · ' + esc(c.size) : ''}`
        : (c.source === 'github' ? '★ ' + fmtNum(c.stars) : '网页来源');
      return `<button class="mod-card ${sel ? 'selected' : ''} ${tone}" data-action="select-card" data-id="${esc(c.id)}" style="--i:${Math.min(i, 18)}">
        <div class="mod-cover ${c.cover ? 'has-img' : 'fallback'}">${coverArt(c)}<span class="src-tag">${esc(c.sourceLabel || '来源')}</span><span class="selected-dot"></span></div>
        <div class="mod-body"><div class="mod-title">${esc(c.title || '未命名 Mod')}</div><div class="mod-desc" data-mod-desc>${esc(c.summary || '')}</div>
        <div class="mod-foot"><span class="who">${esc(c.author || c.sourceLabel || '')}${c.version ? ' · ' + esc(c.version) : ''}</span><span class="stars">${foot}<span class="community-stats">${communityStatsHtml(c.id)}</span></span></div></div>
      </button>`;
    }).join('');
    if (more) {
      if (d.hasMore) {
        more.classList.remove('hidden');
        more.innerHTML = `<div class="more-count">${esc(tr(state.favOnly ? `已显示 ${d.items.length} / 共 ${d.total} 个收藏 Mod` : `已显示 ${d.items.length} / 共 ${d.total} 个 GTA6 Mod`))}</div><button class="btn btn-ghost" data-action="load-more" ${d.loadingMore ? 'disabled' : ''}>${d.loadingMore ? '<span class="spinner"></span><span>正在加载更多…</span>' : ic('refresh') + '<span>加载更多 Mod</span>'}</button>`;
      } else if (d.mode === 'catalog') {
        more.classList.remove('hidden');
        more.innerHTML = `<div class="more-count">${esc(tr(state.favOnly ? `已显示全部 ${d.total} 个收藏 Mod` : `已显示全部 ${d.total} 个 GTA6 Mod${d.fetchedAt ? ' · 目录更新于 ' + fmtTime(d.fetchedAt) : ''}`))}</div>`;
      } else more.classList.add('hidden');
    }
    renderPreview();
  }
  async function loadDiscover(append = false) {
    const d = state.discover;
    if (append && (d.loadingMore || !d.hasMore)) return;
    const q = String(d.q || '').trim();
    const CATALOG_SOURCES = ['all', 'libertycity', 'github', 'nexus', 'web'];
    const useCatalog = (state.favOnly || CATALOG_SOURCES.includes(d.source)) && !/^https?:\/\//i.test(q);
    if (append) { d.loadingMore = true; renderHome(); }
    else { d.loading = true; d.errors = []; d.page = 1; d.items = []; d.loaded = false; d.notice = ''; renderHome(); }
    try {
      if (state.favOnly && state.communitySummary.loaded && !(state.communitySummary.favorites || []).length) {
        d.items = []; d.total = 0; d.hasMore = false; d.mode = 'catalog'; d.loaded = true; d.notice = ''; d.favEmpty = true;
      } else if (useCatalog) {
        const page = append ? (d.page + 1) : 1;
        const effSource = state.favOnly ? 'all' : (d.source || 'all');
        const p = new URLSearchParams({ q, category: d.category, sort: d.sort, page: String(page), pageSize: String(d.pageSize), source: effSource });
        if (state.favOnly) p.set('ids', (state.communitySummary.favorites || []).join(','));
        const r = await api('/api/catalog?' + p.toString());
        d.items = append ? d.items.concat(r.items || []) : (r.items || []);
        d.page = r.page || page; d.total = r.total || 0; d.totalAll = r.totalAll || r.total || 0;
        d.hasMore = !!r.hasMore; d.fetchedAt = r.fetchedAt || ''; d.errors = r.errors || []; d.notice = r.notice || '';
        d.liveCounts = r.liveCounts || null; d.liveErrors = r.liveErrors || [];
        d.mode = 'catalog'; d.loaded = true; d.query = q;
      } else {
        const p = new URLSearchParams({ q: d.q, source: d.source, category: d.category, sort: d.sort });
        const r = await api('/api/discover?' + p.toString());
        d.items = r.items || []; d.total = r.total || 0; d.hasMore = false; d.errors = r.errors || [];
        d.mode = 'search'; d.loaded = true; d.query = r.query || '';
      }
      if (!append && d.items.length) {
        if (!d.items.some(c => c.id === state.selectedId)) {
          state.selectedId = '';
          if (!app.classList.contains('narrow')) selectCard(d.items[0], true);
        }
      }
    } catch (e) {
      if (append) { d.errors = [e.message || String(e)]; }
      else { d.items = []; d.errors = [e.message || String(e)]; d.loaded = true; d.hasMore = false; }
    }
    d.loading = false; d.loadingMore = false; renderHome();
  }
  async function selectCard(card, silent = false) {
    if (!card) return;
    state.selectedId = card.id; state.preview = null; state.previewError = ''; state.previewLoading = true; state.quickMsg = '';
    state.communityDraft = ''; state.communityNick = '';
    if (app.classList.contains('narrow')) $('#previewPanel').classList.add('open');
    renderHome();
    const seq = ++state.previewSeq;
    if (card.source === 'libertycity') {
      // Catalog entries already carry title/summary/cover/stats; preview instantly, download opens in the built-in browser.
      state.preview = {
        ...card, source: 'libertycity', sourceLabel: card.sourceLabel || 'LibertyCity',
        summary: card.summary || '', rawDescription: card.summary || '',
        htmlUrl: card.url, homeUrl: card.url, directDownload: false, browserOnly: true,
        features: [], usage: [], requirements: [], gallery: card.coverFull ? [card.coverFull, card.cover].filter(Boolean) : (card.cover ? [card.cover] : []),
        updatedAt: card.datePublished || card.updatedAt || '', owner: card.author || '', cta: '在内置浏览器中打开并下载'
      };
      state.previewLoading = false; renderPreview();
      if (!silent && app.classList.contains('narrow')) { const p = $('#previewPanel'); if (p) p.scrollIntoView({ behavior: state.noMotion ? 'auto' : 'smooth', block: 'start' }); }
      return;
    }
    if (card.source === 'github') {
      try {
        const r = await api('/api/discover/preview?source=github&repo=' + encodeURIComponent(card.repo || ''));
        if (seq !== state.previewSeq) return;
        state.preview = r.preview;
      } catch (e) { if (seq !== state.previewSeq) return; state.previewError = e.message || String(e); }
    } else {
      try {
        const r = await api('/api/discover/preview?source=web&url=' + encodeURIComponent(card.url || ''));
        if (seq !== state.previewSeq) return;
        state.preview = r.preview;
      } catch (e) { if (seq !== state.previewSeq) return; state.previewError = e.message || String(e); }
    }
    state.previewLoading = false; renderPreview();
    if (!silent && app.classList.contains('narrow')) { const p = $('#previewPanel'); if (p) p.scrollIntoView({ behavior: state.noMotion ? 'auto' : 'smooth', block: 'start' }); }
  }
  function reqChips(reqs) {
    if (!reqs || !reqs.length) return '';
    return `<div class="req-grid">${reqs.map(r => r.ok
      ? `<span class="req-pill" title="${esc(r.detail || '')}">${ic('check')}${esc(r.short || r.name || '')}${r.version ? ' ' + esc(r.version) : ''}</span>`
      : `<button class="req-pill miss req-fix" data-action="prereq-fix" data-id="${esc(r.id || '')}" title="${esc((r.fix && r.fix.hint) || r.detail || '点击一键补齐')}">${ic('alert')}${esc(r.short || r.name || '')} · 缺失 <em>${esc((r.fix && r.fix.label) || '一键补齐')}</em></button>`).join('')}</div>`;
  }
  function renderPreview() {
    const box = $('#previewBody'); if (!box) return;
    const card = state.discover.items.find(x => x.id === state.selectedId);
    if (state.previewLoading) {
      box.innerHTML = `<div class="preview-cover skel" style="border-radius:15px"></div><div class="preview-content"><div class="skel skel-line" style="margin:0 0 10px;width:70%;height:20px"></div><div class="skel skel-line" style="margin:0 0 8px"></div><div class="skel skel-line" style="margin:0 0 8px;width:90%"></div><div class="skel skel-line" style="margin:0 0 0;width:55%"></div></div>`;
      return;
    }
    if (state.previewError) {
      box.innerHTML = `<div class="preview-empty"><div class="pe-ic">${ic('alert')}</div><h3>预览加载失败</h3><p>${esc(state.previewError)}</p><div class="pv-actions"><button class="btn btn-ghost btn-block" data-action="retry-preview">${ic('refresh')}<span>重试</span></button>${card && card.url ? `<button class="btn btn-ghost btn-block" data-action="open-builtin" data-id="${esc(card.id || '')}" data-url="${esc(card.url)}" data-title="${esc(card.title || 'GTA6 Mod')}">${ic('download')}<span>在内置浏览器中打开</span></button>` : ''}</div></div>`;
      return;
    }
    if (!state.preview) {
      box.innerHTML = `<div class="preview-empty"><div class="pe-ic">${ic('spark')}</div><h3>选择一张卡片看预览</h3><p>这里会显示 Mod 的功能总结、前置检查、建议安装目录，以及 GitHub 成品包 / 网页直链的一键下载入口。</p></div>`;
      return;
    }
    const p = state.preview;
    const url = safeUrl(p.htmlUrl || p.homeUrl || p.url);
    const cover = previewCoverUrl(p);
    const coverHtml = `<div class="preview-cover ${cover ? 'has-img' : 'fallback'} ${coverTone(p)}">${coverArt({ ...p, cover })}</div>`;
    const features = (p.features || []).filter(Boolean).slice(0, 4);
    const usage = (p.usage || []).filter(Boolean).slice(0, 4);
    const reqs = p.requirements || [];
    let releaseHtml = '';
    if (p.source === 'github') {
      if (p.release && p.release.assets && p.release.assets.length) {
        releaseHtml = `<div class="pv-hint">${ic('download')}<div>成品包：<b style="color:var(--text)">${esc(p.downloadAsset ? p.downloadAsset.name : p.release.bestAssetName || '')}</b>${p.downloadAsset ? ` · ${fmtSize(p.downloadAsset.size)}` : ''}${p.release.downloadCount ? ` · 累计下载 ${fmtNum(p.release.downloadCount)}` : ''}</div></div>`;
      } else if (p.releaseFound === false || p.releaseError || p.release === null) {
        releaseHtml = `<div class="alert-box">${ic('alert')}<div>这个仓库没有 Release 成品包（只有源码）。VI MOD 不会把源码当 Mod 安装，你可以打开原帖查看手动安装方式。</div></div>`;
      }
    }
    let primary = '';
    if (p.source === 'github' && p.directDownload) {
      primary = `<button class="btn btn-primary btn-lg btn-block" data-action="quick-install" ${state.quickBusy ? 'disabled' : ''}>${state.quickBusy ? '<span class="spinner"></span>' : ic('download')}<span>${state.quickBusy ? '正在下载并处理…' : '一键下载并启用'}</span></button>`;
    } else if (p.source === 'web' && p.directDownload) {
      primary = `<button class="btn btn-primary btn-lg btn-block" data-action="quick-install" ${state.quickBusy ? 'disabled' : ''}>${state.quickBusy ? '<span class="spinner"></span>' : ic('download')}<span>${state.quickBusy ? '正在下载并处理…' : '一键下载并启用'}</span></button>`;
    } else {
      primary = `<button class="btn btn-primary btn-lg btn-block" data-action="open-builtin" data-id="${esc(p.id || '')}" data-url="${esc(url || p.url || '')}" data-title="${esc(p.title || 'GTA6 Mod')}">${ic('download')}<span>在内置浏览器中打开并下载</span></button>`;
    }
    box.innerHTML = `<div class="preview-body-inner">
      ${coverHtml}
      <div class="preview-content">
        <div class="preview-title">${esc(p.title || '未命名 Mod')}</div>
        <div class="preview-meta">
          <span class="badge accent">${esc(p.sourceLabel || '来源')}</span>
          ${p.category ? `<span class="badge">${esc(p.category)}</span>` : ''}
          ${p.source === 'github' ? `<span class="badge gold">★ ${fmtNum(p.stars)}</span>` : ''}
          ${p.source === 'libertycity' ? `<span class="badge">${ic('download')} ${fmtNum(p.downloads || 0)}</span>` : ''}
          ${p.source === 'libertycity' && p.size ? `<span class="badge">${esc(p.size)}</span>` : ''}
          ${p.license ? `<span class="badge">${esc(p.license)}</span>` : ''}
          ${p.updatedAt ? `<span class="badge">${p.source === 'libertycity' ? '发布 ' : '更新 '}${esc(fmtDate(p.updatedAt))}</span>` : ''}
        </div>
        <div class="preview-summary" data-mod-desc>${esc(p.summary || p.rawDescription || '这个来源没有提供摘要，打开原帖查看详情。')}</div>
        ${p.source === 'libertycity' ? `<div class="pv-hint">${ic('download')}<div><b style="color:var(--text)">下载方式：</b>点下方按钮会在 VI MOD 内置浏览器里打开 LibertyCity 原帖，在页面内点击下载按钮即可完成下载，不会跳到外部浏览器。</div></div>` : ''}
        ${p.targetHint ? `<div class="pv-hint">${ic('folder')}<div><b style="color:var(--text)">安装位置预判：</b>${esc(p.targetHint)}</div></div>` : ''}
        ${features.length ? `<div class="pv-section"><h4>${ic('spark')}功能要点</h4><ul class="pv-list">${features.map(f => `<li data-mod-desc>${esc(f)}</li>`).join('')}</ul></div>` : ''}
        ${usage.length ? `<div class="pv-section"><h4>${ic('gamepad')}用法 / 按键</h4><ol class="pv-list ol">${usage.map(u => `<li data-mod-desc>${esc(u)}</li>`).join('')}</ol></div>` : ''}
        ${reqs.length ? `<div class="pv-section"><h4>${ic('shield')}前置检查</h4>${reqChips(reqs)}</div>` : ''}
        ${releaseHtml}
        <div class="pv-actions">
          ${primary}
          <div class="pv-actions-row">
            <button class="btn btn-ghost" data-action="ask-ai-preview">${ic('spark')}<span>问 AI</span></button>
            ${p.source === 'web' && !p.directDownload ? `<button class="btn btn-ghost" data-action="retry-preview">${ic('refresh')}<span>重新找直链</span></button>` : ''}
            ${p.source === 'github' && !p.directDownload && url ? `<button class="btn btn-ghost" data-action="open-builtin" data-id="${esc(p.id || '')}" data-url="${esc(url)}" data-title="${esc(p.title || 'GitHub 仓库')}">${ic('download')}<span>内置浏览器打开仓库</span></button>` : ''}
          </div>
          ${url ? `<div style="text-align:center;margin-top:9px"><button class="link-btn" data-action="open-builtin" data-id="${esc(p.id || '')}" data-url="${esc(url)}" data-title="${esc(p.title || 'GTA6 Mod')}">${ic('external')} 内置浏览器打开来源：${esc(p.sourceHost || '打开页面')}</button></div>` : ''}
          ${state.quickMsg ? `<div class="pv-msg ${state.quickMsgErr ? 'err' : ''}">${esc(state.quickMsg)}</div>` : ''}
          <div class="pv-msg">${p.source === 'github' ? 'GitHub 成品包会下载到本机暂存区，自动识别安装目录并校验前置；带安装器 exe 的包只做识别，不会运行。' : (p.source === 'libertycity' ? '在站内原帖页面点击下载即可；下载完成后回到 VI MOD 把文件拖进窗口，自动识别安装位置并校验前置。' : '网页来源仅自动识别页面中的直链；不会绕过登录、付费或验证码。')}</div>
        </div>
        ${p.id ? communityHtml(p) : ''}
      </div>
    </div>`;
    if (p.id) {
      if (!state.community[p.id] && !state.communityLoading[p.id]) ensureCommunity(p.id);
    }
  }
  async function quickInstall() {
    const p = state.preview; if (!p || state.quickBusy) return;
    const payload = p.source === 'github'
      ? { source: 'github', repo: p.repo, assetName: p.downloadAsset ? p.downloadAsset.name : '' }
      : { source: 'web', downloadUrl: p.downloadUrl, homeUrl: p.homeUrl || p.url, url: p.url, title: p.title, summary: p.summary, sourceLabel: p.sourceLabel };
    if (!payload.repo && !payload.downloadUrl) { toast('没有可用的下载直链', 'warn'); return; }
    const missing = (p.missing || []).filter(m => !m.ok);
    if (missing.length) {
      const ok = await confirmDialog({
        title: '缺少前置插件',
        bodyHtml: `<p class="modal-summary">这个 Mod 需要的前置还没准备好：</p><div class="req-grid">${missing.map(m => `<span class="req-pill miss">${ic('alert')}${esc(m.short || m.name)} · 缺失</span>`).join('')}</div><div class="alert-box" style="margin-top:12px">${ic('alert')}<div>仍要继续下载吗？缺少前置时 Mod 可能无法加载。安装前建议先到「前置环境」页确认。</div></div>`,
        confirmText: '仍然下载', cancelText: '先不装',
      });
      if (!ok) return;
    }
    if (p.source === 'web' && !/^https?:\/\//i.test(p.downloadUrl || '')) { toast('直链不合法，已取消', 'err'); return; }
    state.quickBusy = true; state.quickMsg = ''; state.quickMsgErr = false; renderPreview();
    busy(true, '正在下载、识别并准备安装…');
    try {
      const r = await api('/api/discover/quick-install', { method: 'POST', body: payload });
      if (r.installed) {
        state.quickMsg = '已下载、安装并启用：' + ((r.record && r.record.name) || p.title);
        toast('已安装并启用：' + ((r.record && r.record.name) || p.title));
        await Promise.allSettled([loadLibrary(), loadHistory(), loadBootstrap()]);
        if (state.runtime) updateChrome();
      } else if (r.inspection) {
        state.quickMsg = r.message || '已下载，安装前需要你确认安装位置。'; state.quickMsgErr = false;
        openInspectModal(r.inspection);
      } else {
        state.quickMsg = r.message || '需要确认'; state.quickMsgErr = true;
      }
    } catch (e) {
      const msg = e.message || String(e); state.quickMsg = msg; state.quickMsgErr = true;
      toast(msg, 'err', 6500);
    }
    state.quickBusy = false; busy(false); renderPreview();
  }

  /* ---------- Local import / inspection ---------- */
  async function pickNative(kind) {
    try {
      const r = await api('/api/pick', { method: 'POST', body: { kind } });
      if (r.paths && r.paths.length) await inspectLocalPaths(r.paths, {}, { auto: true });
    } catch (e) { toast(e.message || '无法打开选择器', 'err'); if (kind !== 'folder') $('#fallbackFilePicker').click(); }
  }
  async function inspectLocalPaths(paths, extra = {}, opts = {}) {
    if (!paths || !paths.length) return;
    busy(true, '正在分析 Mod 包结构、前置与安装位置…');
    let insp;
    try {
      const r = await api('/api/inspect', { method: 'POST', body: { paths, ...extra } });
      busy(false); insp = r.inspection; openInspectModal(insp);
    } catch (e) {
      busy(false);
      const code = e.data && e.data.code;
      if (code === 'ARCHIVE_PASSWORD_REQUIRED' || code === 'ARCHIVE_PASSWORD_WRONG') {
        const pw = await askPassword(e.message || '这个压缩包已加密，请输入解压密码。', code === 'ARCHIVE_PASSWORD_WRONG' ? '上一次输入的密码不正确，请重新输入。' : '密码只在本次识别中使用，不会保存。');
        if (pw !== null) return inspectLocalPaths(paths, { ...extra, password: pw }, opts);
        toast('已取消解压加密压缩包', 'warn', 2600); return;
      }
      if (code === 'SPLIT_RAR_UNSUPPORTED' || code === 'EXTRACTOR_MISSING') toast(e.message || '解压失败', 'err', 7000);
      else toast('识别失败：' + (e.message || e), 'err', 6000);
      return;
    }
    // Dragged-in / imported ready mods: auto-identify, auto-install and enable.
    // Anything blocked, missing a prerequisite, or overwriting existing files stays for confirmation.
    if (opts.auto && insp.status === 'ready' && insp.canInstall && (insp.plan || []).length) {
      const missing = (insp.requirements || []).filter(r => !r.ok);
      if (missing.length) return;
      if (insp.overwriteCount > 0) { toast('发现 ' + insp.overwriteCount + ' 个已有文件会被覆盖，请查看清单并确认', 'warn', 5200); return; }
      state.inspectBusy = true; renderInspectModal();
      busy(true, '已自动识别安装位置，正在自动安装并启用…');
      try {
        const res = await api('/api/install', { method: 'POST', body: { inspectionId: insp.id, confirmOverwrite: false } });
        busy(false); state.inspectBusy = false; closeModal('inspectModal'); state.inspection = null;
        const name = (res.record && res.record.name) || insp.title || insp.name || 'Mod';
        toast('已自动识别并安装启用：' + name);
        await Promise.allSettled([loadLibrary(), loadHistory(), loadBootstrap()]);
        updateChrome();
        const recId = res.record && res.record.id;
        if (recId) { openDetail(recId); openModal('detailModal'); } else setView('my');
      } catch (e) {
        busy(false); state.inspectBusy = false;
        const d = e.data || {};
        if (d.code === 'OVERWRITE_CONFIRM_REQUIRED') {
          const fresh = d.inspection || insp;
          state.inspection = fresh; renderInspectModal();
          busy(false);
          return confirmOverwriteInstall(d.overwrites || [], fresh);
        }
        renderInspectModal();
        toast('自动安装失败：' + (e.message || e), 'err', 6500);
      }
    }
  }
  function overwriteRowsHtml(overwrites) {
    return (overwrites || []).map(o => {
      const owner = o.ownerName ? `由 ${esc(o.ownerName)} 写入` : '非 VI MOD 管理的现有文件';
      const existInfo = [owner, fmtSize(o.existingSize), o.existingMtime ? fmtTime(o.existingMtime) : ''].filter(Boolean).join(' · ');
      return `<div class="ow-row"><div class="ow-main"><span class="ow-path">${esc(o.destRel)}</span><span class="ow-meta">${esc(existInfo)}</span></div><span class="ow-arrow">→</span><span class="ow-new">${fmtSize(o.incomingSize)}</span></div>`;
    }).join('');
  }
  async function confirmOverwriteInstall(overwrites, insp) {
    const n = (overwrites || []).length;
    const ok = await confirmDialog({
      title: `确认覆盖 ${n} 个已有文件？`,
      bodyHtml: `<p class="modal-summary">安装 <b>${esc((insp && (insp.title || insp.name)) || '这个 Mod')}</b> 前，发现以下目标文件已经存在。继续安装会先备份原文件再覆盖；取消不会改动任何文件。</p><div class="ow-table">${overwriteRowsHtml(overwrites)}</div><div class="alert-box">${ic('alert')}<div>覆盖后可在「我的 Mod」卸载并还原；如果是其他 Mod 的文件，可能会让那个 Mod 失效。</div></div>`,
      confirmText: '备份并覆盖安装', cancelText: '取消，不改动文件',
    });
    if (!ok) { toast('已取消安装，没有覆盖任何文件', 'ok', 2400); return; }
    return doInstall(true);
  }
  async function uploadFiles(fileList) {
    const files = Array.from(fileList || []); if (!files.length) return;
    const paths = [];
    try {
      for (let i = 0; i < files.length; i++) {
        busy(true, `正在上传 ${i + 1}/${files.length}：${files[i].name}`);
        const res = await fetch('/api/upload?name=' + encodeURIComponent(files[i].name), { method: 'POST', body: files[i], headers: { 'Content-Type': 'application/octet-stream', 'X-XI-Token': xiClassicToken() } });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || '上传失败');
        paths.push(data.path);
      }
    } catch (e) { busy(false); toast('上传失败：' + (e.message || e), 'err', 6000); return; }
    busy(false);
    await inspectLocalPaths(paths, {}, { auto: true });
  }
  function openInspectModal(insp) {
    state.inspection = insp; state.inspectBusy = false;
    renderInspectModal(); openModal('inspectModal');
  }
  function renderInspectModal() {
    const insp = state.inspection; if (!insp) return;
    const body = $('#inspectBody'), foot = $('#inspectFoot');
    $('#inspectTitle').textContent = insp.title || insp.name || '未命名 Mod';
    const statusBadge = insp.status === 'ready' ? `<span class="badge mint">${ic('check')}可安装</span>` : insp.status === 'blocked' ? `<span class="badge danger">${ic('alert')}已拦截</span>` : `<span class="badge gold">${ic('info')}需要确认</span>`;
    const srcUrl = safeUrl(insp.sourceUrl || '');
    let html = `<div class="modal-summary" data-mod-desc>${esc(insp.summary || '没有读取到说明文档；请确认文件名与来源。')}</div>
      <div class="modal-badges">${statusBadge}<span class="badge accent">${esc(insp.typeLabel || TYPE_LABEL[insp.type] || 'Mod')}</span>${insp.version ? `<span class="badge">${esc(insp.version)}</span>` : ''}${insp.author ? `<span class="badge">${esc(insp.author)}</span>` : ''}<span class="badge">${insp.fileCount || 0} 个文件 · ${fmtSize(insp.totalSize)}</span>${insp.confidence ? `<span class="badge">AI 置信 ${insp.confidence}%</span>` : ''}</div>`;
    if (insp.blockReason) html += `<div class="alert-box danger">${ic('alert')}<div>${esc(insp.blockReason)}</div></div>`;
    if (insp.overwriteCount > 0) html += `<div class="alert-box">${ic('alert')}<div>安装计划会覆盖 <b>${insp.overwriteCount}</b> 个已有文件：点击安装后会先弹出文件级覆盖清单，由你确认后才写入；取消不会改动任何文件。</div></div>`;
    if ((insp.features || []).length) html += `<div class="plan-section"><h4>${ic('spark')}功能要点</h4><ul class="pv-list">${insp.features.slice(0, 4).map(f => `<li data-mod-desc>${esc(f)}</li>`).join('')}</ul></div>`;
    if ((insp.usage || []).length) html += `<div class="plan-section"><h4>${ic('gamepad')}用法 / 按键</h4><ol class="usage-list">${insp.usage.slice(0, 5).map(u => `<li data-mod-desc>${esc(u)}</li>`).join('')}</ol></div>`;
    if ((insp.requirements || []).length) html += `<div class="plan-section"><h4>${ic('shield')}前置检查</h4>${reqChips(insp.requirements)}</div>`;
    html += `<div class="plan-section"><h4>${ic('folder')}安装计划（基于 VODKA 目录，绝不落到根目录）</h4>`;
    if ((insp.plan || []).length) {
      html += `<div class="plan-table">${insp.plan.map(p => `<div class="plan-row"><span class="plan-dest">${esc(p.destRel)}</span>${p.exists ? '<span class="plan-exists">将备份覆盖</span>' : ''}<span class="plan-size">${fmtSize(p.size)}</span></div>`).join('')}</div>`;
      html += `<div class="replan-row"><span>识别不对？改投到：</span><button class="btn btn-ghost btn-sm" data-action="replan" data-mode="plugins">plugins\\</button><button class="btn btn-ghost btn-sm" data-action="replan" data-mode="mods">mods\\</button><button class="btn btn-ghost btn-sm" data-action="replan" data-mode="auto">自动判断</button></div>`;
    } else html += `<div class="alert-box info">${ic('info')}<div>没有可直接安装的文件，VI MOD 不会把整个压缩包或安装器程序放进 VODKA / 游戏根目录。</div></div>`;
    html += `</div>`;
    if ((insp.reasoning || []).length) html += `<div class="plan-section"><h4>${ic('info')}识别依据</h4><ul class="pv-list">${insp.reasoning.slice(0, 5).map(r => `<li>${esc(r)}</li>`).join('')}</ul></div>`;
    if ((insp.warnings || []).length) html += `<div class="alert-box">${ic('alert')}<div>${insp.warnings.slice(0, 5).map(w => esc(w)).join('<br>')}</div></div>`;
    if (insp.planPaths && insp.planPaths.length) html += `<div class="pv-hint" style="margin-top:10px">${ic('folder')}<div>安装目标根：${esc([...new Set(insp.targetRoots || [])].join('、') || '—')}</div></div>`;
    if (srcUrl) html += `<div class="plan-section"><h4>${ic('external')}原帖 / 来源</h4><a class="source-link" href="${esc(srcUrl)}" target="_blank" rel="noreferrer">${esc(srcUrl)}</a></div>`;
    else if (insp.sourceName) html += `<div class="plan-section"><h4>${ic('external')}来源</h4><span class="muted" style="font-size:12px">${esc(insp.sourceName)}</span></div>`;
    body.innerHTML = html;
    const canInstall = insp.canInstall && insp.status === 'ready' && (insp.plan || []).length > 0;
    const missing = (insp.requirements || []).filter(r => !r.ok);
    let f = `<button class="btn btn-ghost" data-action="discard-inspection">${insp.plan && insp.plan.length ? '取消' : '关闭并清理'}</button>`;
    if (srcUrl && !canInstall) f += `<button class="btn btn-ghost" data-action="open-url" data-url="${esc(srcUrl)}">${ic('external')}<span>打开原帖</span></button>`;
    if (canInstall) f += `<button class="btn btn-primary" data-action="do-install" ${state.inspectBusy ? 'disabled' : ''}>${state.inspectBusy ? '<span class="spinner"></span>' : ic('download')}<span>${state.inspectBusy ? '正在安装…' : (missing.length ? '仍要安装并启用' : '安装并启用')}</span></button>`;
    else if ((insp.plan || []).length) f += `<span class="badge gold" style="align-self:center">${esc(insp.blockReason || '当前不能自动安装')}</span>`;
    foot.innerHTML = f;
  }
  async function doInstall(confirmOverwrite = false) {
    const insp = state.inspection; if (!insp || state.inspectBusy) return;
    state.inspectBusy = true; renderInspectModal(); busy(true, '正在备份原有文件并安装…');
    try {
      const r = await api('/api/install', { method: 'POST', body: { inspectionId: insp.id, confirmOverwrite: !!confirmOverwrite } });
      busy(false); state.inspectBusy = false;
      closeModal('inspectModal'); state.inspection = null;
      toast('已安装并启用：' + ((r.record && r.record.name) || insp.title));
      await Promise.allSettled([loadLibrary(), loadHistory(), loadBootstrap()]);
      updateChrome();
    } catch (e) {
      busy(false); state.inspectBusy = false;
      const d = e.data || {};
      if (d.code === 'OVERWRITE_CONFIRM_REQUIRED') {
        const fresh = d.inspection || insp;
        state.inspection = fresh; renderInspectModal();
        return confirmOverwriteInstall(d.overwrites || [], fresh);
      }
      renderInspectModal();
      toast('安装失败：' + (e.message || e), 'err', 6500);
    }
  }
  async function replan(mode) {
    const insp = state.inspection; if (!insp) return;
    busy(true, '正在按新目录重新生成安装计划…');
    try {
      const r = await api(`/api/inspect/${encodeURIComponent(insp.id)}/replan`, { method: 'POST', body: { mode } });
      state.inspection = r.inspection; busy(false); renderInspectModal();
      toast(mode === 'auto' ? '已恢复自动判断' : '已改投到 ' + mode + '\\');
    } catch (e) { busy(false); toast('改投失败：' + (e.message || e), 'err'); }
  }
  async function discardInspection() {
    const insp = state.inspection; if (!insp) return;
    try { await api(`/api/inspect/${encodeURIComponent(insp.id)}/discard`, { method: 'POST', body: {} }); } catch {}
    state.inspection = null; closeModal('inspectModal');
  }

  /* ---------- Library ---------- */
  async function loadLibrary() {
    state.libraryLoading = true; if (state.view === 'my') renderMy();
    try { const r = await api('/api/library'); state.library = r; state.runtime = r.runtime || state.runtime; state.prereqs = Array.isArray(r.prereqs) ? r.prereqs : ((r.prereqs && r.prereqs.items) || state.prereqs); state.libraryError = ''; }
    catch (e) { state.libraryError = e.message || String(e); }
    state.libraryLoading = false; updateChrome(); if (state.view === 'my') renderMy(); renderHomeMetaOnly();
  }
  function renderHomeMetaOnly() { if (state.view === 'home') { /* keep grid untouched */ } }
  function computeConflicts(lib) {
    const fileMap = new Map();
    ((lib && lib.items) || []).forEach(x => {
      const files = Array.isArray(x.files) && x.files.length
        ? x.files
        : (x.paths || []).map((p, i) => ({ destRel: (x.destRels || [])[i] || p, destAbs: p }));
      for (const f of files) {
        const key = String(f.destAbs || f.destRel || '').toLowerCase().replace(/\\/g, '/').replace(/\/+$/, '');
        if (!key) continue;
        if (!fileMap.has(key)) fileMap.set(key, { path: key, destRel: f.destRel || key, entries: [] });
        fileMap.get(key).entries.push({ modId: x.id, name: x.name || x.id || 'Mod', enabled: !!x.enabled, managed: !!x.managed, size: f.size || 0, mtime: f.mtime || '' });
      }
    });
    return [...fileMap.values()].filter(g => new Set(g.entries.map(e => e.modId)).size > 1).map(g => ({
      path: g.path, destRel: g.destRel, entries: g.entries,
      names: [...new Set(g.entries.map(e => e.name))],
      active: g.entries.filter(e => e.enabled).length > 1,
    }));
  }
  function dependencyGraphHtml(lib) {
    const items = (lib && lib.items) || [];
    const preMap = new Map();
    let edgeCount = 0;
    for (const it of items) {
      const reqs = it.prereqs || it.requirements || [];
      for (const r of reqs) {
        const key = r.id || r.short || r.name || '';
        if (!key) continue;
        if (!preMap.has(key)) preMap.set(key, { id: key, label: r.short || r.name || key, ok: !!r.ok, mods: [] });
        const node = preMap.get(key);
        node.mods.push({ name: it.name || it.id, enabled: !!it.enabled });
        edgeCount++;
      }
    }
    if (!preMap.size) return `<div class="dep-card"><div class="dep-head"><b>${ic('layers')}依赖关系图</b><span>暂未发现 Mod ↔ 前置依赖</span></div></div>`;
    const missingNodes = [...preMap.values()].filter(n => !n.ok);
    const okNodes = [...preMap.values()].filter(n => n.ok).sort((a, b) => b.mods.length - a.mods.length);
    const nodeHtml = (n) => `<div class="dep-node ${n.ok ? '' : 'miss'}"><div class="dep-node-top"><span class="dep-req">${ic(n.ok ? 'check' : 'alert')}${esc(n.label)}</span><span class="badge ${n.ok ? 'mint' : 'danger'}">${n.ok ? '已就绪' : '缺失'}</span></div><div class="dep-mod-list">${n.mods.slice(0, 6).map(m => `<span class="dep-mod ${m.enabled ? '' : 'off'}">${esc(m.name)}</span>`).join('')}${n.mods.length > 6 ? `<span class="dep-more">+${n.mods.length - 6}</span>` : ''}</div></div>`;
    let h = `<div class="dep-card"><div class="dep-head"><b>${ic('layers')}依赖关系图</b><span>${edgeCount} 条 Mod → 前置依赖${missingNodes.length ? ` · <em class="dep-warn">${missingNodes.length} 个缺失前置正在阻塞 ${missingNodes.reduce((a, n) => a + n.mods.filter(m => m.enabled).length, 0)} 个已启用 Mod</em>` : ' · 全部前置已就绪'}</span></div>`;
    h += `<div class="dep-graph">${missingNodes.map(nodeHtml).join('')}${okNodes.slice(0, 8).map(nodeHtml).join('')}</div></div>`;
    return h;
  }
  function renderDependencyGraph(lib, conflicts) {
    const box = $('#dependencyGraph'); if (!box) return;
    let h = dependencyGraphHtml(lib);
    if (conflicts && conflicts.length) {
      const rows = conflicts.slice(0, 12).map(c => {
        const parties = c.entries.map(e => `${esc(e.name)}${e.enabled ? '' : '（已停用）'}`).join(' ↔ ');
        const sizes = c.entries.map(e => e.size ? fmtSize(e.size) : '').filter(Boolean).join(' / ');
        return `<div class="dep-conflict ${c.active ? 'hot' : ''}">${ic('alert')}<div><b>${parties}</b><span class="dep-file">${esc(c.destRel)}</span><span class="dep-meta">${sizes ? '文件大小 ' + esc(sizes) + ' · ' : ''}${c.active ? '多个启用项写入同一文件（高优先级冲突）' : '同一文件被多个 Mod 写入（当前仅一个启用）'}</span></div></div>`;
      }).join('');
      h += `<div class="dep-card"><div class="dep-head"><b>${ic('alert')}文件级冲突双方</b><span>共 ${conflicts.length} 组 · 按目标文件逐项比对</span></div>${rows}</div>`;
    }
    box.innerHTML = h;
  }
  function renderMy() {
    const body = $('#myStats');
    const grid = $('#libGrid'); const empty = $('#libEmpty');
    const lib = state.library;
    if (state.libraryLoading && !lib) {
      body.innerHTML = `<div class="stat-pill"><span class="skel" style="width:70px;height:22px"></span></div><div class="stat-pill"><span class="skel" style="width:70px;height:22px"></span></div>`;
      grid.innerHTML = Array.from({ length: 4 }).map((_, i) => `<div class="skeleton-card" style="--i:${i};padding:14px"><div class="skel skel-line" style="margin:0 0 10px;width:55%;height:16px"></div><div class="skel skel-line" style="margin:0 0 8px"></div><div class="skel skel-line" style="margin:0;width:70%"></div></div>`).join('');
      empty.classList.add('hidden'); return;
    }
    if (state.libraryError && !lib) {
      body.innerHTML = ''; grid.innerHTML = '';
      empty.classList.remove('hidden'); empty.innerHTML = `<div class="empty-ic">${ic('alert')}</div><h3>读取已装 Mod 失败</h3><p>${esc(state.libraryError)}</p><button class="btn btn-ghost" data-action="reload-library">${ic('refresh')}<span>重试</span></button>`; return;
    }
    if (!lib) return;
    const conflicts = computeConflicts(lib);
    const conflictBox = $('#myConflict');
    if (conflictBox) {
      conflictBox.innerHTML = conflicts.length ? `<div class="conflict-banner">${ic('alert')}<b>发现 ${conflicts.length} 组文件级冲突</b>：多个 Mod 写入同一个目标文件，启用时可能互相覆盖，请先确认加载顺序或只保留一个。<ul>${conflicts.slice(0, 4).map(c => `<li>${esc(c.names.join(' ↔ '))} · <code>${esc(c.destRel)}</code>${c.active ? ' <span class="ow-hot">两者均启用</span>' : ''}</li>`).join('')}</ul>${conflicts.length > 4 ? `<span>另有 ${conflicts.length - 4} 组冲突</span>` : ''}</div>` : '';
    }
    renderDependencyGraph(lib, conflicts);
    const c = lib.counts || { total: 0, enabled: 0, disabled: 0, attention: 0 };
    body.innerHTML = `
      <div class="stat-pill"><span class="stat-ic">${ic('grid')}</span><span><b>${c.total || 0}</b><br><span>已识别 Mod</span></span></div>
      <div class="stat-pill mint"><span class="stat-ic">${ic('check')}</span><span><b>${c.enabled || 0}</b><br><span>已启用</span></span></div>
      <div class="stat-pill gold"><span class="stat-ic">${ic('clock')}</span><span><b>${c.disabled || 0}</b><br><span>已停用</span></span></div>
      <div class="stat-pill accent"><span class="stat-ic">${ic('alert')}</span><span><b>${c.attention || 0}</b><br><span>需关注</span></span></div>`;
    const items = (lib.items || []).filter(x => {
      if (state.libFilter === 'enabled' && !x.enabled) return false;
      if (state.libFilter === 'disabled' && x.enabled) return false;
      if (state.libFilter === 'phone_kit_app' && x.type !== 'phone_kit_app') return false;
      if (state.libFilter === 'plugin' && !['vise_plugin', 'mixed_plugin', 'luau_script'].includes(x.type)) return false;
      if (state.libFilter === 'attention' && !((x.missing && x.missing.length) || (x.warnings && x.warnings.length))) return false;
      if (state.libSearch) { const q = state.libSearch.toLowerCase(); if (!((x.name || '') + ' ' + (x.summary || '') + ' ' + (x.author || '') + ' ' + (x.paths || []).join(' ')).toLowerCase().includes(q)) return false; }
      return true;
    });
    if (!items.length) {
      grid.innerHTML = ''; empty.classList.remove('hidden');
      empty.innerHTML = lib.items && lib.items.length ? `<div class="empty-ic">${ic('search')}</div><h3>没有符合条件的 Mod</h3><p>换个筛选条件或清空搜索框。</p>` : `<div class="empty-ic">${ic('layers')}</div><h3>还没有识别到已安装的 Mod</h3><p>从「Mod 主页」找 Mod，或者把本地压缩包拖进窗口；VI MOD 会先识别安装位置和前置，再由你确认安装。</p><div class="chips"><button class="chip" data-action="goto-home">去 Mod 主页</button><button class="chip" data-action="pick-files">导入本地文件</button></div>`;
      return;
    }
    empty.classList.add('hidden');
    grid.innerHTML = items.map((x, i) => {
      const letter = (x.name || 'M').trim().charAt(0).toUpperCase();
      const iconHtml = x.type === 'phone_kit_app' ? ic('gamepad') : ['vise_plugin', 'mixed_plugin'].includes(x.type) ? ic('spark') : x.type === 'rpf_override' ? ic('layers') : '<span>' + esc(letter) + '</span>';
      const pathShown = (x.paths || x.destRels || [])[0] || '';
      const miss = (x.missing || []).filter(m => !m.ok);
      return `<div class="lib-card ${x.enabled ? '' : 'disabled'}" style="--i:${i}">
        <div class="lib-top">
          <div class="lib-icon t-${esc(x.type || '')}">${iconHtml}</div>
          <div class="lib-head-main">
            <div class="lib-name-row"><span class="lib-name">${esc(x.name || '未命名 Mod')}</span>${x.version ? `<span class="lib-ver">${esc(x.version)}</span>` : ''}</div>
            <div class="lib-summary" data-mod-desc>${esc(x.summary || '暂无摘要；点「详情」查看文件与路径。')}</div>
          </div>
          <label class="switch-row" style="padding:2px" title="${x.enabled ? '点击停用' : '点击启用'}"><input type="checkbox" class="switch" data-toggle-id="${esc(x.id)}" ${x.enabled ? 'checked' : ''}><i></i></label>
        </div>
        <div class="lib-badges">
          <span class="badge accent">${esc(x.typeLabel || TYPE_LABEL[x.type] || 'Mod')}</span>
          <span class="badge ${x.managed ? 'mint' : ''}">${x.managed ? 'VI MOD 管理' : '扫描发现'}</span>
          ${x.enabled ? '' : '<span class="badge gold">已停用</span>'}
          ${miss.length ? `<span class="badge gold">${ic('alert')}缺 ${miss.map(m => esc(m.short || m.name)).join('、')}</span>` : ''}
          ${x.sourceUrl ? `<span class="badge blue">${ic('external')}有原帖</span>` : ''}
        </div>
        ${pathShown ? `<div class="lib-paths" title="${esc((x.paths || []).join('\n'))}">${esc(pathShown)}${(x.paths || []).length > 1 ? ` 等 ${x.paths.length} 个路径` : ''}</div>` : ''}
        <div class="lib-actions">
          <button class="btn btn-ghost btn-sm" data-action="detail-lib" data-id="${esc(x.id)}">${ic('info')}<span>详情</span></button>
          <button class="btn btn-ghost btn-sm" data-action="open-path" data-id="${esc(x.id)}">${ic('folder')}<span>目录</span></button>
          <span class="spacer"></span>
          ${x.managed ? `<button class="btn btn-danger btn-sm" data-action="uninstall-lib" data-id="${esc(x.id)}">${ic('trash')}<span>卸载</span></button>` : '<span class="badge" title="扫描发现的外部 Mod，只能启停与查看">只读识别</span>'}
        </div>
      </div>`;
    }).join('');
  }
  async function toggleLib(id, enabled, inputEl) {
    if (inputEl) inputEl.disabled = true;
    try {
      const r = await api('/api/toggle', { method: 'POST', body: { id, enabled } });
      toast((enabled ? '已启用：' : '已停用：') + ((r.record && r.record.name) || 'Mod'));
      await Promise.allSettled([loadLibrary(), loadHistory()]);
    } catch (e) { toast('操作失败：' + (e.message || e), 'err', 6000); if (inputEl) inputEl.checked = !enabled; }
    if (inputEl) inputEl.disabled = false;
  }
  async function uninstallLib(id) {
    const item = state.library && state.library.items.find(x => x.id === id); if (!item) return;
    const ok = await confirmDialog({ title: '卸载并还原？', bodyHtml: `<p class="modal-summary">将卸载 <b>${esc(item.name || '这个 Mod')}</b>，移除安装的文件，并按备份恢复安装前已有的同名文件（如果有）。</p><div class="alert-box">${ic('info')}<div>如果是多个 Mod 共用的 RPF 容器，还原可能影响同一容器里的其他改动；操作前请确认已关闭游戏。</div></div>`, confirmText: '卸载并还原', cancelText: '取消', danger: true });
    if (!ok) return;
    busy(true, '正在卸载并还原备份…');
    try {
      await api('/api/uninstall', { method: 'POST', body: { id } });
      busy(false); toast('已卸载并还原：' + (item.name || '')); closeModal('detailModal');
      await Promise.allSettled([loadLibrary(), loadHistory(), loadBootstrap()]); updateChrome();
    } catch (e) { busy(false); toast('卸载失败：' + (e.message || e), 'err', 6500); }
  }
  function openDetail(id) {
    const item = state.library && state.library.items.find(x => x.id === id); if (!item) return;
    $('#detailTitle').textContent = item.name || 'Mod 详情';
    const pre = item.prereqs || item.requirements || [];
    let html = `<div class="modal-summary" data-mod-desc>${esc(item.summary || '暂无摘要。')}</div>
      <div class="modal-badges"><span class="badge accent">${esc(item.typeLabel || TYPE_LABEL[item.type] || 'Mod')}</span>${item.version ? `<span class="badge">${esc(item.version)}</span>` : ''}${item.author ? `<span class="badge">${esc(item.author)}</span>` : ''}<span class="badge ${item.enabled ? 'mint' : 'gold'}">${item.enabled ? '已启用' : '已停用'}</span><span class="badge">${item.managed ? 'VI MOD 管理' : '扫描发现'}</span></div>`;
    if ((item.features || []).length) html += `<div class="plan-section"><h4>${ic('spark')}功能要点</h4><ul class="pv-list">${item.features.slice(0, 4).map(f => `<li data-mod-desc>${esc(f)}</li>`).join('')}</ul></div>`;
    if ((item.usage || []).length) html += `<div class="plan-section"><h4>${ic('gamepad')}用法 / 按键</h4><ol class="usage-list">${item.usage.slice(0, 5).map(u => `<li data-mod-desc>${esc(u)}</li>`).join('')}</ol></div>`;
    if (pre.length) html += `<div class="plan-section"><h4>${ic('shield')}前置</h4>${reqChips(pre)}</div>`;
    if ((item.paths || []).length) html += `<div class="plan-section"><h4>${ic('folder')}安装路径</h4><div class="plan-table">${item.paths.map(p => `<div class="plan-row"><span class="plan-dest">${esc(p)}</span></div>`).join('')}</div></div>`;
    if ((item.warnings || []).length) html += `<div class="alert-box">${ic('alert')}<div>${item.warnings.slice(0, 4).map(w => esc(w)).join('<br>')}</div></div>`;
    html += `<dl class="detail-kv" style="margin-top:12px">${item.installedAt ? `<dt>安装时间</dt><dd>${esc(fmtTime(item.installedAt))}</dd>` : ''}${item.sourceName ? `<dt>来源</dt><dd>${esc(item.sourceName)}</dd>` : ''}${item.sourceUrl ? `<dt>原帖</dt><dd><a class="source-link" href="${esc(safeUrl(item.sourceUrl) || '#')}" target="_blank" rel="noreferrer">${esc(item.sourceUrl)}</a></dd>` : ''}</dl>`;
    $('#detailBody').innerHTML = html;
    let foot = `<button class="btn btn-ghost" data-action="open-path" data-id="${esc(item.id)}">${ic('folder')}<span>打开目录</span></button><button class="btn btn-primary" data-close-modal="detailModal">关闭</button>`;
    $('#detailFoot').innerHTML = foot;
    openModal('detailModal');
  }

  /* ---------- Launchers ---------- */
  async function loadLaunchers(force = false) {
    if (state.launchersLoading) return;
    state.launchersLoading = true; state.launchersError = '';
    const btn = $('#refreshLaunchersBtn');
    if (btn) { btn.disabled = true; const sp = btn.querySelector('span'); if (sp) sp.textContent = force ? '正在联网刷新榜单…' : '正在检测…'; }
    if (state.view === 'launchers') renderLaunchers();
    try {
      state.launchers = await api('/api/launchers' + (force ? '?refresh=1' : ''));
      state.launchersAt = Date.now();
    } catch (e) { state.launchersError = e.message || String(e); }
    state.launchersLoading = false;
    if (btn) { btn.disabled = false; const sp = btn.querySelector('span'); if (sp) sp.textContent = '联网刷新榜单'; }
    if (state.view === 'launchers') renderLaunchers();
    if (force && state.launchers && state.launchers.community && state.launchers.community.live) {
      const L = state.launchers.community.live;
      if (L.ok) toast(L.cached ? '榜单刷新失败，已显示上次缓存' : `榜单已联网刷新（${L.reportDate}）`, L.cached ? 'warn' : 'ok', 2200);
      else toast('榜单联网刷新失败，已回退离线快照：' + (L.error || ''), 'err', 4200);
    }
  }
  const RUNNER_FILTERS = [
    { id: 'all', label: '全部' }, { id: 'windows', label: 'Windows' }, { id: 'linux', label: 'Linux' },
    { id: 'nvidia', label: 'NVIDIA' }, { id: 'amd', label: 'AMD' },
  ];
  function shortUrl(u) { try { const x = new URL(u); return (x.hostname.replace(/^www\./, '') + x.pathname).replace(/\/$/, ''); } catch { return String(u || ''); } }
  function extLink(url, label) {
    const safe = safeUrl(url); if (!safe) return '';
    return `<button class="ext-link" data-action="open-url" data-url="${esc(safe)}" title="${esc(safe)}">${ic('external')}<span class="ext-label">${esc(label || shortUrl(safe))}</span><em class="ext-url">${esc(shortUrl(safe))}</em></button>`;
  }
  function runnerMatch(r, f) {
    if (f === 'all') return true;
    const plat = (r.platforms || []).join(' ').toLowerCase();
    const gpu = (r.gpuTags || []).join(' ').toUpperCase();
    if (f === 'windows') return plat.includes('windows');
    if (f === 'linux') return plat.includes('linux');
    if (f === 'nvidia') return gpu.includes('NVIDIA') || gpu.includes('INTEL');
    if (f === 'amd') return gpu.includes('AMD');
    return true;
  }
  function renderLaunchers() {
    const box = $('#launcherBody'); if (!box) return;
    if (state.launchersLoading && !state.launchers) {
      box.innerHTML = `<div class="card launcher-hero"><div><div class="skel skel-line" style="margin:0 0 12px;width:45%;height:22px"></div><div class="skel skel-line" style="margin:0 0 8px;width:75%"></div><div class="skel skel-line" style="margin:0;width:60%"></div></div><div class="skel" style="height:150px;border-radius:16px"></div></div>`;
      return;
    }
    if (state.launchersError && !state.launchers) {
      box.innerHTML = `<div class="empty-state"><div class="empty-ic">${ic('alert')}</div><h3>启动器检测失败</h3><p>${esc(state.launchersError)}</p><button class="btn btn-ghost" id="retryLaunchersBtn">${ic('refresh')}<span>重试</span></button></div>`;
      const b = $('#retryLaunchersBtn'); if (b) b.addEventListener('click', () => loadLaunchers());
      return;
    }
    const r = state.launchers; if (!r) return;
    const cur = r.current;
    const com = r.community || {};
    const snap = com.snapshot || {};
    const live = com.live || {};
    const liveOk = live.ok !== false;
    const rankingAll = com.ranking || [];
    const fmtFps = (v) => v == null ? '—' : v + ' FPS';
    const fmtScore = (v) => v == null ? '—' : v;
    let html = '';

    /* 1) Community-wide header + quick picks */
    const liveBadge = liveOk
      ? `<span class="badge accent">${ic('check')}${live.cached ? '主榜缓存' : '主榜联网实时'} ${esc(snap.primary ? snap.primary.date : '')}</span><span class="badge mint">${ic('refresh')}${live.stale ? '刷新失败·上次缓存' : '已联网'} · ${esc(live.fetchedAtText || '')}</span>`
      : `<span class="badge accent">离线快照 ${esc(snap.primary ? snap.primary.date : '')}</span><span class="badge" style="color:var(--danger)">${ic('alert')}联网抓取失败</span>`;
    const qpTop = rankingAll.slice(0, 2);
    const curPlat = (x) => (x.platforms || []).join(' ').toLowerCase();
    const winTop = rankingAll.find(x => curPlat(x).includes('windows'));
    const linuxTop = rankingAll.find(x => curPlat(x).includes('linux'));
    const qpCards = [];
    if (qpTop[0]) qpCards.push(`<div class="qp"><span class="qp-k">主榜第 1</span><b>${esc(qpTop[0].name)}</b><span>社区综合分 ${esc(fmtScore(qpTop[0].score))} · ${esc(fmtFps(qpTop[0].fps))}${qpTop[0].testers != null ? ' · ' + qpTop[0].testers + ' 人样本' : ''}</span></div>`);
    if (qpTop[1]) qpCards.push(`<div class="qp"><span class="qp-k">主榜第 2</span><b>${esc(qpTop[1].name)}</b><span>社区综合分 ${esc(fmtScore(qpTop[1].score))} · ${esc(fmtFps(qpTop[1].fps))}${qpTop[1].testers != null ? ' · ' + qpTop[1].testers + ' 人样本' : ''}</span></div>`);
    if (winTop && winTop.rank !== 1 && winTop.rank !== 2) qpCards.push(`<div class="qp"><span class="qp-k">Windows 最高</span><b>${esc(winTop.name)}</b><span>主榜第 ${winTop.rank} · ${esc(fmtScore(winTop.score))} 分 · ${esc(fmtFps(winTop.fps))}</span></div>`);
    if (linuxTop && (!qpTop[0] || linuxTop.id !== qpTop[0].id)) qpCards.push(`<div class="qp"><span class="qp-k">Linux 最高</span><b>${esc(linuxTop.name)}</b><span>主榜第 ${linuxTop.rank} · ${esc(fmtScore(linuxTop.score))} 分 · ${esc(fmtFps(linuxTop.fps))}</span></div>`);
    qpCards.push(`<div class="qp"><span class="qp-k">Mod 必配</span><b>VISE 0.9.10</b><span>加载器/脚本框架${cur && cur.viseVersion ? ' · 本机已装 ' + esc(cur.viseVersion) : ''}</span></div>`);
    html += `<div class="card community-hero">
      <div class="ch-main">
        <div class="eyebrow">${ic('trophy')} 社区全量榜单 · 实时联网抓取</div>
        <h3>GTA6 社区启动器排行榜</h3>
        <p>汇总 Vice Port Radar、gta6pclab、PortWatch 等公开社区测试与各项目发布页，覆盖 Windows / Linux / AMD / NVIDIA / 中文整合包 / 多内核管理启动器与 Mod 加载器。本机检测只作为“当前使用”状态，不计入社区排名。</p>
        <div class="snapshot-row">
          ${liveBadge}
          <span class="badge">交叉参考 ${esc(snap.secondary ? snap.secondary.date : '')}</span>
          <span class="badge">共 ${rankingAll.length} 款实时入榜 · ${(com.extras || []).length} 款/整合补充 · ${(com.trainers || []).length} 款 GitHub / 开源修改器</span>
        </div>
        ${!liveOk || live.error ? `<div class="disclaimer" style="margin-top:10px">${ic('alert')}<span>${liveOk && live.stale ? '本次联网刷新失败，已显示上次缓存（' + esc(live.fetchedAtText || '') + '）：' : '联网抓取失败，已回退内置离线快照：'}${esc(live.error || '未知原因')}。点击右上角「联网刷新榜单」可重试。</span></div>` : ''}
      </div>
      <div class="quick-picks">${qpCards.slice(0, 4).join('')}</div>
    </div>`;

    /* 2) Local current status (not counted in community rank) */
    if (cur) {
      const caps = cur.capabilities || {};
      const capList = [['vise', 'VISE'], ['vicehook', 'ViceHook / ASI'], ['phone_kit', 'phone-kit'], ['vicerpf', 'vicerpf'], ['luau', 'Luau'], ['kaw', 'KAW 工具']];
      const okHealth = cur.health.filter(h => h.ok).length;
      html += `<div class="card local-strip">
        <div class="local-main">
          <div class="lh-kicker"><span class="badge accent">${ic('check')}本机当前 · 不计入社区排名</span><span class="badge">${esc(cur.adapter === 'vodka' ? 'VODKA 适配器' : cur.adapter === 'vise-standalone' ? 'VISE 独立适配器' : '通用目录适配器')}</span>${(cur.running || []).length ? '<span class="badge gold">游戏运行中</span>' : '<span class="badge mint">游戏未运行</span>'}<span class="badge">体检 ${okHealth}/${cur.health.length}</span></div>
          <div class="lh-title">${esc(cur.displayVersion || cur.label || '启动器')}</div>
          <div class="lh-path">${esc(cur.path || '')}</div>
          <div class="lh-chips">${capList.map(([k, n]) => `<span class="req-pill ${caps[k] ? '' : 'miss'}" style="background:${caps[k] ? 'var(--mint-soft)' : 'var(--card2)'};color:${caps[k] ? 'var(--mint)' : 'var(--faint)'}">${ic(caps[k] ? 'check' : 'x')}${esc(n)}</span>`).join('')}</div>
        </div>
        <div class="local-side">
          <div class="lh-counts">
            <div class="lh-count"><b>${cur.counts.apps || 0}</b><span>手机 App</span></div>
            <div class="lh-count"><b>${cur.counts.plugins || 0}</b><span>插件</span></div>
            <div class="lh-count"><b>${cur.counts.mods || 0}</b><span>顶层 Mod</span></div>
            <div class="lh-count"><b>${cur.counts.rpf || 0}</b><span>RPF</span></div>
            ${cur.targetBuild ? `<div class="lh-count"><b>${esc(cur.targetBuild)}</b><span>目标版本</span></div>` : ''}
          </div>
          <div class="local-note">${ic('shield')}<span>VODKA 0.9.2 已是社区最终版；当前 0.8.1 + VISE 0.9.9 是稳定组合，社区榜仅作参考。</span></div>
          <details class="local-details"><summary>查看本机体检详情</summary><div class="health-list">${cur.health.map(h => `<div class="health-item"><span class="health-dot ${h.ok ? '' : 'bad'}">${ic(h.ok ? 'check' : 'alert')}</span><span class="health-label">${esc(h.label)}</span><span class="health-detail" title="${esc(h.detail || '')}">${esc(h.detail || '')}</span></div>`).join('')}</div></details>
        </div>
      </div>`;
    } else if (r.ranking && r.ranking.some(p => p.status === 'invalid')) {
      html += `<div class="alert-box danger" style="margin-bottom:14px">${ic('alert')}<div>当前设置的 loaderDir 不是有效的启动器目录。请到 <button class="link-btn" data-action="goto-settings">设置</button> 里改成正确的 VODKA 目录（例如 <code>E:\\vodka</code>），或点击「重新检测」。</div></div>`;
    }

    /* 3) Community ranking */
    const active = state.launcherFilter || 'all';
    const filters = RUNNER_FILTERS.map(f => f.id === 'all' ? { ...f, label: `全部 ${rankingAll.length} 款` } : f);
    const ranked = rankingAll.filter(x => runnerMatch(x, active));
    html += `<div class="rank-head"><h3>社区启动器排行</h3><span>${liveOk ? (live.cached ? '缓存' : '联网实时') + ' · ' : ''}${esc(snap.primary ? snap.primary.name + ' · ' + snap.primary.date : '公开社区榜单')} · 满分 100</span></div>`;
    html += `<div class="chips runner-filters" id="launcherFilters">${filters.map(f => `<button class="chip ${active === f.id ? 'active' : ''}" data-runner-filter="${f.id}">${esc(f.label)}</button>`).join('')}</div>`;
    if (!ranked.length) html += `<div class="empty-state"><div class="empty-ic">${ic('trophy')}</div><h3>这个筛选下没有启动器</h3><p>点“${esc(filters[0].label)}”查看完整榜单。</p></div>`;
    html += `<div class="runner-list">`;
    ranked.forEach((x, i) => {
      const metrics = [
        ['平均帧率', fmtFps(x.fps)], ['画面保真', x.fidelity != null ? `${x.fidelity}%` : '—'], ['崩溃率', x.crashes != null ? `${x.crashes}/h` : '—'],
        ['测试样本', x.testers != null ? `${x.testers} 人` : '—'], ['光线追踪', x.rt || '—'], ['显存 / 内存', x.vramRam || '—'],
      ];
      const tags = [...(x.platforms || []), ...(x.gpuTags || [])];
      html += `<div class="runner-card ${x.rank <= 3 ? 'podium' : ''}" style="--i:${i}">
        <div class="runner-top">
          <div class="rank-no">${x.rank}</div>
          <div class="runner-head">
            <div class="rank-top"><span class="rank-title">${esc(x.name)}</span>${x.badge ? `<span class="badge accent">${esc(x.badge)}</span>` : ''}<span class="badge">${esc(x.status || '')}</span><span class="badge">${esc(x.version || '')}</span></div>
            <div class="runner-tagline">${esc(x.tagline || '')}${x.delta ? ` <span class="runner-delta">${esc(x.delta)}</span>` : ''}</div>
            <div class="runner-tags">${tags.map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
          </div>
          <div class="rank-score"><b>${x.score}</b><span>社区综合分</span></div>
        </div>
        <div class="runner-metrics">${metrics.map(([k, v]) => `<div class="rm"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
        <p class="runner-summary" data-mod-desc>${esc(x.summary || '')}</p>
        <details class="runner-more"><summary>${ic('info')}<span>功能亮点与注意事项</span></summary>
          <div class="runner-cols">
            <div><h5>亮点</h5><ul>${(x.features || []).map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
            <div><h5>注意</h5><ul class="caveat">${(x.caveats || []).map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
          </div>
        </details>
        <div class="runner-links">${(x.links || []).map(l => extLink(l.url, l.label)).join('')}</div>
      </div>`;
    });
    html += `</div>`;
    if ((com.offBoard || []).length) {
      html += `<div class="disclaimer" style="margin-top:10px">${ic('info')}<span>本期主榜未出现（保留本地资料）：${esc(com.offBoard.join('、'))}；可能已跌出前 10 或停止更新，以点开榜单源页为准。</span></div>`;
    }

    /* 4) GitHub / open-source trainers & mod menus */
    const trainers = com.trainers || [];
    if (trainers.length) {
      html += `<div class="rank-head"><h3>GitHub / 开源 GTA6 修改器与 Mod 菜单</h3><span>离线故事模式 · 多数依赖 ViceHook / VISE / ASI 加载器 · 附官方或社区发布页链接</span></div><div class="trainer-grid">`;
      trainers.forEach((t, i) => {
        html += `<div class="trainer-card ${t.featured ? 'featured' : ''}" style="--i:${i}">
          <div class="trainer-head">
            <div class="trainer-title"><b>${esc(t.name)}</b><span class="badge accent">${esc(t.kind || '')}</span></div>
            <div class="trainer-meta"><span>${ic('spark')}${esc(t.author || '')}</span><span>${ic('clock')}${esc(t.version || '')}</span></div>
          </div>
          <p class="trainer-summary" data-mod-desc>${esc(t.summary || '')}</p>
          <ul class="trainer-features">${(t.features || []).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
          <div class="trainer-req">${ic('monitor')}<span>${esc(t.requires || '')}</span></div>
          ${t.note ? `<div class="trainer-note">${ic('alert')}<span>${esc(t.note)}</span></div>` : ''}
          <div class="runner-links">${(t.links || []).map(l => extLink(l.url, l.label)).join('')}</div>
        </div>`;
      });
      html += `</div>`;
      if (com.trainerHub && com.trainerHub.url) {
        html += `<div class="card trainer-hub">${ic('layers')}<div><b>更多社区修改器</b><p>${esc(com.trainerHub.note || '')}</p>${extLink(com.trainerHub.url, com.trainerHub.label || '打开修改器分类页')}</div></div>`;
      }
    }

    /* 5) Mod loaders & managers */
    if ((com.modTools || []).length) {
      html += `<div class="rank-head"><h3>Mod 加载器与管理器生态</h3><span>不是启动器，但决定 Mod 怎么加载、怎么装</span></div><div class="tool-grid">`;
      (com.modTools || []).forEach((t, i) => {
        html += `<div class="tool-card" style="--i:${i}">
          <div class="tool-head"><b>${esc(t.name)}</b><span class="badge">${esc(t.role || '')}</span><span class="badge mint">${esc(t.version || '')}</span></div>
          <p>${esc(t.summary || '')}</p>
          <ul>${(t.features || []).map(f => `<li>${esc(f)}</li>`).join('')}</ul>
          <div class="runner-links">${(t.links || []).map(l => extLink(l.url, l.label)).join('')}</div>
        </div>`;
      });
      html += `</div>`;
    }

    /* 6) Other runners, multi-kernel launchers and Chinese all-in-one packages */
    if ((com.extras || []).length) {
      html += `<div class="rank-head"><h3>其余被追踪 / 衍生 / 多内核 / 中文整合</h3><span>未进入 12 项主榜，或属于管理多个内核的工具</span></div><div class="extra-grid">`;
      (com.extras || []).forEach((e, i) => {
        html += `<div class="extra-card" style="--i:${i}">
          <div class="extra-head"><b>${esc(e.name)}</b><span class="badge">${esc(e.kind || '')}</span></div>
          <p>${esc(e.note || '')}</p>
          <div class="runner-links">${extLink(e.link, e.linkLabel)}</div>
        </div>`;
      });
      html += `</div>`;
    }

    /* 7) Local adapters + sources + disclaimer */
    html += `<div class="rank-head"><h3>VI MOD 已适配的本机启动器类型</h3><span>识别后自动适配目录结构</span></div><div class="adapters-grid">${(r.adapters || []).map(a => `<div class="adapter-card"><div class="adapter-head">${ic(a.id === 'vodka' ? 'monitor' : a.id === 'vise-standalone' ? 'shield' : 'layers')}<b>${esc(a.name)}</b></div><p>${esc(a.detail)}</p></div>`).join('')}</div>`;
    html += `<div class="card source-card">
      <div class="rank-head" style="margin-bottom:8px"><h3>数据来源与更新说明</h3><span>点击链接打开原始页面</span></div>
      <div class="source-links">${(com.sources || []).map(s => extLink(s.url, s.label)).join('')}</div>
      <div class="disclaimer">${ic('info')}<span>${esc(com.note || '')} 不同榜单口径与日期不同（主榜 ${esc(live.reportDate || (snap.primary && snap.primary.date) || '—')}，交叉参考 ${esc((snap.secondary && snap.secondary.date) || '—')}），名次与分数会随社区测试每日变化；部分项目链接可能因 DMCA 变动，请以项目官方/SHA-256 校验为准。切换启动器前请先备份整个 VODKA 目录；VI MOD 不会自动下载或替换任何启动器文件。</span></div>
    </div>`;
    box.innerHTML = html;
  }

  /* ---------- Prereqs ---------- */
  async function loadPrereqs() {
    if (state.prereqsLoading) return;
    state.prereqsLoading = true;
    try { const r = await api('/api/prereqs'); state.prereqs = r.items; state.runtime = r.runtime; updateChrome(); }
    catch (e) { toast('前置检测失败：' + (e.message || e), 'err'); }
    state.prereqsLoading = false; if (state.view === 'prereqs') renderPrereqs();
  }
  function renderPrereqs() {
    const box = $('#prereqBody'); if (!box) return;
    const items = state.prereqs || []; const rt = state.runtime || {};
    const missing = items.filter(x => !x.ok);
    const busyRun = rt.busy || (rt.running && rt.running.length);
    let html = `<div class="card pre-summary">
      <div class="pre-summary-main"><div class="pre-summary-icon ${missing.length || busyRun ? 'warn' : ''}">${ic(missing.length || busyRun ? 'alert' : 'shield')}</div><div><div class="pre-summary-title">${missing.length ? `还有 ${missing.length} 项前置需要处理` : '前置环境完整，可以安装 Mod'}</div><div class="pre-summary-sub">${busyRun ? '检测到游戏 / VODKA 正在运行：安装与停用会被暂时阻止，关闭后再操作。' : '安装器只往 VODKA 的 plugins / scripts / mods 目录写入，并保护 VISE 核心文件。'}</div></div></div>
      <div class="pre-summary-info"><span class="badge">${esc((rt.loaderDir || '未设置 loaderDir'))}</span>${rt.vodkaVersion ? `<span class="badge accent">VODKA ${esc(rt.vodkaVersion)}</span>` : ''}${rt.viseVersion ? `<span class="badge mint">VISE ${esc(rt.viseVersion)}</span>` : ''}${rt.vicehookVersion ? `<span class="badge blue">ViceHook ${esc(rt.vicehookVersion)}</span>` : ''}${rt.gameExists ? '<span class="badge mint">游戏目录正常</span>' : '<span class="badge danger">游戏目录缺失</span>'}</div>
    </div>`;
    if (!items.length) html += `<div class="empty-state"><div class="spinner" style="margin:0 auto 10px"></div><p>正在检测前置环境…</p></div>`;
    else html += `<div class="pre-grid">${items.map((x, i) => `<div class="pre-card ${x.ok ? '' : 'miss'}" style="--i:${i}"><div class="pre-ic">${ic(x.ok ? 'check' : 'alert')}</div><div class="pre-main"><div class="pre-name">${esc(x.name || x.id)}${x.version ? `<span class="badge ${x.ok ? 'mint' : 'gold'}">${esc(x.version)}</span>` : ''}${x.ok ? '' : '<span class="badge gold">缺失 / 未就绪</span>'}</div><div class="pre-detail">${esc(x.detail || '')}</div>${x.path ? `<div class="pre-path">${esc(x.path)}</div>` : ''}${!x.ok && x.fix ? `<div class="pre-actions"><button class="btn ${x.fix.type === 'auto' ? 'btn-primary' : 'btn-ghost'} btn-sm" data-action="prereq-fix" data-id="${esc(x.id)}">${ic(x.fix.type === 'auto' ? 'download' : x.fix.type === 'settings' ? 'settings' : 'external')}<span>${esc(x.fix.label || '一键补齐')}</span></button><span class="pre-fix-hint">${esc(x.fix.hint || '')}</span></div>` : ''}</div></div>`).join('')}</div>`;
    html += `<div class="core-note">${ic('shield')}<div><b style="color:var(--text)">保护规则：</b>VISE 核心（vise_core.dll / vise-*.asi / phone-kit.asi / vicerpf_mods.dll / ViseLoader.dll 等）受保护，不会被 Mod 覆盖；检测到与加载器核心同名的文件时会拦截并说明原因。缺失前置时，ViceHook 可一键从官方 Release 自动安装（自动备份）；VISE / VODKA 等核心会一键打开官方下载页，内置浏览器下载完成后会自动识别并提示安装。</div></div>`;
    box.innerHTML = html;
  }

  async function refreshInspection() {
    const insp = state.inspection; if (!insp || !insp.id) return;
    try { const r = await api('/api/inspect/' + encodeURIComponent(insp.id)); state.inspection = r.inspection; renderInspectModal(); } catch {}
  }
  async function prereqFix(id) {
    if (!id) return;
    let item = (state.prereqs || []).find(x => x.id === id);
    if (!item && state.inspection) item = (state.inspection.requirements || []).find(x => x.id === id);
    if (!item) item = (state.inspection && (state.inspection.missing || []).find(x => x.id === id)) || null;
    const fix = (item && item.fix) || null;
    if (!fix) { toast('这个前置没有可用的一键处理方式，请打开原帖手动安装', 'warn', 3200); return; }
    if (fix.type === 'settings') {
      setView('settings');
      setTimeout(() => { const el = $('#setGameDir'); if (el) { el.focus(); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }, 180);
      toast(fix.hint || '请在设置中填写游戏目录', 'ok', 3200); return;
    }
    if (fix.type === 'auto') {
      busy(true, '正在一键安装 ' + (item.short || item.name || id) + '…');
      try {
        const r = await api('/api/prereqs/fix', { method: 'POST', body: { id } });
        busy(false);
        if (r.passive) {
          if (r.url) { openBuiltin(r.url, r.label || '前置下载页'); window.__prereqWatch = true; startDownloadWatch(); }
          toast(r.message || '已打开下载页', 'ok', 4200);
        } else {
          toast(r.message || (item.short || id) + ' 安装完成', 'ok', 4500);
          await Promise.allSettled([loadPrereqs(), loadBootstrap(), loadHistory(), loadLibrary()]);
          await refreshInspection();
        }
      } catch (e) {
        busy(false);
        toast('一键安装失败：' + (e.message || e), 'err', 6500);
        if (fix.url) { openBuiltin(fix.url, fix.label || '前置下载页'); window.__prereqWatch = true; startDownloadWatch(); }
      }
      return;
    }
    if (fix.type === 'open-url' && fix.url) {
      window.__prereqWatch = true;
      openBuiltin(fix.url, fix.label || '前置下载页');
      if (!window.__xmodWatchTimer) { const old = state.watchDownloads; state.watchDownloads = true; startDownloadWatch(); state.watchDownloads = old; }
      toast('已打开前置下载页；下载完成后会自动识别并提示安装', 'ok', 4600);
      return;
    }
    toast(fix.hint || '请按提示处理', 'warn', 3000);
  }

  /* ---------- History ---------- */
  async function loadHistory() {
    if (state.historyLoading) return;
    state.historyLoading = true;
    try { const r = await api('/api/history'); state.history = r.history || []; }
    catch (e) { if (!state.history) state.history = []; toast('读取安装记录失败：' + (e.message || e), 'err'); }
    state.historyLoading = false; if (state.view === 'history') renderHistory();
  }
  function renderHistory() {
    const box = $('#historyBody'); if (!box) return;
    if (state.historyLoading && !state.history) { box.innerHTML = `<div class="empty-state"><div class="spinner" style="margin:0 auto 10px"></div><p>正在读取安装记录…</p></div>`; return; }
    const list = state.history || [];
    if (!list.length) {
      box.innerHTML = `<div class="empty-state"><div class="empty-ic">${ic('clock')}</div><h3>还没有操作记录</h3><p>安装、启用、停用或卸载 Mod 后，会在这里留下带时间的记录。</p></div>`; return;
    }
    const labels = { install: '安装', enable: '启用', disable: '停用', uninstall: '卸载', quick_install: '下载安装', replan: '改投目录' };
    box.innerHTML = `<div class="timeline">${list.map((h, i) => `<div class="tl-item" style="--i:${i}"><span class="tl-dot ${esc(h.action || '')}"></span><div class="tl-card"><div class="tl-top"><div class="tl-title">${esc(h.name || 'Mod')}<span class="badge ${h.action === 'install' || h.action === 'enable' ? 'mint' : h.action === 'uninstall' ? 'danger' : 'gold'}">${esc(labels[h.action] || h.action || '操作')}</span></div><span class="tl-time">${esc(fmtTime(h.time))}</span></div><div class="tl-detail">${esc(h.detail || '')}</div></div></div>`).join('')}</div>`;
  }

  /* ---------- AI ---------- */
  function renderAI() {
    const box = $('#aiMessages'); if (!box) return;
    box.innerHTML = state.aiMessages.map(m => `<div class="ai-msg ${m.role === 'user' ? 'user' : 'ai'}">${m.role === 'ai' && m.text === '__typing__' ? '<span class="ai-typing"><i></i><i></i><i></i></span>' : esc(m.text || '')}</div>`).join('');
    box.scrollTop = box.scrollHeight;
  }
  async function sendAI(text) {
    const q = String(text || '').trim(); if (!q || state.aiBusy) return;
    state.aiMessages.push({ role: 'user', text: q }); state.aiMessages.push({ role: 'ai', text: '__typing__' });
    state.aiBusy = true; renderAI(); $('#aiInput').value = '';
    try {
      const r = await api('/api/ai/ask', { method: 'POST', body: { question: q, preview: state.preview || null } });
      state.aiMessages.pop(); state.aiMessages.push({ role: 'ai', text: r.answer || '我没有找到答案。' });
    } catch (e) { state.aiMessages.pop(); state.aiMessages.push({ role: 'ai', text: 'AI 请求失败：' + (e.message || e) }); }
    state.aiBusy = false; renderAI();
  }

  /* ---------- Language / snapshots / diagnostics ---------- */
  function renderLangSettings() {
    const X = window.XI18N; if (!X) return;
    $$('#langPills [data-lang-pick]').forEach(b => b.classList.toggle('active', b.dataset.langPick === X.pref));
    const autoSpan = $('#langPills [data-lang-pick="auto"] span'); if (autoSpan) autoSpan.textContent = X.t('跟随系统');
    const sys = $('#langSysLabel'); if (sys) sys.textContent = X.sysLabels[X.systemLang] || X.systemLang;
    const st = $('#langStatus'); if (st) st.textContent = X.t('自动翻译已开启');
  }
  const SNAP_KEY = 'xmod_snapshots_v1';
  function loadSnapshots() { try { const a = JSON.parse(localStorage.getItem(SNAP_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } }
  function saveSnapshots(arr) { try { localStorage.setItem(SNAP_KEY, JSON.stringify((arr || []).slice(0, 12))); } catch {} queueUiPrefsSave(); }
  function renderSnapshots() {
    const box = $('#snapList'); if (!box) return;
    const snaps = loadSnapshots();
    if (!snaps.length) { box.innerHTML = `<div class="snap-empty">${esc(tr('还没有快照；点击「保存当前配置快照」记录当前所有已识别 Mod 的启停状态。'))}</div>`; return; }
    box.innerHTML = snaps.map(s => {
      const states = s.states || {}; const total = Object.keys(states).length; const on = Object.values(states).filter(Boolean).length;
      const scanned = s.meta ? Object.values(s.meta).filter(m => m && !m.managed).length : 0;
      return `<div class="snap-item"><div class="snap-item-main"><b>${esc(s.name)}</b><span>${esc(fmtTime(s.at))} · ${total} 个 Mod${scanned ? `（含 ${scanned} 个扫描发现）` : ''} · ${on} 个启用</span></div><button class="btn btn-ghost btn-sm" data-action="snap-restore" data-id="${esc(s.id)}">${ic('refresh')}<span>${esc(tr('还原'))}</span></button><button class="btn btn-danger btn-sm" data-action="snap-delete" data-id="${esc(s.id)}">${ic('trash')}<span>${esc(tr('删除'))}</span></button></div>`;
    }).join('');
  }
  function captureSnapshot() {
    const lib = state.library;
    if (!lib || !lib.items) { toast(tr('Mod 列表尚未加载，请稍后重试'), 'warn'); return; }
    const states = {}; const meta = {};
    lib.items.forEach(x => { states[x.id] = !!x.enabled; meta[x.id] = { name: x.name, managed: !!x.managed, type: x.type || '' }; });
    if (!Object.keys(states).length) { toast(tr('当前没有可写入快照的 Mod（受管或扫描发现）'), 'warn'); return; }
    const snaps = loadSnapshots(); const on = Object.values(states).filter(Boolean).length; const total = Object.keys(states).length;
    const name = `${tr('快照')} ${snaps.length + 1} · ${on} ${tr('启用')} / ${total} ${tr('总计')}`;
    snaps.unshift({ id: 's' + Date.now(), name, at: new Date().toISOString(), states, meta });
    saveSnapshots(snaps); renderSnapshots(); toast(tr('已保存配置快照'), 'ok');
  }
  async function restoreSnapshot(id) {
    const s = loadSnapshots().find(x => x.id === id); if (!s) return;
    const lib = state.library;
    if (!lib || !lib.items) { toast(tr('Mod 列表尚未加载，请稍后重试'), 'warn'); return; }
    const changed = [];
    lib.items.forEach(x => {
      if (Object.prototype.hasOwnProperty.call(s.states || {}, x.id) && !!x.enabled !== !!s.states[x.id]) changed.push({ id: x.id, enabled: !!s.states[x.id], name: x.name, managed: !!x.managed });
    });
    if (!changed.length) { toast(tr('当前启停状态已经和该快照一致'), 'ok'); return; }
    const ok = await confirmDialog({
      title: tr('还原配置快照？'),
      bodyHtml: `<p class="modal-summary">${esc(tr('将切换'))} <b>${changed.length}</b> ${esc(tr('个 Mod 的启停状态：'))}</p><div class="req-grid">${changed.slice(0, 8).map(c => `<span class="req-pill ${c.enabled ? '' : 'miss'}">${esc(c.name || c.id)}${c.managed ? '' : ' · 扫描'} · ${esc(c.enabled ? tr('启用') : tr('停用'))}</span>`).join('')}${changed.length > 8 ? `<span class="req-pill">… +${changed.length - 8}</span>` : ''}</div>`,
      confirmText: tr('还原快照'), cancelText: tr('取消'),
    });
    if (!ok) return;
    busy(true, tr('正在还原配置快照…'));
    let okCount = 0; const errs = [];
    for (const c of changed) {
      try { await api('/api/toggle', { method: 'POST', body: { id: c.id, enabled: c.enabled } }); okCount++; }
      catch (e) { errs.push((c.name || c.id) + ': ' + (e.message || e)); }
    }
    busy(false); await Promise.allSettled([loadLibrary(), loadHistory()]);
    if (errs.length) toast(`${tr('已切换')} ${okCount}，${tr('失败')} ${errs.length}：${errs[0]}`, 'err', 6500);
    else toast(`${tr('配置快照已还原')}：${okCount}`, 'ok');
  }
  function buildDiagnostics() {
    const b = state.boot || {}; const rt = state.runtime || (b.runtime || {});
    const lib = state.library || {}; const counts = lib.counts || {};
    const pre = state.prereqs || b.prereqs || [];
    const missing = pre.filter(x => x && x.ok === false);
    const conflicts = computeConflicts(lib);
    const L = [];
    L.push('=== VI MOD Diagnostic Report ===');
    L.push('Generated: ' + new Date().toLocaleString());
    L.push('App version: ' + (b.appVersion || 'unknown') + ' · UI language: ' + ((window.XI18N && window.XI18N.lang) || 'zh-CN'));
    L.push('Author: XxxX · Thanks: NO cap · Feedback: 3284954548@qq.com · GitHub Issues');
    L.push('');
    L.push('[Environment]');
    L.push('Game folder: ' + ((b.config && b.config.gameDir) || '(unset)'));
    L.push('Loader folder: ' + ((b.config && b.config.loaderDir) || '(unset)'));
    L.push('VODKA shown version: ' + ((b.config && b.config.vodkaVersion) || '(blank)'));
    L.push('VODKA running: ' + (rt.vodkaRunning ? 'yes' : 'no') + ' · game running: ' + (rt.gameRunning ? 'yes' : 'no'));
    L.push('Runtime: VISE ' + (rt.viseVersion || '?') + ' · ViceHook ' + (rt.vicehookVersion || '?'));
    L.push('');
    L.push('[Mods]');
    L.push('Total: ' + (counts.total || 0) + ' · enabled: ' + (counts.enabled || 0) + ' · disabled: ' + (counts.disabled || 0) + ' · attention: ' + (counts.attention || 0));
    L.push('Managed file conflicts: ' + conflicts.length + (conflicts.length ? ' (' + conflicts.slice(0, 3).map(c => c.names.join(' / ') + ' -> ' + c.destRel).join('; ') + ')' : ''));
    L.push('');
    L.push('[Prerequisites]');
    pre.forEach(x => L.push((x.ok ? '[OK] ' : '[MISSING] ') + (x.name || x.id) + (x.version ? ' ' + x.version : '') + (x.detail ? ' — ' + x.detail : '')));
    if (!pre.length) L.push('(no prerequisite data loaded)');
    L.push('');
    L.push('[Catalog]');
    L.push('GTA6 catalog items: ' + (state.discover.totalAll || state.discover.total || 0) + ' · catalog updated: ' + (state.discover.fetchedAt || 'unknown'));
    L.push('Live sources: ' + JSON.stringify(state.discover.liveCounts || {}) + (state.discover.liveErrors && state.discover.liveErrors.length ? ' · errors: ' + state.discover.liveErrors.join('; ') : ''));
    L.push('Theme: ' + state.theme + ' · custom colors: ' + (state.customColors ? state.customColors.c1 + ' / ' + state.customColors.c2 : '(theme default)'));
    L.push('');
    L.push('[Recent history]');
    (state.history || []).slice(0, 6).forEach(h => L.push((h.at || h.time || '') + ' · ' + (h.kind || h.action || '') + ' · ' + (h.name || h.title || '')));
    if (!(state.history || []).length) L.push('(none loaded)');
    L.push('');
    L.push('[Browser]');
    L.push('navigator.language: ' + navigator.language + ' · watchDownloads: ' + (state.watchDownloads ? 'on' : 'off'));
    return L.join('\n');
  }
  function openDiagnostics() { const body = $('#diagBody'); if (body) body.textContent = buildDiagnostics(); const fr = $('#feedbackResult'); if (fr) fr.innerHTML = ''; openModal('diagModal'); }
  async function packageFeedback() {
    busy(true, '正在打包反馈日志 ZIP…');
    try {
      const r = await api('/api/feedback/package', { method: 'POST', body: { clientDiag: buildDiagnostics() } });
      busy(false);
      const url = r.downloadUrl || ('/api/feedback/download?name=' + encodeURIComponent(r.name || ''));
      const a = document.createElement('a'); a.href = url; a.download = r.name || 'feedback.zip'; document.body.appendChild(a); a.click(); a.remove();
      const box = $('#feedbackResult');
      if (box) box.innerHTML = `<div class="fb-ok">${ic('check')}<div><b>反馈日志包已生成并开始下载：${esc(r.name || '')}</b><span>${fmtSize(r.size || 0)} · 已自动脱敏（不包含 GitHub Token）· 可发送到 3284954548@qq.com 或作为附件提交到 GitHub Issues</span></div></div>`;
      toast('反馈日志包已生成并开始下载', 'ok', 3600);
    } catch (e) { busy(false); toast('打包反馈日志失败：' + (e.message || e), 'err', 6500); }
  }
  async function copyDiagnostics() {
    const text = $('#diagBody') ? $('#diagBody').textContent : '';
    try { await navigator.clipboard.writeText(text); toast(tr('诊断报告已复制'), 'ok'); }
    catch {
      try { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(tr('诊断报告已复制'), 'ok'); }
      catch { toast(tr('复制失败，请手动选择文本'), 'warn'); }
    }
  }

  /* ---------- Settings ---------- */
  function fillSettings() {
    const cfg = state.boot && state.boot.config;
    renderLangSettings(); renderSnapshots();
    const svEl = $('#setStartView'); if (svEl) svEl.value = state.startView;
    const dsEl = $('#setDefaultSort'); if (dsEl) dsEl.value = state.defaultSort;
    applyAppearance();
    const wd = $('#setWatchDownloads'); if (wd) wd.checked = !!state.watchDownloads;
    if (!cfg) return;
    const g = $('#setGameDir'), l = $('#setLoaderDir'), v = $('#setVodkaVersion'), t = $('#setGithubToken'), w = $('#setWebEnabled'), nm = $('#setNoMotion'), ct = $('#clearTokenBtn'), th = $('#tokenHint');
    if (g) g.value = cfg.gameDir || '';
    if (l) l.value = cfg.loaderDir || '';
    if (v) v.value = cfg.vodkaVersion || '';
    if (t) { t.value = ''; t.placeholder = cfg.hasGithubToken ? '已设置（留空保持不变）' : '未设置（可选）'; }
    if (th) th.textContent = cfg.hasGithubToken ? 'GitHub Token 已保存在本机 data\\config.json；留空不会覆盖。' : '可选：未认证 GitHub 搜索每小时限额较低；填写后能提高搜索和 Release 查询稳定性。';
    if (ct) ct.classList.toggle('hidden', !cfg.hasGithubToken);
    if (w) w.checked = cfg.webEnabled !== false;
    if (nm) nm.checked = !!state.noMotion;
    applyZoom();
  }
  async function saveSettings() {
    const body = { gameDir: $('#setGameDir').value.trim(), loaderDir: $('#setLoaderDir').value.trim(), vodkaVersion: $('#setVodkaVersion').value.trim(), webEnabled: $('#setWebEnabled').checked };
    const tok = $('#setGithubToken').value.trim(); if (tok) body.githubToken = tok;
    busy(true, '正在保存设置并重新检测…');
    try {
      await api('/api/config', { method: 'POST', body });
      busy(false); toast('设置已保存');
      await loadBootstrap(); await Promise.allSettled([loadLibrary(), loadLaunchers(), loadPrereqs()]);
      $('#setGithubToken').value = '';
    } catch (e) { busy(false); toast('保存失败：' + (e.message || e), 'err', 6000); }
  }
  async function clearToken() {
    busy(true, '正在清除 GitHub Token…');
    try { await api('/api/config', { method: 'POST', body: { clearGithubToken: true } }); busy(false); toast('已清除 GitHub Token'); await loadBootstrap(); }
    catch (e) { busy(false); toast('清除失败：' + (e.message || e), 'err'); }
  }

  /* ---------- Mod community: comments / likes / favorites ---------- */
  function getCommunityUserId() {
    let id = '';
    try { id = localStorage.getItem('xmod_user_id') || ''; } catch {}
    if (!/^[A-Za-z0-9_-]{6,80}$/.test(id)) {
      id = 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem('xmod_user_id', id); } catch {}
    }
    return id;
  }
  function communityStatsHtml(id) {
    const s = state.communitySummary || {}; const likes = s.likes || {}; const comments = s.comments || {};
    let h = '';
    if (likes[id]) h += `<span class="cstat" title="点赞">${ic('heart')}${fmtNum(likes[id])}</span>`;
    if (comments[id]) h += `<span class="cstat" title="评论">${ic('comment')}${fmtNum(comments[id])}</span>`;
    if ((s.favorites || []).includes(id)) h += `<span class="cstat fav" title="已收藏">${ic('bookmark')}</span>`;
    return h;
  }
  function updateCardStats() {
    $$('#homeGrid .mod-card').forEach(card => {
      const box = card.querySelector('.community-stats'); if (!box) return;
      box.innerHTML = communityStatsHtml(card.dataset.id);
    });
    const fc = $('#favCount'); if (fc) fc.textContent = String((state.communitySummary && state.communitySummary.favorites || []).length);
  }
  async function loadCommunitySummary(force = false) {
    if (!state.userId) state.userId = getCommunityUserId();
    if (state.communitySummary.loaded && !force) return;
    try {
      const r = await api('/api/community/summary?userId=' + encodeURIComponent(state.userId) + (force ? '&refresh=1' : ''));
      if (r && r.ok) {
        state.communitySummary = { likes: r.likes || {}, comments: r.comments || {}, favorites: r.favorites || [], loaded: true, online: !!r.online };
      }
    } catch (e) { state.communitySummary.loaded = true; }
    updateCardStats();
    if (state.preview && state.preview.id && state.community[state.preview.id]) {
      const cur = state.community[state.preview.id];
      const favs = state.communitySummary.favorites || [];
      cur.favorited = favs.includes(state.preview.id);
      const lk = (state.communitySummary.likes || {})[state.preview.id];
      if (typeof lk === 'number') cur.likes = lk;
      updateCommunityUI();
    }
  }
  function communityHtml(p) {
    const id = p.id || '';
    const c = state.community[id];
    if (!c) {
      return `<div class="mod-community" id="modCommunity"><div class="cm-loading"><span class="spinner"></span><span>正在加载本机评论…</span></div></div>`;
    }
    const comments = Array.isArray(c.comments) ? c.comments : [];
    const busy = (state.communityBusy[id] || 0) > 0;
    const list = comments.length ? comments.map(cm => {
      const mine = cm.userId === state.userId;
      return `<div class="cm-item ${mine ? 'mine' : ''}"><div class="cm-item-top"><b>${esc(cm.nickname || 'GTA6玩家')}</b>${mine ? '<span class="cm-mine">我</span>' : ''}<span>${esc(fmtTime(cm.at))}</span></div><div class="cm-text">${esc(cm.text || '')}</div></div>`;
    }).join('') : `<div class="cm-empty">还没有评论，来写第一条使用体验吧。</div>`;
    return `<div class="mod-community" id="modCommunity">
      <div class="cm-bar">
        <button class="cm-btn ${c.liked ? 'active' : ''}" data-action="community-like" title="点赞这个 Mod">${ic('heart')}<span>${esc(tr(c.liked ? '已点赞' : '点赞'))}</span><b>${c.likes || 0}</b></button>
        <button class="cm-btn ${c.favorited ? 'active' : ''}" data-action="community-favorite" title="收藏这个 Mod，之后可在「我的收藏」里找到">${ic('bookmark')}<span>${esc(tr(c.favorited ? '已收藏' : '收藏'))}</span></button>
        <span class="cm-spacer"></span>
        <button class="cm-btn ghost" data-action="community-refresh" title="刷新评论、点赞和收藏">${ic('refresh')}<span>${esc(tr('本机记录'))}</span></button>
      </div>
      <div class="cm-head"><h4>${ic('comment')}<span>${esc(tr('使用记录'))}</span><em>${c.commentsCount || comments.length || 0}</em></h4><span class="cm-sync">${esc(tr('仅保存在这台电脑上'))}</span></div>
      <div class="cm-form">
        <input id="communityNick" type="text" maxlength="24" placeholder="${esc(tr('昵称（可选）'))}" value="${esc(state.communityNick || '')}" autocomplete="off">
        <div class="cm-input-row"><textarea id="communityInput" maxlength="500" rows="2" placeholder="${esc(tr('写下你的使用体验、问题或建议…'))}">${esc(state.communityDraft || '')}</textarea><button class="btn btn-primary btn-sm" data-action="community-send" ${busy ? 'disabled' : ''}>${ic('send')}<span>${esc(tr('发表'))}</span></button></div>
      </div>
      <div class="cm-list">${list}</div>
      <div class="cm-note">${esc(tr('评论、点赞与收藏只保存在这台电脑上。'))}</div>
    </div>`;
  }
  function updateCommunityUI() {
    const host = $('#modCommunity'); const p = state.preview; if (!host || !p) return;
    const draft = $('#communityInput'); if (draft) state.communityDraft = draft.value;
    const nick = $('#communityNick'); if (nick) state.communityNick = nick.value;
    host.outerHTML = communityHtml(p);
  }
  async function ensureCommunity(modId, force = false) {
    if (!modId) return;
    if (!state.userId) state.userId = getCommunityUserId();
    if (state.communityLoading[modId]) return;
    if (state.community[modId] && !force) return;
    state.communityLoading[modId] = true;
    try {
      const r = await api('/api/community?modId=' + encodeURIComponent(modId) + '&userId=' + encodeURIComponent(state.userId) + (force ? '&refresh=1' : ''));
      if (r && r.ok) state.community[modId] = r;
    } catch (e) {
      if (!state.community[modId]) state.community[modId] = { ok: true, modId, likes: 0, liked: false, favorited: false, comments: [], commentsCount: 0, online: false, error: e.message || String(e) };
    }
    state.communityLoading[modId] = false;
    if (state.preview && state.preview.id === modId) updateCommunityUI();
  }
  async function communityToggle(kind) {
    const p = state.preview; if (!p || !p.id) return;
    const id = p.id; if (state.communityBusy[id]) return;
    const c = state.community[id]; if (!c) { ensureCommunity(id, true); return; }
    const on = kind === 'like' ? !c.liked : !c.favorited;
    const prevLiked = c.liked, prevLikes = c.likes || 0, prevFavorited = c.favorited;
    const favSnap = (state.communitySummary.favorites || []).slice();
    // Optimistic: the button reacts immediately; server/community sync runs behind.
    if (kind === 'like') { c.liked = on; c.likes = Math.max(0, prevLikes + (on ? 1 : -1)); }
    else {
      c.favorited = on;
      const set = new Set(state.communitySummary.favorites || []); if (on) set.add(id); else set.delete(id);
      state.communitySummary.favorites = [...set]; state.communitySummary.loaded = true;
      updateCardStats();
    }
    state.communityBusy[id] = (state.communityBusy[id] || 0) + 1; updateCommunityUI();
    let serverOk = false;
    try {
      const r = await api(kind === 'like' ? '/api/community/like' : '/api/community/favorite', { method: 'POST', body: { modId: id, userId: state.userId, on } });
      if (r && r.ok) {
        serverOk = true;
        const cur = state.community[id] || r;
        if (kind === 'like') { cur.likes = r.likes; cur.liked = r.liked; }
        else { cur.favorited = r.favorited; }
        cur.favoritesCount = r.favoritesCount; cur.online = r.online; cur.error = r.error || '';
        if (Array.isArray(r.comments)) { cur.comments = r.comments; cur.commentsCount = r.commentsCount; }
        state.community[id] = cur;
        if (r.queued) toast('已保存到本机', 'ok', 2200);
        loadCommunitySummary(true).catch(() => {});
        if (kind === 'favorite' && state.favOnly) loadDiscover();
      }
    } catch (e) { toast(e.message || String(e), 'err', 5000); }
    if (!serverOk) {
      const cur = state.community[id]; if (cur) {
        if (kind === 'like') { cur.liked = prevLiked; cur.likes = prevLikes; }
        else { cur.favorited = prevFavorited; state.communitySummary.favorites = favSnap; updateCardStats(); }
      }
    }
    state.communityBusy[id] = Math.max(0, (state.communityBusy[id] || 1) - 1);
    if (state.preview && state.preview.id === id) updateCommunityUI();
  }
  async function sendCommunityComment() {
    const p = state.preview; if (!p || !p.id) return;
    const id = p.id;
    const input = $('#communityInput'); const nick = $('#communityNick');
    const text = input ? input.value.trim() : '';
    if (nick) state.communityNick = nick.value.trim();
    if (!text) { toast('请先写评论内容', 'warn', 1800); if (input) input.focus(); return; }
    const c = state.community[id]; if (!c) { ensureCommunity(id, true); return; }
    const snapshot = JSON.parse(JSON.stringify(c));
    const tmpId = 'tmp_' + Date.now();
    const temp = { id: tmpId, modId: id, userId: state.userId, nickname: state.communityNick || 'GTA6玩家', text, at: Date.now() };
    c.comments = [temp].concat(Array.isArray(c.comments) ? c.comments : []); c.commentsCount = (c.commentsCount || 0) + 1;
    state.communityDraft = ''; state.communityBusy[id] = (state.communityBusy[id] || 0) + 1; updateCommunityUI();
    let serverOk = false;
    try {
      const r = await api('/api/community/comment', { method: 'POST', body: { modId: id, userId: state.userId, nickname: state.communityNick || '', text } });
      if (r && r.ok) {
        serverOk = true; state.community[id] = r; state.communityDraft = '';
        toast('评论已保存到本机', 'ok', 2400);
        loadCommunitySummary(true).catch(() => {});
      }
    } catch (e) { toast(e.message || String(e), 'err', 5000); }
    if (!serverOk) { state.community[id] = snapshot; state.communityDraft = text; }
    state.communityBusy[id] = Math.max(0, (state.communityBusy[id] || 1) - 1);
    if (state.preview && state.preview.id === id) updateCommunityUI();
  }

  /* ---------- Command palette (Ctrl / Cmd + K) ---------- */
  let paletteEntries = [], paletteActive = 0, paletteSeq = 0, paletteTimer = 0;
  function paletteCommands(q) {
    const ql = String(q || '').trim().toLowerCase();
    const navs = [
      ['home', 'home', 'Mod 主页'], ['my', 'grid', '我的 Mod'], ['launchers', 'trophy', '启动器'],
      ['prereqs', 'shield', '前置环境'], ['history', 'clock', '安装记录'], ['ai', 'spark', 'AI 助手'], ['settings', 'settings', '设置'],
    ];
    const cmds = [];
    navs.forEach(([view, icon, label]) => cmds.push({ group: tr('跳转到页面'), icon, label: tr(label), sub: '', run: () => setView(view) }));
    cmds.push({ group: tr('操作'), icon: 'palette', label: tr('切换配色主题'), sub: tr('主题'), run: () => { const i = THEMES.findIndex(x => x.id === state.theme); pickTheme(THEMES[(i + 1) % THEMES.length].id); toast(tr('主题') + '：' + tr(THEMES.find(x => x.id === state.theme).name), 'ok', 1600); } });
    cmds.push({ group: tr('操作'), icon: 'search', label: tr('打开语言设置'), sub: 'Language', run: () => { setView('settings'); setTimeout(() => { const el = $('#langPills'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 120); } });
    cmds.push({ group: tr('操作'), icon: 'layers', label: tr('保存配置快照'), sub: '', run: captureSnapshot });
    cmds.push({ group: tr('操作'), icon: 'shield', label: tr('生成诊断报告'), sub: '', run: openDiagnostics });
    cmds.push({ group: tr('操作'), icon: 'refresh', label: tr('重新检测'), sub: '', run: async () => { await Promise.allSettled([loadBootstrap(), loadPrereqs(), loadLaunchers(), loadLibrary()]); toast(tr('已重新检测环境')); } });
    cmds.push({ group: tr('操作'), icon: 'upload', label: tr('导入本地 Mod'), sub: '', run: () => pickNative('files') });
    return cmds.filter(c => !ql || (c.label + ' ' + c.sub).toLowerCase().includes(ql));
  }
  function renderPalette() {
    const list = $('#paletteList'); if (!list) return;
    if (!paletteEntries.length) { list.innerHTML = `<div class="palette-empty">${esc(tr('没有匹配的结果'))}</div>`; return; }
    let html = '', last = '';
    paletteEntries.forEach((e, i) => {
      if (e.group !== last) { html += `<div class="palette-group">${esc(e.group)}</div>`; last = e.group; }
      html += `<button class="palette-item ${i === paletteActive ? 'active' : ''}" data-palette-idx="${i}">${ic(e.icon || 'spark')}<b>${esc(e.label)}</b><small>${esc(e.sub || '')}</small></button>`;
    });
    list.innerHTML = html;
    const act = list.querySelector('.palette-item.active'); if (act) act.scrollIntoView({ block: 'nearest' });
  }
  async function searchPalette(q) {
    const seq = ++paletteSeq;
    paletteActive = 0;
    const cmds = paletteCommands(q);
    paletteEntries = cmds;
    renderPalette();
    const query = String(q || '').trim();
    if (query.length < 1) return;
    try {
      const r = await api('/api/catalog?q=' + encodeURIComponent(query) + '&pageSize=7&sort=hot');
      if (seq !== paletteSeq) return;
      const mods = (r.items || []).map(it => ({
        group: tr('搜索结果'), icon: 'download', label: it.title || tr('未命名 Mod'),
        sub: [it.author, it.category, it.sourceLabel || 'LibertyCity'].filter(Boolean).join(' · '),
        run: async () => {
          state.discover.q = it.title; state.discover.source = 'all'; state.discover.mode = 'catalog';
          const inp = $('#discoverInput'); if (inp) inp.value = it.title;
          setView('home'); await loadDiscover();
          const found = state.discover.items.find(x => x.id === it.id) || state.discover.items[0];
          if (found) selectCard(found);
        }
      }));
      paletteEntries = cmds.concat(mods);
      if (paletteActive >= paletteEntries.length) paletteActive = 0;
      renderPalette();
    } catch {}
  }
  function openPalette() {
    paletteEntries = []; paletteActive = 0;
    const inp = $('#paletteInput'); if (inp) inp.value = '';
    openModal('paletteModal');
    searchPalette('');
    setTimeout(() => { const i = $('#paletteInput'); if (i) i.focus(); }, 40);
  }
  function closePalette() { paletteSeq++; clearTimeout(paletteTimer); $('#paletteModal').classList.add('hidden'); }
  function executePalette(i) {
    const e = paletteEntries[i]; if (!e) return;
    closePalette();
    setTimeout(() => { try { Promise.resolve(e.run()).catch(err => toast(String((err && err.message) || err), 'err')); } catch (err) { toast(String((err && err.message) || err), 'err'); } }, 30);
  }

  /* ---------- Event bindings ---------- */
  function bind() {
    document.addEventListener('click', async (e) => {
      const nav = e.target.closest('[data-nav]'); if (nav) { setView(nav.dataset.nav); return; }
      const langPick = e.target.closest('#langPills [data-lang-pick]'); if (langPick) { const X = window.XI18N; if (X && langPick.dataset.langPick !== X.pref) { toast(X.t('正在切换语言…'), 'ok', 1000); X.setPref(langPick.dataset.langPick); } return; }
      const palItem = e.target.closest('[data-palette-idx]'); if (palItem) { executePalette(Number(palItem.dataset.paletteIdx)); return; }
      const themePick = e.target.closest('[data-theme-pick]'); if (themePick) { pickTheme(themePick.dataset.themePick); return; }
      const densityPick = e.target.closest('#densityPills [data-density]'); if (densityPick) { state.density = densityPick.dataset.density === 'compact' ? 'compact' : 'comfortable'; applyAppearance(); return; }
      if (e.target.closest('#resetAppearanceBtn')) { resetAppearanceSettings(); return; }
      const cwAdd = e.target.closest('#cwAddPreset'); if (cwAdd) { saveCurrentCwPreset(); return; }
      const cwCustom = e.target.closest('[data-cw-custom]'); if (cwCustom) { applyCustomCwPreset(Number(cwCustom.dataset.cwCustom)); return; }
      const cwPick = e.target.closest('[data-cw-preset]'); if (cwPick) { applyCwPreset(Number(cwPick.dataset.cwPreset)); return; }
      const pwBtn = e.target.closest('[data-password]'); if (pwBtn) { resolvePassword(pwBtn.dataset.password === 'ok'); return; }
      const closeBtn = e.target.closest('[data-close-modal]'); if (closeBtn) { closeModal(closeBtn.dataset.closeModal); return; }
      const confirmBtn = e.target.closest('[data-confirm]');
      if (confirmBtn) {
        const yes = confirmBtn.dataset.confirm === 'yes'; const resolver = state.confirmResolver; state.confirmResolver = null;
        $('#confirmModal').classList.add('hidden'); if (resolver) resolver(yes); return;
      }
      if (e.target.classList.contains('modal-backdrop')) {
        const id = e.target.id;
        if (id === 'inspectModal') { /* keep inspection record; simple close */ }
        closeModal(id); return;
      }
      const chip = e.target.closest('#categoryChips .chip');
      if (chip) { $$('#categoryChips .chip').forEach(c => c.classList.toggle('active', c === chip)); state.discover.category = chip.dataset.cat; loadDiscover(); return; }
      const favFilter = e.target.closest('#favFilterBtn');
      if (favFilter) { state.favOnly = !state.favOnly; favFilter.classList.toggle('active', state.favOnly); loadCommunitySummary(true).finally(() => loadDiscover()); return; }
      const srcBtn = e.target.closest('#sourceSeg button');
      if (srcBtn) { if (state.favOnly) { state.favOnly = false; const fb = $('#favFilterBtn'); if (fb) fb.classList.remove('active'); } $$('#sourceSeg button').forEach(c => c.classList.toggle('active', c === srcBtn)); state.discover.source = srcBtn.dataset.source; loadDiscover(); return; }
      const jumpSrc = e.target.closest('[data-source-jump]'); if (jumpSrc) { const b = document.querySelector(`#sourceSeg button[data-source="${jumpSrc.dataset.sourceJump}"]`); if (b) b.click(); return; }
      const libChip = e.target.closest('#libFilterChips .chip');
      if (libChip) { $$('#libFilterChips .chip').forEach(c => c.classList.toggle('active', c === libChip)); state.libFilter = libChip.dataset.filter; renderMy(); return; }
      const runnerChip = e.target.closest('#launcherFilters .chip');
      if (runnerChip) { state.launcherFilter = runnerChip.dataset.runnerFilter || 'all'; renderLaunchers(); return; }
      const aiChip = e.target.closest('#aiSuggest [data-ai]');
      if (aiChip) { sendAI(aiChip.dataset.ai); return; }
      const qs = e.target.closest('[data-quick-search]');
      if (qs) { const q = qs.dataset.quickSearch; $('#discoverInput').value = q; state.discover.q = q; loadDiscover(); return; }
      const actEl = e.target.closest('[data-action]');
      if (!actEl) return;
      const action = actEl.dataset.action;
      if (action === 'select-card') {
        if (action === 'select-card' && actEl.dataset.id === state.selectedId && app.classList.contains('narrow')) { $('#previewPanel').classList.add('open'); renderPreview(); }
        const card = state.discover.items.find(x => x.id === actEl.dataset.id); if (card) selectCard(card);
        return;
      }
      if (action === 'quick-install') { quickInstall(); return; }
      if (action === 'gh-quick-install') { quickInstallRepo(actEl.dataset.repo || '', actEl.dataset.asset || ''); return; }
      if (action === 'gh-open-page') { openGithubNative(actEl.dataset.repo || '', actEl.dataset.url || '', actEl.dataset.title || ''); return; }
      if (action === 'load-more') { loadDiscover(true); return; }
      if (action === 'community-like') { communityToggle('like'); return; }
      if (action === 'community-favorite') { communityToggle('favorite'); return; }
      if (action === 'community-refresh') { const p = state.preview; if (p && p.id) { ensureCommunity(p.id, true).then(() => loadCommunitySummary(true)); toast('正在刷新社区数据…', 'ok', 1200); } return; }
      if (action === 'community-send') { sendCommunityComment(); return; }
      if (action === 'clear-fav') { state.favOnly = false; const fb = $('#favFilterBtn'); if (fb) fb.classList.remove('active'); loadDiscover(); return; }
      if (action === 'open-builtin') { openBuiltin(actEl.dataset.url || '', actEl.dataset.title || '', actEl.dataset.id || ''); return; }
      if (action === 'browser-raw') { const u = safeUrl(actEl.dataset.url || ''); if (u) loadRawBrowser(u); return; }
      if (action === 'retry-preview') { const c = state.discover.items.find(x => x.id === state.selectedId); if (c) selectCard(c); return; }
      if (action === 'open-url') { const url = safeUrl(actEl.dataset.url || ''); if (!url) { toast('链接不合法', 'err'); return; } try { await api('/api/open-url', { method: 'POST', body: { url } }); } catch (err) { toast(err.message || '打开链接失败', 'err'); } return; }
      if (action === 'ask-ai-preview') { const p = state.preview; setView('ai'); if (p) { state.aiMessages.push({ role: 'user', text: `请介绍 ${p.title || '这个 Mod'} 的功能、用法、前置和安装位置` }); /* context sent via state.preview */ const q = state.aiMessages[state.aiMessages.length - 1]; state.aiMessages.pop(); sendAI(q.text); } return; }
      if (action === 'replan') { replan(actEl.dataset.mode); return; }
      if (action === 'do-install') { doInstall(); return; }
      if (action === 'prereq-fix') { prereqFix(actEl.dataset.id || ''); return; }
      if (action === 'discard-inspection') { discardInspection(); return; }
      if (action === 'detail-lib') { openDetail(actEl.dataset.id); return; }
      if (action === 'open-path') { try { await api('/api/open', { method: 'POST', body: { id: actEl.dataset.id } }); } catch (err) { toast(err.message || '打开目录失败', 'err'); } return; }
      if (action === 'uninstall-lib') { uninstallLib(actEl.dataset.id); return; }
      if (action === 'reload-library') { loadLibrary(); return; }
      if (action === 'goto-home') { setView('home'); return; }
      if (action === 'goto-settings') { setView('settings'); return; }
      if (action === 'goto-prereqs') { setView('prereqs'); return; }
      if (action === 'snap-restore') { restoreSnapshot(actEl.dataset.id); return; }
      if (action === 'snap-delete') { const snaps = loadSnapshots().filter(s => s.id !== actEl.dataset.id); saveSnapshots(snaps); renderSnapshots(); toast('快照已删除', 'ok', 1500); return; }
      if (action === 'pick-files') { pickNative('files'); return; }
    });
    /* Built-in browser controls */
    const bFrame = $('#browserFrame');
    if (bFrame) {
      bFrame.addEventListener('load', () => { if (window.__viceBrowserTimer) clearTimeout(window.__viceBrowserTimer); const l = $('#browserLoading'); if (l) l.classList.add('hidden'); });
      const bClose = $('#browserCloseBtn'); if (bClose) bClose.addEventListener('click', () => closeModal('browserModal'));
      const bReload = $('#browserReloadBtn'); if (bReload) bReload.addEventListener('click', () => { const last = window.__lastBuiltin; if (last && parseGithubRepo(last.url)) { openBuiltin(last.url, last.title || '', last.itemId || ''); return; } const cur = $('#browserExternalBtn').dataset.url; if (cur) { $('#browserLoading').classList.remove('hidden'); if (window.__viceBrowserTimer) clearTimeout(window.__viceBrowserTimer); window.__viceBrowserTimer = setTimeout(() => { const l = $('#browserLoading'); if (l) l.classList.add('hidden'); }, 4500); try { bFrame.contentWindow.location.reload(); } catch (e) { bFrame.src = cur; } } });
      const bBack = $('#browserBackBtn'); if (bBack) bBack.addEventListener('click', () => { try { bFrame.contentWindow.history.back(); } catch (e) { toast('无法后退：跨域页面限制', 'warn'); } });
      const bExt = $('#browserExternalBtn'); if (bExt) bExt.addEventListener('click', async () => { const url = safeUrl(bExt.dataset.url || ''); if (!url) return; try { await api('/api/open-url', { method: 'POST', body: { url } }); } catch (err) { toast(err.message || '打开失败', 'err'); } });
    }
    document.addEventListener('change', (e) => {
      if (e.target.matches('[data-toggle-id]')) { toggleLib(e.target.dataset.toggleId, e.target.checked, e.target); return; }
      if (e.target.id === 'sortSelect') { state.discover.sort = e.target.value; loadDiscover(); return; }
      if (e.target.id === 'fallbackFilePicker') { uploadFiles(e.target.files); e.target.value = ''; return; }
      if (e.target.id === 'setWatchDownloads') {
        state.watchDownloads = !!e.target.checked; window.__prereqWatch = false;
        try { localStorage.setItem('xmod_watch_downloads', state.watchDownloads ? '1' : '0'); } catch {}
        queueUiPrefsSave();
        if (state.watchDownloads) { startDownloadWatch(); toast('已开启下载自动监听：新下载会自动识别、检查前置并进入安装确认', 'ok', 2400); }
        else { stopDownloadWatch(); toast('已关闭下载自动监听', 'ok', 1800); }
        return;
      }
      if (e.target.id === 'setGlow') { state.glow = !!e.target.checked; applyAppearance(); return; }
      if (e.target.id === 'setFont') { state.fontStyle = e.target.value; applyAppearance(); return; }
      if (e.target.id === 'setStartView') {
        const v = e.target.value;
        if (['home', 'my', 'launchers', 'settings'].includes(v)) {
          state.startView = v;
          try { localStorage.setItem('vicemod_start_view', v); } catch {}
          queueUiPrefsSave(); toast('已设置启动页', 'ok', 1500);
        }
        return;
      }
      if (e.target.id === 'setDefaultSort') {
        const v = e.target.value;
        if (['hot', 'new', 'name'].includes(v)) {
          state.defaultSort = v; state.discover.sort = v;
          try { localStorage.setItem('vicemod_default_sort', v); } catch {}
          const ss = $('#sortSelect'); if (ss) ss.value = v;
          queueUiPrefsSave(); toast('已设置默认排序', 'ok', 1500);
        }
        return;
      }
      if (e.target.id === 'cwImportFile' && e.target.files && e.target.files[0]) {
        const f = e.target.files[0];
        f.text().then(importThemeText).catch(err => toast('读取主题文件失败：' + (err.message || err), 'err', 4000));
        e.target.value = ''; return;
      }
    });
    document.addEventListener('input', (e) => {
      if (e.target.id === 'libSearch') { state.libSearch = e.target.value; renderMy(); }
      if (e.target.id === 'communityInput') { state.communityDraft = e.target.value; }
      if (e.target.id === 'communityNick') { state.communityNick = e.target.value; }
      if (e.target.id === 'paletteInput') { clearTimeout(paletteTimer); const v = e.target.value; paletteTimer = setTimeout(() => searchPalette(v), 160); }
      if (e.target.id === 'discoverInput') { state.discover.q = e.target.value; $('#discoverClear').classList.toggle('show', !!e.target.value); }
      if (e.target.id === 'zoomSlider') setZoom(e.target.value);
      if (e.target.id === 'setZoom') setZoom(e.target.value);
      if (e.target.id === 'setRadius') { state.radius = Number(e.target.value) || 18; applyAppearance(); }
      if (e.target.id === 'cwBright') { state.cwV = Number(e.target.value) || 96; const bl = $('#cwBrightLabel'); if (bl) bl.textContent = state.cwV + '%'; const m = hsvToRgb(state.cwMain.h, state.cwMain.s, state.cwV / 100), a = hsvToRgb(state.cwAux.h, state.cwAux.s, state.cwV / 100); state.customColors = { c1: rgbToHex(m.r, m.g, m.b), c2: rgbToHex(a.r, a.g, a.b), v: state.cwV }; saveColorPrefs(); applyCustomColors(); updateWheelUI(); }
    });
    $('#resetAccentBtn')?.addEventListener('click', () => resetCustomColors(false));
    bindColorWheel($('#cwMain'), 'cwMain'); bindColorWheel($('#cwAux'), 'cwAux');
    document.addEventListener('keydown', (e) => {
      const paletteOpen = !$('#paletteModal').classList.contains('hidden');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (paletteOpen) closePalette(); else openPalette(); return; }
      if (paletteOpen) {
        if (e.key === 'Escape') { e.preventDefault(); closePalette(); return; }
        if (e.key === 'ArrowDown') { e.preventDefault(); if (paletteEntries.length) { paletteActive = (paletteActive + 1) % paletteEntries.length; renderPalette(); } return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); if (paletteEntries.length) { paletteActive = (paletteActive - 1 + paletteEntries.length) % paletteEntries.length; renderPalette(); } return; }
        if (e.key === 'Enter' && document.activeElement && document.activeElement.id === 'paletteInput') { e.preventDefault(); executePalette(paletteActive); return; }
      }
      if (e.key === 'Enter' && e.target.id === 'passwordInput') { e.preventDefault(); resolvePassword(true); return; }
      if (e.key === 'Enter' && e.target.id === 'discoverInput') { e.preventDefault(); state.discover.q = e.target.value.trim(); loadDiscover(); }
      if (e.key === 'Enter' && e.target.id === 'aiInput') { e.preventDefault(); sendAI(e.target.value); }
      if (e.key === 'Escape') {
        const openBackdrops = $$('.modal-backdrop:not(.hidden)');
        if (openBackdrops.length) { const top = openBackdrops[openBackdrops.length - 1]; closeModal(top.id); }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '0') { e.preventDefault(); setZoom(100); }
    });
    document.addEventListener('wheel', (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault(); setZoom(state.zoom + (e.deltaY < 0 ? 5 : -5));
    }, { passive: false });

    // direct buttons
    $('#discoverBtn').addEventListener('click', () => { state.discover.q = $('#discoverInput').value.trim(); loadDiscover(); });
    $('#discoverClear').addEventListener('click', () => { $('#discoverInput').value = ''; state.discover.q = ''; $('#discoverClear').classList.remove('show'); loadDiscover(); });
    $('#importBtn').addEventListener('click', () => pickNative('files'));
    $('#importBtn2').addEventListener('click', () => pickNative('files'));
    $('#importFolderBtn').addEventListener('click', () => pickNative('folder'));
    $('#searchTopBtn').addEventListener('click', () => { if (state.view !== 'home') setView('home'); const inp = $('#discoverInput'); inp.focus(); inp.select(); });
    $('#paletteBtn')?.addEventListener('click', openPalette);
    $('#cwExportBtn')?.addEventListener('click', exportThemeJson);
    $('#cwImportBtn')?.addEventListener('click', () => $('#cwImportFile')?.click());
    $('#saveCwPresetBtn')?.addEventListener('click', saveCurrentCwPreset);
    $('#packageFeedbackBtn')?.addEventListener('click', packageFeedback);
    document.addEventListener('contextmenu', (e) => { const c = e.target.closest('[data-cw-custom]'); if (c) { e.preventDefault(); deleteCustomCwPreset(Number(c.dataset.cwCustom)); } });
    $('#saveSnapshotBtn')?.addEventListener('click', captureSnapshot);
    $('#diagBtn')?.addEventListener('click', openDiagnostics);
    $('#copyDiagBtn')?.addEventListener('click', copyDiagnostics);
    $('#themeQuickBtn').addEventListener('click', () => { const i = THEMES.findIndex(t => t.id === state.theme); pickTheme(THEMES[(i + 1) % THEMES.length].id); toast('主题：' + THEMES.find(t => t.id === state.theme).name, 'ok', 1600); });
    $('#previewCloseBtn').addEventListener('click', () => { $('#previewPanel').classList.remove('open'); });
    $('#refreshLibBtn').addEventListener('click', () => loadLibrary());
    $('#refreshLaunchersBtn').addEventListener('click', () => loadLaunchers(true));
    $('#refreshPrereqsBtn').addEventListener('click', () => loadPrereqs());
    $('#refreshHistoryBtn').addEventListener('click', () => loadHistory());
    $('#saveSettingsBtn').addEventListener('click', saveSettings);
    $('#clearTokenBtn').addEventListener('click', clearToken);
    $('#recheckBtn').addEventListener('click', async () => { toast('正在重新检测环境并联网刷新榜单…', 'ok', 1600); await Promise.allSettled([loadBootstrap(), loadPrereqs(), loadLaunchers(true), loadLibrary()]); toast('已重新检测环境'); });
    $('#setNoMotion').addEventListener('change', (e) => { state.noMotion = e.target.checked; applyMotion(); });
    $('#setZoom').addEventListener('input', (e) => setZoom(e.target.value));
    $('#zoomSlider').addEventListener('input', (e) => setZoom(e.target.value));
    $('#aiForm').addEventListener('submit', (e) => { e.preventDefault(); sendAI($('#aiInput').value); });
    window.addEventListener('resize', applyZoom);

    // drag & drop
    let dragDepth = 0;
    const overlay = $('#dropOverlay');
    window.addEventListener('dragenter', (e) => { if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return; e.preventDefault(); dragDepth++; overlay.classList.remove('hidden'); });
    window.addEventListener('dragover', (e) => { if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
    window.addEventListener('dragleave', (e) => { if (!e.dataTransfer) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) overlay.classList.add('hidden'); });
    window.addEventListener('drop', (e) => { if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return; e.preventDefault(); dragDepth = 0; overlay.classList.add('hidden'); uploadFiles(e.dataTransfer.files); });

    // image fallback
    document.addEventListener('error', (e) => {
      const img = e.target;
      if (img && img.tagName === 'IMG' && img.closest('.mod-cover, .preview-cover')) {
        const box = img.closest('.mod-cover, .preview-cover'); const label = box.dataset.fallback || 'MOD';
        box.classList.add('fallback'); img.remove();
        if (!box.querySelector('.fallback-mark')) { const s = document.createElement('span'); s.className = 'fallback-mark'; s.textContent = label; box.appendChild(s); }
      }
    }, true);
  }

  async function init() {
    let reopenSettings = false;
    try { reopenSettings = sessionStorage.getItem('xmod_reopen_settings') === '1'; if (reopenSettings) sessionStorage.removeItem('xmod_reopen_settings'); } catch {}
    hydrateUiPrefs();
    state.userId = getCommunityUserId();
    loadPrefs(); applyTheme(); applyAppearance(); applyMotion(); applyZoom(); renderThemeGrid(); renderColorWheels(); bind(); renderAI(); renderLangSettings(); renderSnapshots();
    window.__prereqWatch = false;
    if (state.watchDownloads) startDownloadWatch();
    const startV = ['home', 'my', 'launchers', 'settings'].includes(state.startView) ? state.startView : 'home';
    if ($('#sortSelect')) $('#sortSelect').value = state.defaultSort;
    state.discover.sort = state.defaultSort || 'hot';
    setView(startV);
    loadDiscover();
    loadCommunitySummary();
    await loadBootstrap();
    updateChrome();
    if (reopenSettings) setView('settings');
    loadLibrary(); loadHistory();
  }
  document.addEventListener('DOMContentLoaded', init);
})();