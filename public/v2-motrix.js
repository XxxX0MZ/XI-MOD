/* XI MOD 2.5.0 · Motrix 风格 aria2 下载器前端 */
(function () {
  'use strict';

  const STATUS_LABEL = { active: '下载中', seeding: '做种中', waiting: '等待中', paused: '已暂停', complete: '已完成', error: '出错', removed: '已移除' };
  const FILTERS = [
    { id: 'all', label: '全部' },
    { id: 'active', label: '下载中' },
    { id: 'waiting', label: '等待中' },
    { id: 'complete', label: '已完成' },
    { id: 'paused', label: '已暂停' },
    { id: 'error', label: '出错' },
  ];
  const XM = {
    data: null, error: '', filter: 'all', query: '', seq: 0, lastListSig: '', lastDrawerSig: '',
    poll: null, detailGid: '', modal: null, confirm: null, fileLoading: false, _bound: false,
  };

  /* ------------------------------ 工具 ------------------------------ */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function fmtBytes(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    const units = ['KB', 'MB', 'GB', 'TB'];
    let i = -1; do { n /= 1024; i++; } while (n >= 1024 && i < units.length - 1);
    return (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + ' ' + units[i];
  }
  function fmtSpeed(n) { n = Number(n) || 0; return fmtBytes(n) + '/s'; }
  function fmtEta(sec) {
    sec = Math.max(0, Math.round(Number(sec) || 0));
    if (!sec) return '--';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return (h ? String(h).padStart(2, '0') + ':' : '') + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }
  function fmtTime(iso) {
    if (!iso) return '';
    try { const d = new Date(iso); if (isNaN(d.getTime())) return ''; return d.toLocaleString('zh-CN', { hour12: false }); } catch { return ''; }
  }
  function icon(name, size) {
    try { if (typeof ic === 'function') return ic(name, size); } catch {}
    const paths = {
      pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
      play: '<path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/>',
      restart: '<path d="M4 12a8 8 0 101.8-5"/><path d="M4 4v4h4"/>',
      folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>',
      trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
      info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".7" fill="currentColor"/>',
      download: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
      refresh: '<path d="M20 11a8 8 0 10-2.3 5.7"/><path d="M20 4v7h-7"/>',
      x: '<path d="M6 6l12 12M18 6L6 18"/>',
      warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
      external: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"/>',
      file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/>',
    };
    return `<svg viewBox="0 0 24 24" width="${size || 16}" height="${size || 16}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.info}</svg>`;
  }
  function toastMsg(msg, type) { try { if (typeof toast === 'function') return toast(msg, type); } catch {} }
  function getTasks() { return (XM.data && Array.isArray(XM.data.tasks)) ? XM.data.tasks : []; }
  function getTask(gid) { return getTasks().find(t => t.gid === gid) || null; }
  function getSettings() { return (XM.data && XM.data.settings) || { downloadDir: '', split: 16, maxConnectionPerServer: 16, minSplitSize: '1M', maxConcurrentDownloads: 5, seedRatio: 1, seedTime: 0, globalDownloadLimit: 0, globalUploadLimit: 0, listenPort: 21301, maxPeers: 64, autoAddTrackers: true, trackers: '' }; }
  function activeCount(tasks) { return tasks.filter(t => ['active', 'seeding'].includes(t.status)).length; }
  function filterMatch(t, filter) {
    if (filter === 'all') return true;
    if (filter === 'active') return ['active', 'seeding'].includes(t.status);
    return t.status === filter;
  }
  function visibleTasks() {
    const q = XM.query.trim().toLowerCase();
    return getTasks().filter(t => filterMatch(t, XM.filter) && (!q || `${t.name || ''} ${t.uri || ''} ${t.dir || ''}`.toLowerCase().includes(q)));
  }
  function statusBadge(t) {
    const s = t.status;
    const cls = s === 'complete' || s === 'seeding' ? 'ok' : s === 'error' ? 'err' : s === 'paused' ? 'warn' : s === 'active' ? 'accent' : '';
    return `<span class="xm-badge ${cls}">${STATUS_LABEL[s] || s}</span>`;
  }
  function taskType(t) {
    if (/^magnet:/i.test(t.uri || '') && !t.files?.length) return { cls: 'mag', label: 'MAG', icon: 'download' };
    if (t.type === 'bt') return { cls: 'bt', label: 'BT', icon: 'download' };
    if (t.type === 'ftp') return { cls: 'ftp', label: 'FTP', icon: 'file' };
    return { cls: '', label: 'HTTP', icon: 'download' };
  }

  /* ------------------------------ 页面 HTML ------------------------------ */
  function renderShell() {
    return `<div class="page xm-page" id="xmPage">
      <div class="xm-hero">
        <div>
          <div class="eyebrow">DOWNLOAD CENTER · ARIA2</div>
          <h1 class="page-title">下载 <em>中心</em></h1>
          <p class="page-sub">Mod、文件、种子、磁力链接都在这里下载：支持 HTTP / HTTPS / FTP / SFTP、BT 种子、磁力链接，多线程、断点续传、限速与做种。</p>
        </div>
        <div class="xm-hero-actions">
          <span class="xm-engine-chip" id="xmEngineChip"><i></i><span>aria2 引擎连接中…</span></span>
          <button class="btn ghost" data-xm-action="mod-dl">${icon('file', 15)} Mod 链接导入</button>
          <button class="btn soft" data-xm-action="prefs">${icon('info', 15)} 偏好设置</button>
          <button class="btn primary" data-xm-action="new">${icon('plus', 16)} 新建任务</button>
        </div>
      </div>
      <div class="xm-support">
        <div class="xm-support-head"><b>支持下载的类型</b><span>把链接粘贴到「新建任务」，或选择 .torrent 种子文件</span></div>
        <div class="xm-support-chips">
          <span class="xm-support-chip primary">HTTP / HTTPS 直链</span>
          <span class="xm-support-chip">FTP / SFTP</span>
          <span class="xm-support-chip">BT 种子 .torrent</span>
          <span class="xm-support-chip">磁力链接 magnet</span>
          <span class="xm-support-chip">多文件种子可选文件</span>
          <span class="xm-support-chip">断点续传</span>
          <span class="xm-support-chip">全局 / 单任务限速</span>
          <span class="xm-support-chip">BT 做种</span>
        </div>
        <div class="xm-support-note">支持一次粘贴多行添加多个任务，默认 16 线程分片下载；需要绑定游戏并自动导入 Mod 时，点右上角「Mod 链接导入」。不支持迅雷 thunder://、ed2k、网盘私有链接或需要登录才能访问的网页视频嗅探。</div>
      </div>
      <div class="xm-stats" id="xmStats"></div>
      <div class="xm-toolbar">
        <div class="xm-filters" id="xmFilters" role="tablist"></div>
        <div class="xm-tools">
          <div class="xm-search">${icon('search', 14)}<input id="xmSearch" class="input" type="text" placeholder="搜索任务名称…" autocomplete="off" spellcheck="false" value="${esc(XM.query)}"></div>
          <button class="xm-text-btn" data-xm-action="pause-all" title="暂停所有正在下载的任务">全部暂停</button>
          <button class="xm-text-btn" data-xm-action="resume-all" title="继续所有已暂停的任务">全部继续</button>
          <button class="xm-text-btn danger" id="xmClearDone" data-xm-action="clear-completed" title="清除已完成的任务记录">清除已完成</button>
          <button class="xm-icon-btn" data-xm-action="refresh" title="刷新任务列表">${icon('refresh', 15)}</button>
        </div>
      </div>
      <div id="xmError"></div>
      <div class="xm-list" id="xmList"></div>
      <div class="xm-foot-note"><span>引擎：<code>aria2 1.37</code></span><span>·</span><span>默认保存到 <code id="xmDefaultDir">${esc(getSettings().downloadDir || '')}</code></span><span>·</span><span>拖入 .torrent 种子或粘贴链接即可开始下载</span></div>
    </div>`;
  }

  function renderStats() {
    const tasks = getTasks();
    const stat = (XM.data && XM.data.stat) || {};
    const active = activeCount(tasks);
    const seeding = tasks.filter(t => t.status === 'seeding').length;
    const done = tasks.filter(t => t.status === 'complete').length;
    const err = tasks.filter(t => t.status === 'error').length;
    return `<div class="xm-stat"><small>${icon('download', 13)} 总下载速度</small><b class="xm-speed-down">${fmtSpeed(stat.downloadSpeed || 0)}</b><span class="xm-stat-sub">正在下载 ${tasks.filter(t => t.status === 'active').length} 个 · 做种 ${seeding} 个</span></div>
      <div class="xm-stat"><small>${icon('external', 13)} 总上传速度</small><b>${fmtSpeed(stat.uploadSpeed || 0)}</b><span class="xm-stat-sub">等待 ${tasks.filter(t => t.status === 'waiting').length} 个 · 活跃 ${active} 个</span></div>
      <div class="xm-stat"><small>${icon('file', 13)} 任务总数</small><b>${tasks.length}</b><span class="xm-stat-sub">已完成 ${done} · 已暂停 ${tasks.filter(t => t.status === 'paused').length}</span></div>
      <div class="xm-stat"><small>${icon('info', 13)} 下载历史</small><b>${done}</b><span class="xm-stat-sub">${err ? '出错 ' + err + ' 个待处理' : '全部任务运行正常'}</span></div>`;
  }
  function renderFilters() {
    const tasks = getTasks();
    return FILTERS.map(f => {
      const c = f.id === 'all' ? tasks.length : tasks.filter(t => filterMatch(t, f.id)).length;
      return `<button class="xm-filter ${XM.filter === f.id ? 'on' : ''}" data-xm-action="filter" data-filter="${f.id}" role="tab" aria-selected="${XM.filter === f.id}">${f.label}<em>${c}</em></button>`;
    }).join('');
  }
  function taskMetaHTML(t) {
    const pct = Math.round(Number(t.progress) || 0);
    const parts = [];
    if (t.status === 'active') {
      parts.push(`${pct}% · ${fmtBytes(t.completedLength)} / ${fmtBytes(t.totalLength)}`);
      parts.push(fmtSpeed(t.downloadSpeed));
      if (t.eta) parts.push('剩余 ' + fmtEta(t.eta));
      if (t.connections) parts.push(t.connections + ' 连接');
      if (t.numSeeders) parts.push(t.numSeeders + ' 做种');
    } else if (t.status === 'seeding') {
      const ratio = t.totalLength > 0 ? ((t.uploadLength || 0) / t.totalLength).toFixed(2) : '0.00';
      parts.push('做种中 · 分享率 ' + ratio);
      parts.push('上传 ' + fmtSpeed(t.uploadSpeed));
      if (t.numSeeders) parts.push(t.numSeeders + ' 种子');
    } else if (t.status === 'waiting') {
      parts.push(`${fmtBytes(t.completedLength)} / ${fmtBytes(t.totalLength)}`);
      parts.push('等待下载队列');
    } else if (t.status === 'paused') {
      parts.push(`${pct}% · ${fmtBytes(t.completedLength)} / ${fmtBytes(t.totalLength)}`);
      parts.push('已暂停');
    } else if (t.status === 'complete') {
      parts.push(`${fmtBytes(t.totalLength || t.completedLength)} · 已完成`);
      if (t.infoHash) parts.push('BT');
      if (t.completedAt) parts.push(fmtTime(t.completedAt));
    } else if (t.status === 'error') {
      parts.push(`${fmtBytes(t.completedLength)} / ${fmtBytes(t.totalLength)}`);
    }
    let html = parts.map(p => `<span>${esc(p)}</span>`).join('<i class="dot"></i>');
    if (t.status === 'error') html += `<span class="err-text" title="${escAttr(t.errorMessage || '下载失败')}">${esc(t.errorMessage || '下载失败')}</span>`;
    return html;
  }
  function taskActionsHTML(t) {
    const gid = escAttr(t.gid);
    const btns = [];
    if (['active', 'waiting', 'seeding'].includes(t.status)) btns.push(`<button class="xm-act pri" data-xm-action="pause" data-gid="${gid}" title="暂停">${icon('pause', 13)}</button>`);
    else if (t.status === 'paused') btns.push(`<button class="xm-act pri" data-xm-action="resume" data-gid="${gid}" title="继续">${icon('play', 13)}</button>`);
    else if (t.status === 'error' && t.uri) btns.push(`<button class="xm-act pri" data-xm-action="retry" data-gid="${gid}" title="重新下载">${icon('restart', 13)}</button>`);
    else if (t.status === 'complete') btns.push(`<button class="xm-act pri" data-xm-action="open-file" data-gid="${gid}" title="打开文件">${icon('folder', 14)}</button>`);
    btns.push(`<button class="xm-act" data-xm-action="detail" data-gid="${gid}" title="任务详情">${icon('info', 14)}</button>`);
    if (t.dir) btns.push(`<button class="xm-act" data-xm-action="open-folder" data-gid="${gid}" title="打开保存目录">${icon('folder', 14)}</button>`);
    btns.push(`<button class="xm-act danger" data-xm-action="remove" data-gid="${gid}" title="移除任务（保留文件）">${icon('trash', 14)}</button>`);
    return btns.join('');
  }
  function renderTasksHTML() {
    const all = getTasks();
    if (!all.length) {
      return `<div class="xm-empty"><div class="xm-empty-ico">${icon('download', 28)}</div><b>还没有下载任务</b><p>粘贴 HTTP / FTP / 磁力链接，或者选择一个 .torrent 种子文件，然后交给内置 aria2 引擎全速下载。</p><div class="xm-empty-actions"><button class="btn primary" data-xm-action="new">${icon('plus', 15)} 新建下载任务</button></div></div>`;
    }
    const tasks = visibleTasks();
    if (!tasks.length) return `<div class="xm-empty"><div class="xm-empty-ico">${icon('search', 26)}</div><b>这里没有匹配的任务</b><p>换个筛选分类或清空搜索关键词试试。</p></div>`;
    return tasks.map(t => {
      const ti = taskType(t);
      const cls = t.status === 'paused' ? 'is-paused' : t.status === 'error' ? 'is-error' : '';
      const barCls = t.status === 'paused' ? 'paused' : t.status === 'error' ? 'err' : t.status === 'complete' || t.status === 'seeding' ? 'done' : t.type === 'bt' ? 'bt' : '';
      const pct = t.status === 'complete' || t.status === 'seeding' ? 100 : Math.max(0, Math.min(100, Number(t.progress) || 0));
      return `<div class="xm-task ${cls}" data-gid="${escAttr(t.gid)}">
        <div class="xm-file-ico ${ti.cls}">${icon(ti.icon, 21)}<b>${ti.label}</b></div>
        <button class="xm-task-main" data-xm-action="detail" data-gid="${escAttr(t.gid)}" title="查看任务详情">
          <div class="xm-task-title-row"><span class="xm-task-name">${esc(t.name || '下载任务')}</span>${t.status === 'seeding' ? '<span class="xm-badge ok">做种中</span>' : ''}${t.infoHash ? '<span class="xm-badge accent">BT</span>' : ''}</div>
          <div class="xm-progress ${barCls}"><i style="width:${pct}%"></i></div>
          <div class="xm-task-meta">${taskMetaHTML(t)}</div>
        </button>
        <div class="xm-task-actions">${taskActionsHTML(t)}</div>
      </div>`;
    }).join('');
  }
  function updateDynamic(force) {
    if (typeof state !== 'undefined' && state.nav !== 'downloads') return;
    const chip = document.getElementById('xmEngineChip');
    if (chip) {
      if (XM.error && !XM.data) { chip.classList.add('off'); chip.innerHTML = '<i></i><span>aria2 引擎未连接</span>'; }
      else if (XM.data && XM.data.engine) { chip.classList.remove('off'); chip.innerHTML = `<i></i><span>aria2 ${esc(XM.data.engine.version || '1.37.0')} · 已就绪</span>`; }
    }
    const stats = document.getElementById('xmStats'); if (stats) stats.innerHTML = renderStats();
    const filters = document.getElementById('xmFilters'); if (filters) filters.innerHTML = renderFilters();
    const errBox = document.getElementById('xmError');
    if (errBox) errBox.innerHTML = XM.error ? `<div class="xm-error-banner">${icon('warn', 15)}<span>${esc(XM.error)}</span></div>` : '';
    const clearBtn = document.getElementById('xmClearDone');
    if (clearBtn) { clearBtn.style.display = getTasks().some(t => t.status === 'complete') ? '' : 'none'; }
    const defDir = document.getElementById('xmDefaultDir'); if (defDir) defDir.textContent = getSettings().downloadDir || '';
    const list = document.getElementById('xmList');
    if (list) {
      const sig = XM.filter + '|' + XM.query + '|' + JSON.stringify(getTasks().map(t => [t.gid, t.status, Math.round(t.progress * 10), Math.round(t.downloadSpeed), Math.round(t.uploadSpeed), t.completedLength, t.totalLength, t.name, t.numSeeders, t.connections, t.errorMessage, t.uploadLength])) + '|' + XM.error;
      if (force || sig !== XM.lastListSig) { XM.lastListSig = sig; list.innerHTML = renderTasksHTML(); }
    }
    updateNavBadge();
    updateDrawer(force);
  }
  function updateNavBadge() {
    const b = document.getElementById('xmActiveBadge');
    if (!b) return;
    const n = getTasks().filter(t => t.status === 'active' || t.status === 'waiting').length;
    b.textContent = n ? String(n) : '';
  }

  /* ------------------------------ 状态轮询 ------------------------------ */
  async function fetchState(silent) {
    const seq = ++XM.seq;
    try {
      const r = await api('/api/v2/motrix/state');
      if (seq !== XM.seq) return;
      XM.data = r; XM.error = '';
      updateDynamic(true);
    } catch (e) {
      if (seq !== XM.seq) return;
      XM.error = (e && e.message) || String(e);
      if (XM.data && XM.data.tasks) XM.data = { ...XM.data, tasks: XM.data.tasks.map(t => ({ ...t, downloadSpeed: 0, uploadSpeed: 0 })) };
      updateDynamic(true);
    }
  }
  function startPoll() {
    stopPoll();
    XM.poll = setInterval(() => {
      if (typeof state === 'undefined' || state.nav !== 'downloads') { stopPoll(); return; }
      if (document.hidden) return;
      fetchState(true);
    }, 1000);
  }
  function stopPoll() { if (XM.poll) { clearInterval(XM.poll); XM.poll = null; } }

  /* ------------------------------ 详情抽屉 ------------------------------ */
  function ensureLayer() {
    let l = document.getElementById('xmLayer'); if (!l) { l = document.createElement('div'); l.id = 'xmLayer'; l.className = 'xm-layer hidden'; document.body.appendChild(l); }
    let d = document.getElementById('xmDrawerRoot'); if (!d) { d = document.createElement('div'); d.id = 'xmDrawerRoot'; d.className = 'xm-drawer-layer hidden'; document.body.appendChild(d); }
    return { layer: l, drawer: d };
  }
  function openDrawer(gid) {
    XM.detailGid = gid; XM.lastDrawerSig = '';
    updateDrawer(true);
  }
  function closeDrawer() {
    XM.detailGid = ''; XM.lastDrawerSig = '';
    const d = document.getElementById('xmDrawerRoot'); if (d) { d.classList.add('hidden'); d.innerHTML = ''; }
  }
  function detailHTML(t) {
    const ti = taskType(t);
    const pct = t.status === 'complete' || t.status === 'seeding' ? 100 : Math.max(0, Math.min(100, Number(t.progress) || 0));
    const barCls = t.status === 'paused' ? 'paused' : t.status === 'error' ? 'err' : t.status === 'complete' || t.status === 'seeding' ? 'done' : t.type === 'bt' ? 'bt' : '';
    const files = Array.isArray(t.files) ? t.files : [];
    const actions = [];
    if (['active', 'waiting', 'seeding'].includes(t.status)) actions.push(`<button class="btn small" data-xm-action="pause" data-gid="${escAttr(t.gid)}">${icon('pause', 12)} 暂停</button>`);
    if (t.status === 'paused') actions.push(`<button class="btn small primary" data-xm-action="resume" data-gid="${escAttr(t.gid)}">${icon('play', 12)} 继续下载</button>`);
    if (t.status === 'error' && t.uri) actions.push(`<button class="btn small primary" data-xm-action="retry" data-gid="${escAttr(t.gid)}">${icon('restart', 12)} 重新下载</button>`);
    if (t.status === 'complete' && t.filePath) actions.push(`<button class="btn small" data-xm-action="open-file" data-gid="${escAttr(t.gid)}">${icon('folder', 12)} 打开文件</button>`);
    if (t.dir) actions.push(`<button class="btn small" data-xm-action="open-folder" data-gid="${escAttr(t.gid)}">${icon('folder', 12)} 打开目录</button>`);
    actions.push(`<button class="btn small danger" data-xm-action="remove-file" data-gid="${escAttr(t.gid)}">${icon('trash', 12)} 删除任务和文件</button>`);
    return `<div class="xm-drawer">
      <div class="xm-drawer-head">
        <div class="xm-detail-name">${esc(t.name || '下载任务')}</div>
        <div style="display:flex;align-items:center;gap:7px;margin-top:8px;flex-wrap:wrap">${statusBadge(t)}<span class="xm-badge">${ti.label}</span>${t.infoHash ? `<span class="xm-badge accent" title="${escAttr(t.infoHash)}">${esc(t.infoHash.slice(0, 10))}…</span>` : ''}</div>
        <div class="xm-progress ${barCls}" style="margin-top:12px"><i style="width:${pct}%"></i></div>
        <div style="display:flex;justify-content:space-between;margin-top:6px;font-size:11px;color:var(--muted)"><span>${fmtBytes(t.completedLength)} / ${fmtBytes(t.totalLength)}</span><span>${Math.round(pct)}%</span></div>
        <button class="xm-drawer-close" data-xm-action="drawer-close" title="关闭">${icon('x', 15)}</button>
      </div>
      <div class="xm-drawer-body">
        ${t.errorMessage ? `<div class="xm-error-banner">${icon('warn', 15)}<span>${esc(t.errorMessage)}</span></div>` : ''}
        <div class="xm-detail-grid">
          <div class="xm-detail-cell"><small>下载速度</small><b>${fmtSpeed(t.downloadSpeed)}</b></div>
          <div class="xm-detail-cell"><small>上传速度</small><b>${fmtSpeed(t.uploadSpeed)}</b></div>
          <div class="xm-detail-cell"><small>已下载 / 总大小</small><b>${fmtBytes(t.completedLength)} / ${fmtBytes(t.totalLength)}</b></div>
          <div class="xm-detail-cell"><small>${t.status === 'seeding' ? '做种分享率' : '剩余时间'}</small><b>${t.status === 'seeding' ? (t.totalLength > 0 ? ((t.uploadLength || 0) / t.totalLength).toFixed(2) : '0.00') : fmtEta(t.eta)}</b></div>
          <div class="xm-detail-cell"><small>连接数</small><b>${t.connections || 0}${t.numSeeders ? ' · ' + t.numSeeders + ' 个做种' : ''}</b></div>
          <div class="xm-detail-cell"><small>添加时间</small><b>${esc(fmtTime(t.createdAt) || '—')}</b></div>
          <div class="xm-detail-cell wide"><small>保存目录</small><b class="xm-detail-path">${esc(t.dir || '—')}</b></div>
          ${t.filePath ? `<div class="xm-detail-cell wide"><small>文件路径</small><b class="xm-detail-path">${esc(t.filePath)}</b></div>` : ''}
          ${t.uri ? `<div class="xm-detail-cell wide"><small>下载链接 / 磁力</small><b class="xm-detail-path" style="word-break:break-all">${esc(t.uri)}</b></div>` : ''}
          ${t.infoHash ? `<div class="xm-detail-cell wide"><small>InfoHash</small><b class="xm-detail-path">${esc(t.infoHash)}</b></div>` : ''}
        </div>
        <div>
          <div class="xm-label"><span>单独限速</span><small>0 = 不限速，单位 KB/s</small></div>
          <div class="xm-detail-limit">
            <input class="input" id="xmTaskLimitInput" type="number" min="0" step="1" placeholder="例：1024" value="">
            <button class="btn small soft" data-xm-action="task-limit" data-gid="${escAttr(t.gid)}">应用限速</button>
          </div>
        </div>
        ${files.length ? `<div class="xm-detail-files"><div class="xm-detail-files-head"><span>文件列表</span><span>${files.length} 个文件</span></div>${files.map(f => `<div class="xm-detail-file"><i class="${f.selected === false ? 'off' : ''}"></i><span title="${escAttr(f.fullPath || f.path)}">${esc(f.path || f.fullPath || '文件')}</span><em>${fmtBytes(f.length)}</em></div>`).join('')}</div>` : ''}
        <div class="xm-detail-actions">${actions.join('')}</div>
      </div>
    </div>`;
  }
  function updateDrawer(force) {
    if (!XM.detailGid) return;
    const root = document.getElementById('xmDrawerRoot');
    if (!root) return;
    const t = getTask(XM.detailGid);
    if (!t) { closeDrawer(); return; }
    const sig = JSON.stringify([t.gid, t.status, Math.round(t.progress * 10), t.downloadSpeed, t.uploadSpeed, t.completedLength, t.totalLength, t.connections, t.numSeeders, t.errorMessage, t.files?.length]);
    const active = document.activeElement && root.contains(document.activeElement) && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
    if (!force && (sig === XM.lastDrawerSig || active)) return;
    XM.lastDrawerSig = sig;
    const oldInput = root.querySelector('#xmTaskLimitInput');
    const keepVal = active && oldInput ? oldInput.value : null;
    root.innerHTML = `<div class="xm-backdrop" data-xm-action="drawer-close"></div>${detailHTML(t)}`;
    root.classList.remove('hidden');
    if (keepVal != null) { const inp = root.querySelector('#xmTaskLimitInput'); if (inp) inp.value = keepVal; }
  }

  /* ------------------------------ 弹层 ------------------------------ */
  function closeModal() {
    XM.modal = null; XM.confirm = null;
    const { layer } = ensureLayer(); layer.classList.add('hidden'); layer.innerHTML = '';
  }
  function showLayer(html, cls) {
    const { layer } = ensureLayer();
    layer.className = 'xm-layer';
    layer.innerHTML = `<div class="xm-backdrop" data-xm-action="modal-backdrop"></div><div class="xm-modal ${cls || ''}">${html}</div>`;
    return layer;
  }
  function showConfirm(title, message, confirmLabel, onConfirm) {
    XM.confirm = { onConfirm };
    const { layer } = ensureLayer();
    layer.className = 'xm-layer';
    layer.innerHTML = `<div class="xm-backdrop" data-xm-action="modal-backdrop"></div><div class="xm-modal" style="width:min(430px,100%)">
      <div class="xm-modal-head"><div><h3 class="xm-modal-title">${esc(title)}</h3><p class="xm-modal-sub">${esc(message)}</p></div><button class="xm-modal-close" data-xm-action="modal-close">${icon('x', 15)}</button></div>
      <div class="xm-modal-foot"><button class="btn" data-xm-action="modal-close">取消</button><button class="btn danger" data-xm-action="confirm-yes">${esc(confirmLabel)}</button></div></div>`;
  }

  function renderTorrentBoxHTML() {
    const tor = XM.modal && XM.modal.torrent;
    if (!tor) return '';
    const selected = XM.modal.selected || [];
    const allOn = tor.files.length > 0 && selected.length === tor.files.length;
    return `<div class="xm-tor-box">
      <div class="xm-tor-head">${icon('file', 15)}<b title="${escAttr(tor.name)}">${esc(tor.name)}</b><span id="xmTorrentCount">${selected.length}/${tor.files.length} 个文件 · ${fmtBytes(tor.totalLength)}</span><button class="xm-mini-btn" data-xm-action="torrent-all" data-mode="${allOn ? 'none' : 'all'}">${allOn ? '取消全选' : '全选'}</button></div>
      ${tor.files.length > 1 ? `<div class="xm-tor-files">${tor.files.map(f => `<label class="xm-tor-file"><input type="checkbox" class="xm-tor-file-cb" data-index="${f.index}" ${selected.includes(f.index) ? 'checked' : ''}><span title="${escAttr(f.path)}">${esc(f.path)}</span><em>${fmtBytes(f.length)}</em></label>`).join('')}</div>` : ''}
    </div>`;
  }
  function openNewModal(prefillUrls, torrent) {
    const s = getSettings();
    const defDir = (XM.data && XM.data.defaultDownloadDir) || s.downloadDir;
    XM.modal = { type: 'new', torrent: torrent || null, selected: torrent ? torrent.files.map(f => f.index) : [], form: { urls: prefillUrls || '', dir: s.downloadDir, split: s.split, conn: s.maxConnectionPerServer, limit: '', seedRatio: s.seedRatio, paused: false, filename: '', defaultDir: defDir } };
    renderNewModal();
  }
  function renderNewModal() {
    const m = XM.modal; if (!m || m.type !== 'new') return;
    const f = m.form;
    showLayer(`<div class="xm-modal-head">
        <div><h3 class="xm-modal-title">新建下载任务</h3><p class="xm-modal-sub">支持一次粘贴多个链接（每行一个），或选择 .torrent 种子文件</p></div>
        <button class="xm-modal-close" data-xm-action="modal-close">${icon('x', 15)}</button>
      </div>
      <div class="xm-modal-body">
        <div>
          <div class="xm-label"><span>下载链接</span><span class="xm-mini-actions"><button class="xm-mini-btn" data-xm-action="paste-urls">从剪贴板粘贴</button></span></div>
          <div class="xm-url-wrap"><textarea id="xmUrls" class="input" placeholder="每行一个链接，例如：&#10;https://example.com/file.zip&#10;magnet:?xt=urn:btih:...&#10;ftp://example.com/file.iso">${esc(f.urls)}</textarea></div>
        </div>
        <div class="xm-drop" id="xmDrop"><span>${icon('file', 18)}</span><div><b>拖入 .torrent 种子文件</b><br><span>或 <button class="xm-mini-btn" data-xm-action="pick-torrent">选择种子文件</button>（最大 64MB）</span></div><input type="file" id="xmTorrentFile" accept=".torrent,application/x-bittorrent" hidden></div>
        <div id="xmTorrentBox">${renderTorrentBoxHTML()}</div>
        <div>
          <label class="xm-label" for="xmTaskDir"><span>保存到</span><button class="xm-mini-btn" data-xm-action="task-default-dir">使用默认目录</button></label>
          <div class="xm-dir-row"><input id="xmTaskDir" class="input" value="${esc(f.dir || '')}" spellcheck="false"><button class="btn small ghost" data-xm-action="open-dir-input" data-target="xmTaskDir">打开</button></div>
        </div>
        <details class="xm-details">
          <summary>高级选项（连接数 / 单任务限速 / 做种）</summary>
          <div class="xm-details-body">
            <div class="xm-grid-2">
              <div><label class="xm-label" for="xmTaskSplit"><span>分片连接数</span><small>1-64</small></label><input id="xmTaskSplit" class="input" type="number" min="1" max="64" value="${esc(f.split)}"></div>
              <div><label class="xm-label" for="xmTaskConn"><span>单服务器最大连接</span><small>1-64</small></label><input id="xmTaskConn" class="input" type="number" min="1" max="64" value="${esc(f.conn)}"></div>
              <div><label class="xm-label" for="xmTaskLimitInputNew"><span>单任务限速</span><small>KB/s，0 不限</small></label><input id="xmTaskLimitInputNew" class="input" type="number" min="0" placeholder="不限速" value="${esc(f.limit)}"></div>
              <div><label class="xm-label" for="xmTaskSeed"><span>BT 做种分享率</span><small>0 = 一直做种</small></label><input id="xmTaskSeed" class="input" type="number" min="0" step="0.1" value="${esc(f.seedRatio)}"></div>
            </div>
            <label class="xm-check" style="margin-top:10px"><input id="xmTaskPaused" type="checkbox" ${f.paused ? 'checked' : ''}> 添加后先暂停，不自动开始下载</label>
          </div>
        </details>
      </div>
      <div class="xm-modal-foot"><span class="xm-foot-left" id="xmAddNote">当前保存目录：${esc(f.dir || '')}</span><button class="btn" data-xm-action="modal-close">取消</button><button class="btn primary" data-xm-action="add-submit" ${XM.fileLoading ? 'disabled' : ''}>${XM.fileLoading ? '读取种子中…' : '开始下载'}</button></div>`, 'xwide');
  }
  function collectNewForm() {
    const m = XM.modal; if (!m || m.type !== 'new') return;
    const f = m.form;
    const g = id => { const el = document.getElementById(id); return el ? el.value : ''; };
    f.urls = g('xmUrls'); f.dir = g('xmTaskDir'); f.split = g('xmTaskSplit'); f.conn = g('xmTaskConn'); f.limit = g('xmTaskLimitInputNew'); f.seedRatio = g('xmTaskSeed');
    f.filename = g('xmTaskFilename');
    const p = document.getElementById('xmTaskPaused'); f.paused = !!(p && p.checked);
  }
  async function handleTorrentFile(file) {
    if (!file) return;
    if (!/\.torrent$/i.test(file.name || '') && file.type !== 'application/x-bittorrent') { toastMsg('请选择 .torrent 种子文件', 'warn'); return; }
    if (file.size > 64 * 1024 * 1024) { toastMsg('种子文件超过 64MB，无法添加', 'err'); return; }
    if (!XM.modal || XM.modal.type !== 'new') openNewModal('', null);
    collectNewForm();
    XM.fileLoading = true; renderNewModal();
    try {
      const base64 = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => { const s = String(fr.result || ''); resolve(s.slice(s.indexOf(',') + 1)); };
        fr.onerror = () => reject(new Error('读取种子文件失败'));
        fr.readAsDataURL(file);
      });
      const info = await api('/api/v2/motrix/torrent/inspect', { method: 'POST', body: { base64 } });
      XM.modal.torrent = { ...info, base64 };
      XM.modal.selected = info.files.map(f => f.index);
      XM.fileLoading = false;
      renderNewModal();
      toastMsg(`已读取种子：${info.name}（${info.files.length} 个文件）`, 'ok');
    } catch (e) {
      XM.fileLoading = false;
      if (XM.modal && XM.modal.type === 'new') renderNewModal();
      toastMsg('读取种子失败：' + ((e && e.message) || e), 'err');
    }
  }
  async function submitNewTask() {
    if (!XM.modal || XM.modal.type !== 'new') return;
    collectNewForm();
    const m = XM.modal; const f = m.form;
    const urls = String(f.urls || '').trim();
    if (!urls && !m.torrent) { toastMsg('请粘贴下载链接或选择 .torrent 种子文件', 'warn'); const ta = document.getElementById('xmUrls'); if (ta) ta.focus(); return; }
    if (m.torrent && m.selected.length === 0) { toastMsg('种子文件至少要勾选一个要下载的文件', 'warn'); return; }
    const split = Math.max(1, Math.min(64, parseInt(f.split, 10) || 16));
    const conn = Math.max(1, Math.min(64, parseInt(f.conn, 10) || 16));
    const limit = Math.max(0, parseFloat(f.limit) || 0);
    const seedRatio = Math.max(0, parseFloat(f.seedRatio) || 0);
    const body = {
      urls, torrent: m.torrent ? m.torrent.base64 : '', dir: String(f.dir || '').trim(),
      paused: !!f.paused,
      selectedFiles: m.torrent ? m.selected : undefined,
      options: { split, maxConnectionPerServer: conn, maxDownloadLimit: limit, seedRatio },
    };
    try {
      const r = await api('/api/v2/motrix/tasks/add', { method: 'POST', body });
      closeModal();
      XM.filter = 'all'; XM.query = ''; const s = document.getElementById('xmSearch'); if (s) s.value = '';
      toastMsg(`已添加 ${r.count || 0} 个下载任务`, 'ok');
      await fetchState(true);
    } catch (e) { toastMsg('创建任务失败：' + ((e && e.message) || e), 'err'); }
  }

  function openPrefsModal() {
    const s = getSettings();
    const defDir = (XM.data && XM.data.defaultDownloadDir) || '';
    XM.modal = { type: 'prefs' };
    showLayer(`<div class="xm-modal-head">
        <div><h3 class="xm-modal-title">下载器偏好设置</h3><p class="xm-modal-sub">这些设置会直接写入 aria2 引擎并立即生效</p></div>
        <button class="xm-modal-close" data-xm-action="modal-close">${icon('x', 15)}</button>
      </div>
      <div class="xm-modal-body">
        <div>
          <label class="xm-label" for="xmPrefDir"><span>默认下载目录</span><button class="xm-mini-btn" data-xm-action="pref-default-dir">恢复默认目录</button></label>
          <div class="xm-dir-row"><input id="xmPrefDir" class="input" value="${esc(s.downloadDir || '')}" spellcheck="false"><button class="btn small ghost" data-xm-action="open-dir-input" data-target="xmPrefDir">打开</button></div>
        </div>
        <div>
          <div class="xm-label"><span>下载性能</span><small>同时下载数量 / 单任务连接</small></div>
          <div class="xm-grid-3">
            <div><label class="xm-label" for="xmPrefMax"><span>同时下载任务</span><small>1-50</small></label><input id="xmPrefMax" class="input" type="number" min="1" max="50" value="${esc(s.maxConcurrentDownloads)}"></div>
            <div><label class="xm-label" for="xmPrefSplit"><span>分片连接数</span><small>1-64</small></label><input id="xmPrefSplit" class="input" type="number" min="1" max="64" value="${esc(s.split)}"></div>
            <div><label class="xm-label" for="xmPrefConn"><span>单服务器最大连接</span><small>1-64</small></label><input id="xmPrefConn" class="input" type="number" min="1" max="64" value="${esc(s.maxConnectionPerServer)}"></div>
          </div>
        </div>
        <div>
          <div class="xm-label"><span>速度限制</span><small>单位 KB/s，0 表示不限速</small></div>
          <div class="xm-grid-2">
            <div><label class="xm-label" for="xmPrefDlLimit">全局下载限速</label><input id="xmPrefDlLimit" class="input" type="number" min="0" value="${esc(s.globalDownloadLimit)}"></div>
            <div><label class="xm-label" for="xmPrefUlLimit">全局上传限速</label><input id="xmPrefUlLimit" class="input" type="number" min="0" value="${esc(s.globalUploadLimit)}"></div>
          </div>
        </div>
        <details class="xm-details">
          <summary>BT / 做种 / 高级引擎选项</summary>
          <div class="xm-details-body">
            <div class="xm-grid-3">
              <div><label class="xm-label" for="xmPrefSeedRatio"><span>做种分享率</span><small>0 = 一直做种</small></label><input id="xmPrefSeedRatio" class="input" type="number" min="0" step="0.1" value="${esc(s.seedRatio)}"></div>
              <div><label class="xm-label" for="xmPrefSeedTime"><span>做种时间</span><small>分钟，0 不限</small></label><input id="xmPrefSeedTime" class="input" type="number" min="0" value="${esc(s.seedTime)}"></div>
              <div><label class="xm-label" for="xmPrefPort"><span>BT 监听端口</span><small>修改后重启引擎</small></label><input id="xmPrefPort" class="input" type="number" min="1024" max="65535" value="${esc(s.listenPort)}"></div>
              <div><label class="xm-label" for="xmPrefPeers"><span>BT 最大节点数</span><small>1-1000</small></label><input id="xmPrefPeers" class="input" type="number" min="1" max="1000" value="${esc(s.maxPeers)}"></div>
              <div><label class="xm-label" for="xmPrefMinSplit"><span>最小分片大小</span></label><select id="xmPrefMinSplit" class="input">${['1M', '4M', '8M', '16M', '32M'].map(v => `<option value="${v}" ${s.minSplitSize === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
            </div>
            <label class="xm-check" style="margin:12px 0 10px"><input id="xmPrefAutoTrackers" type="checkbox" ${s.autoAddTrackers ? 'checked' : ''}> 为磁力和种子自动附加公共 Tracker</label>
            <div><label class="xm-label" for="xmPrefTrackers"><span>自定义 Tracker（每行一个，可选）</span><small>udp:// 或 https:// 开头</small></label><textarea id="xmPrefTrackers" class="input" rows="3" spellcheck="false" placeholder="udp://tracker.example.com:1337/announce">${esc(s.trackers || '')}</textarea></div>
          </div>
        </details>
      </div>
      <div class="xm-modal-foot"><span class="xm-foot-left">${esc(defDir ? '默认目录：' + defDir : '')}</span><button class="btn" data-xm-action="modal-close">取消</button><button class="btn primary" data-xm-action="prefs-save">保存并应用</button></div>`, 'xwide');
  }
  async function savePrefs() {
    const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };
    const chk = id => { const el = document.getElementById(id); return !!(el && el.checked); };
    const payload = {
      downloadDir: String(val('xmPrefDir') || '').trim(),
      maxConcurrentDownloads: parseInt(val('xmPrefMax'), 10) || 5,
      split: parseInt(val('xmPrefSplit'), 10) || 16,
      maxConnectionPerServer: parseInt(val('xmPrefConn'), 10) || 16,
      minSplitSize: val('xmPrefMinSplit') || '1M',
      globalDownloadLimit: Math.max(0, parseFloat(val('xmPrefDlLimit')) || 0),
      globalUploadLimit: Math.max(0, parseFloat(val('xmPrefUlLimit')) || 0),
      seedRatio: Math.max(0, parseFloat(val('xmPrefSeedRatio')) || 0),
      seedTime: Math.max(0, parseInt(val('xmPrefSeedTime'), 10) || 0),
      listenPort: Math.max(1024, Math.min(65535, parseInt(val('xmPrefPort'), 10) || 21301)),
      maxPeers: Math.max(1, Math.min(1000, parseInt(val('xmPrefPeers'), 10) || 64)),
      autoAddTrackers: chk('xmPrefAutoTrackers'),
      trackers: String(val('xmPrefTrackers') || ''),
    };
    if (!payload.downloadDir) { toastMsg('请填写下载目录', 'warn'); return; }
    try {
      const r = await api('/api/v2/motrix/settings', { method: 'POST', body: payload });
      closeModal();
      toastMsg(r.restarted ? '设置已保存，下载引擎已重启并恢复任务' : '设置已保存并立即生效', 'ok');
      await fetchState(true);
    } catch (e) { toastMsg('保存设置失败：' + ((e && e.message) || e), 'err'); }
  }

  /* ------------------------------ 任务操作 ------------------------------ */
  async function taskAction(action, gid, btn) {
    try {
      if (action === 'pause') { await api('/api/v2/motrix/tasks/pause', { method: 'POST', body: { gid } }); toastMsg('已暂停任务', 'ok'); }
      else if (action === 'resume') { await api('/api/v2/motrix/tasks/resume', { method: 'POST', body: { gid } }); toastMsg('已继续下载', 'ok'); }
      else if (action === 'retry') { await api('/api/v2/motrix/tasks/retry', { method: 'POST', body: { gid } }); toastMsg('已重新创建下载任务', 'ok'); }
      else if (action === 'remove') { await api('/api/v2/motrix/tasks/remove', { method: 'POST', body: { gid, deleteFile: false } }); toastMsg('已移除任务记录（文件保留）', 'ok'); }
      else if (action === 'remove-file') {
        showConfirm('删除任务和文件？', '会同时删除已下载的文件和未完成的缓存，无法恢复。', '删除任务和文件', async () => {
          try { const r = await api('/api/v2/motrix/tasks/remove', { method: 'POST', body: { gid, deleteFile: true } }); closeModal(); if (XM.detailGid === gid) closeDrawer(); toastMsg(`已删除任务${r.deletedFiles ? '并清理 ' + r.deletedFiles + ' 个文件' : ''}`, 'ok'); await fetchState(true); } catch (e) { toastMsg('删除失败：' + ((e && e.message) || e), 'err'); }
        });
        return;
      }
      else if (action === 'open-file') { await api('/api/v2/motrix/tasks/open', { method: 'POST', body: { gid, mode: 'file' } }); }
      else if (action === 'open-folder') { await api('/api/v2/motrix/tasks/open', { method: 'POST', body: { gid, mode: 'folder' } }); }
      else if (action === 'task-limit') {
        const inp = document.getElementById('xmTaskLimitInput');
        const limit = Math.max(0, parseFloat(inp ? inp.value : '') || 0);
        await api('/api/v2/motrix/tasks/limit', { method: 'POST', body: { gid, limit } });
        toastMsg(limit > 0 ? `已限制该任务为 ${limit} KB/s` : '已取消该任务限速', 'ok');
      }
      await fetchState(true);
    } catch (e) { toastMsg((e && e.message) || String(e), 'err'); await fetchState(true); }
  }
  async function batchAction(action) {
    try {
      if (action === 'pause-all') { await api('/api/v2/motrix/pause-all', { method: 'POST', body: {} }); toastMsg('已暂停全部任务', 'ok'); }
      else if (action === 'resume-all') { await api('/api/v2/motrix/resume-all', { method: 'POST', body: {} }); toastMsg('已继续全部任务', 'ok'); }
      else if (action === 'clear-completed') { const r = await api('/api/v2/motrix/clear-completed', { method: 'POST', body: {} }); toastMsg(`已清除 ${r.removed || 0} 条已完成记录`, 'ok'); }
      await fetchState(true);
    } catch (e) { toastMsg((e && e.message) || String(e), 'err'); }
  }

  /* ------------------------------ 事件绑定 ------------------------------ */
  function bindEvents() {
    if (XM._bound) return; XM._bound = true;
    document.addEventListener('click', ev => {
      const el = ev.target && ev.target.closest ? ev.target.closest('[data-xm-action]') : null;
      if (!el) return;
      const action = el.dataset.xmAction;
      if ((action === 'drawer-close' || action === 'modal-close') && !document.getElementById('xmLayer')?.contains(el) && !document.getElementById('xmDrawerRoot')?.contains(el)) return;
      if (el.closest('#xmDrawerRoot') && action === 'drawer-close' && el.classList.contains('xm-backdrop')) { ev.preventDefault(); closeDrawer(); return; }
      if (action === 'modal-backdrop') { ev.preventDefault(); closeModal(); return; }
      if (action === 'drawer-close') { ev.preventDefault(); closeDrawer(); return; }
      if (action === 'modal-close') { ev.preventDefault(); closeModal(); return; }
      if (action === 'confirm-yes') { ev.preventDefault(); const fn = XM.confirm && XM.confirm.onConfirm; if (fn) fn(); return; }
      if (action === 'new') { ev.preventDefault(); openNewModal('', null); return; }
      if (action === 'prefs') { ev.preventDefault(); openPrefsModal(); return; }
      if (action === 'mod-dl') { ev.preventDefault(); if (window.XIUnifiedDownloads) window.XIUnifiedDownloads.openModModal(); else toastMsg('Mod 直链面板未加载', 'warn'); return; }
      if (action === 'legacy-close') { ev.preventDefault(); if (window.XIUnifiedDownloads) window.XIUnifiedDownloads.closeModModal(); return; }
      if (action === 'refresh') { ev.preventDefault(); fetchState(true); return; }
      if (action === 'filter') { ev.preventDefault(); XM.filter = el.dataset.filter || 'all'; updateDynamic(true); return; }
      if (action === 'detail') { ev.preventDefault(); if (el.dataset.gid) openDrawer(el.dataset.gid); return; }
      if (['pause', 'resume', 'retry', 'remove', 'remove-file', 'open-file', 'open-folder', 'task-limit'].includes(action)) {
        ev.preventDefault(); ev.stopPropagation(); if (el.dataset.gid) taskAction(action, el.dataset.gid, el); return;
      }
      if (['pause-all', 'resume-all', 'clear-completed'].includes(action)) { ev.preventDefault(); batchAction(action); return; }
      if (action === 'paste-urls') {
        ev.preventDefault();
        (async () => {
          try { const txt = await navigator.clipboard.readText(); if (!txt) { toastMsg('剪贴板里没有文本', 'warn'); return; } const ta = document.getElementById('xmUrls'); if (ta) { ta.value = (ta.value ? ta.value.replace(/\s*$/, '\n') : '') + txt.trim(); ta.focus(); } }
          catch { const ta = document.getElementById('xmUrls'); if (ta) { ta.focus(); toastMsg('无法读取剪贴板，请在输入框按 Ctrl+V 手动粘贴', 'warn'); } }
        })();
        return;
      }
      if (action === 'pick-torrent') { ev.preventDefault(); const inp = document.getElementById('xmTorrentFile'); if (inp) inp.click(); return; }
      if (action === 'torrent-all') {
        ev.preventDefault();
        if (!XM.modal || !XM.modal.torrent) return;
        const mode = el.dataset.mode === 'none' ? [] : XM.modal.torrent.files.map(f => f.index);
        XM.modal.selected = mode;
        const box = document.getElementById('xmTorrentBox'); if (box) box.innerHTML = renderTorrentBoxHTML();
        return;
      }
      if (action === 'task-default-dir') {
        ev.preventDefault();
        const inp = document.getElementById('xmTaskDir'); const def = XM.modal && XM.modal.form && XM.modal.form.defaultDir;
        if (inp && def) { inp.value = def; if (XM.modal && XM.modal.form) XM.modal.form.dir = def; }
        return;
      }
      if (action === 'pref-default-dir') {
        ev.preventDefault();
        const inp = document.getElementById('xmPrefDir'); const def = XM.data && XM.data.defaultDownloadDir;
        if (inp && def) inp.value = def;
        return;
      }
      if (action === 'open-dir-input') {
        ev.preventDefault();
        const t = document.getElementById(el.dataset.target || '');
        if (!t) return;
        api('/api/v2/motrix/open-dir', { method: 'POST', body: { dir: t.value || '' } }).catch(e => toastMsg((e && e.message) || String(e), 'err'));
        return;
      }
      if (action === 'add-submit') { ev.preventDefault(); submitNewTask(); return; }
      if (action === 'prefs-save') { ev.preventDefault(); savePrefs(); return; }
    });

    document.addEventListener('input', ev => {
      const t = ev.target;
      if (t && t.id === 'xmSearch') { XM.query = t.value || ''; updateDynamic(true); }
    });

    document.addEventListener('change', ev => {
      const t = ev.target; if (!t) return;
      if (t.id === 'xmTorrentFile') {
        const f = t.files && t.files[0];
        if (f) handleTorrentFile(f);
        t.value = '';
        return;
      }
      if (t.classList && t.classList.contains('xm-tor-file-cb')) {
        if (!XM.modal || !XM.modal.torrent) return;
        const idx = Number(t.dataset.index);
        const set = new Set(XM.modal.selected || []);
        if (t.checked) set.add(idx); else set.delete(idx);
        XM.modal.selected = Array.from(set).sort((a, b) => a - b);
        const c = document.getElementById('xmTorrentCount');
        if (c) c.textContent = `${XM.modal.selected.length}/${XM.modal.torrent.files.length} 个文件 · ${fmtBytes(XM.modal.torrent.totalLength)}`;
        return;
      }
    });

    document.addEventListener('keydown', ev => {
      if (ev.key === 'Escape') {
        if (XM.modal || XM.confirm) { closeModal(); return; }
        if (XM.detailGid) { closeDrawer(); return; }
      }
      if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
        if (XM.modal && XM.modal.type === 'new') { ev.preventDefault(); submitNewTask(); }
        else if (XM.modal && XM.modal.type === 'prefs') { ev.preventDefault(); savePrefs(); }
      }
    });

    // 捕获阶段处理拖拽，避免触发 Mod 导入浮层
    const hasFiles = ev => !!(ev.dataTransfer && Array.from(ev.dataTransfer.types || []).includes('Files'));
    window.addEventListener('dragenter', ev => {
      if (typeof state === 'undefined' || state.nav !== 'downloads') return;
      if (hasFiles(ev)) { ev.preventDefault(); ev.stopPropagation(); const p = document.getElementById('xmPage'); if (p) p.classList.add('xm-dragging'); }
    }, true);
    window.addEventListener('dragover', ev => {
      if (typeof state === 'undefined' || state.nav !== 'downloads') return;
      if (hasFiles(ev)) { ev.preventDefault(); ev.stopPropagation(); ev.dataTransfer.dropEffect = 'copy'; const d = document.getElementById('xmDrop'); if (d) d.classList.add('over'); }
    }, true);
    window.addEventListener('dragleave', ev => {
      if (typeof state === 'undefined' || state.nav !== 'downloads') return;
      const d = document.getElementById('xmDrop'); if (d && !d.contains(ev.relatedTarget)) d.classList.remove('over');
    }, true);
    window.addEventListener('drop', async ev => {
      if (typeof state === 'undefined' || state.nav !== 'downloads') return;
      const d = document.getElementById('xmDrop'); if (d) d.classList.remove('over');
      const p = document.getElementById('xmPage'); if (p) p.classList.remove('xm-dragging');
      if (hasFiles(ev)) {
        ev.preventDefault(); ev.stopPropagation();
        const files = Array.from(ev.dataTransfer.files || []);
        const torrent = files.find(f => /\.torrent$/i.test(f.name || ''));
        if (torrent) {
          if (!XM.modal || XM.modal.type !== 'new') openNewModal('', null);
          handleTorrentFile(torrent);
        } else if (files.length) {
          toastMsg('下载器只支持拖入 .torrent 种子文件；其他文件请用「导入 Mod」', 'warn');
        }
        return;
      }
      const txt = ev.dataTransfer ? (ev.dataTransfer.getData('text/uri-list') || ev.dataTransfer.getData('text/plain') || '') : '';
      if (txt && /(magnet:|https?:\/\/|ftp:\/\/|sftp:\/\/)/i.test(txt)) {
        ev.preventDefault(); ev.stopPropagation();
        if (!XM.modal || XM.modal.type !== 'new') openNewModal(txt.trim(), null);
        else { collectNewForm(); XM.modal.form.urls = ((XM.modal.form.urls || '') + '\n' + txt.trim()).trim(); renderNewModal(); }
      }
    }, true);
  }

  window.XIMotrix = {
    renderHTML() { bindEvents(); return renderShell(); },
    afterRender() {
      bindEvents();
      // 首次渲染时先填充已有数据，再异步刷新
      updateDynamic(true);
      fetchState(false);
      startPoll();
      // 刷新后再次填充分区（renderShell 刚刚替换了 DOM）
      setTimeout(() => updateDynamic(true), 0);
    },
    onLeave() { stopPoll(); const p = document.getElementById('xmPage'); if (p) p.classList.remove('xm-dragging'); },
    closeAll() { closeModal(); closeDrawer(); stopPoll(); if (window.XIUnifiedDownloads) window.XIUnifiedDownloads.closeModModal(); },
  };
})();
